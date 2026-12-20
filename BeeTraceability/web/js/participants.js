import { api, accessKey } from "./api.js";
import { config, connectWallet, read, write } from "./thor.js";

const roles = { admin: "Administratori", producer: "Prodhuesi", seller: "Shitësi" };

export async function participantSession(page, msg) {
  const picker = document.querySelector("#walletRole");
  const wallet = document.querySelector("#wallet");
  const access = document.querySelector("#access");
  const status = document.querySelector("#walletState");
  const role = document.querySelector("#role");
  if (page === "traceability") {
    access.hidden = wallet.hidden = picker.hidden = true;
    role.textContent = "Klienti";
    return;
  }

  access.textContent = "Kodi i aksesit";
  const local = config.mode === "local";
  let fixtures = {};
  if (local) {
    picker.hidden = false;
    for (const entry of config.roles) picker.add(new Option(entry.label, entry.address));
    picker.value = sessionStorage.btAddress;
    if (!picker.value) picker.value = (config.roles.find((entry) => entry.role === "producer") || config.roles[1]).address;
    wallet.textContent = "Lidh llogarinë";
    const response = await fetch("/local-access", { cache: "no-store" });
    if (response.ok) fixtures = await response.json();
  } else {
    status.textContent = config.ApiaryRegistry ? "VeChainThor Testnet" : "Konfiguroni kontratat";
  }

  async function updateRole(address) {
    status.textContent = (local ? "Llogaria e provës" : "VeChainThor Testnet") + " · " + address;
    const session = await api("session").catch(() => null);
    role.textContent = session ? roles[session.role] : "Kodi i aksesit mungon ose nuk është i vlefshëm";
  }

  async function connect() {
    const prior = sessionStorage.btAddress;
    const address = ethers.getAddress(await connectWallet(picker.value));
    sessionStorage.btAddress = address;
    if (local && !sessionStorage.getItem(accessKey()) && fixtures[address]) {
      sessionStorage.setItem(accessKey(), fixtures[address].token);
    }
    if (prior && prior.toLowerCase() !== address.toLowerCase()) {
      location.reload();
      return;
    }
    await updateRole(address);
  }

  wallet.onclick = () => connect().catch((error) => msg(error.message));
  picker.onchange = () => wallet.click();
  access.onclick = async () => {
    const address = sessionStorage.btAddress;
    if (!address) return msg("Lidhni fillimisht portofolin.");
    const code = prompt("Kodi për adresën " + address);
    if (code === null) return;
    const previous = sessionStorage.getItem(accessKey());
    sessionStorage.setItem(accessKey(), code.trim());
    try {
      await api("session");
      location.reload();
    } catch (error) {
      if (previous) sessionStorage.setItem(accessKey(), previous);
      else sessionStorage.removeItem(accessKey());
      msg(error.message);
    }
  };
  if (local) {
    await connect().catch((error) => msg(error.message));
  } else if (window.vechain?.request) {
    const accounts = await window.vechain.request({ method: "eth_accounts" }).catch(() => []);
    if (accounts?.[0]) {
      sessionStorage.btAddress = ethers.getAddress(accounts[0]);
      await updateRole(sessionStorage.btAddress);
    } else {
      sessionStorage.removeItem("btAddress");
    }
    window.vechain.on?.("accountsChanged", () => location.reload());
  }
}

export async function requireRole(role) {
  const session = await api("session");
  if (session.role !== role) throw Error("Ky veprim kërkon rolin " + roles[role] + ".");
  return session.address;
}

export async function checkOwner(hiveId) {
  const address = await requireRole("producer");
  if (ethers.getAddress(await read("ApiaryRegistry", "hiveOwner", hiveId)) !== address)
    throw Error("Kosherja nuk i përket këtij prodhuesi.");
}

export async function changeParticipant(address, role, action) {
  const admin = await requireRole("admin");
  address = ethers.getAddress(address);
  if (admin === address || address === ethers.ZeroAddress)
    throw Error("Përdorni një adresë tjetër nga ajo e administratorit.");
  const contractRole = role === "producer" ? "Producer" : "Seller";
  if (action !== "code") {
    const active = action === "activate";
    if (!active) await api("admin/participants", { address, role, active: false });
    if (Boolean(await read("ApiaryRegistry", "isAuthorized" + contractRole, address)) !== active) {
      await write("ApiaryRegistry", "authorize" + contractRole, address, active);
    }
    if (!active) return "Aksesi u çaktivizua.";
  }
  const entry = await api("admin/participants", { address, role, active: true });
  return "Kodi i ri i aksesit për " + entry.address + "\n" + entry.token;
}
