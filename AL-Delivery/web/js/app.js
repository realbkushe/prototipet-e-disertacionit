import { getNetworkConfig } from "./network.js";
import { connect } from "./wallet.js";
import { balances } from "./inventory.js";
import { commit } from "./transactions.js";
const $ = (id) => document.getElementById(id),
  state = {},
  names = new Map(),
  items = new Map(),
  requests = new Map(),
  businesses = new Map();
let businessPage = 0;
let businessRender = 0;
const businessesPerPage = 6;
const label = (a) => names.get(a) || a;
const short = (a) => a.slice(0, 7) + "…" + a.slice(-5);
const status = ["", "Në pritje", "Përfunduar", "Refuzuar"];
function show(msg, hash) {
  $("result").textContent = msg;
  $("explorer").textContent = hash || "";
  if (hash && !state.local) $("explorer").href = "https://sepolia.etherscan.io/tx/" + hash;
  else $("explorer").removeAttribute("href");
}
function on(id, fn, type = "click") {
  $(id).addEventListener(type, async (e) => {
    e.preventDefault();
    const el = e.submitter || e.currentTarget;
    el.disabled = true;
    try {
      if (!state.account && id !== "wallet") throw Error("Lidhni portofolin.");
      await fn();
    } catch (err) {
      show(err.reason || err.shortMessage || err.message);
    } finally {
      el.disabled = false;
    }
  });
}
async function send(call) {
  const { contracts } = state;
  $("wallet").disabled = $("localRole").disabled = true;
  try {
    await commit(await call, contracts, show);
    await refresh();
  } finally {
    $("wallet").disabled = $("localRole").disabled = false;
  }
}
async function accountInventory(a, container) {
  const entries = await Promise.all(
    [...items].map(async ([p, name]) => [name, await balances(state.contracts.inventory, a, p)])
  );
  for (const [name, b] of entries) {
    const row = document.createElement("div");
    row.className = "line";
    row.textContent = name;
    const total = document.createElement("b");
    total.textContent = b.total;
    row.append(
      total,
      document.createElement("br"),
      "Rezervuar " + b.reserved + " · Lirë " + b.available
    );
    container.append(row);
  }
}
async function renderBusinesses() {
  const render = ++businessRender;
  const search = $("businessSearch").value.trim().toLocaleLowerCase("sq");
  const statusFilter = $("businessFilter").value;
  let entries = [...businesses];
  if (state.central) {
    entries = entries.filter(([address, business]) =>
      (statusFilter === "all" || (statusFilter === "active") === business.active) &&
      [address, business.name, business.nipt].some(value => value.toLocaleLowerCase("sq").includes(search))
    );
  }
  const pages = Math.max(1, Math.ceil(entries.length / businessesPerPage));
  businessPage = Math.max(0, Math.min(businessPage, pages - 1));
  const start = businessPage * businessesPerPage;
  const cards = await Promise.all(entries.slice(start, start + businessesPerPage).map(async ([address, business]) => {
    const card = document.createElement("div");
    card.className = "card";
    const heading = document.createElement("strong");
    heading.textContent = label(address) + " · " + (business.active ? "Aktiv" : "Joaktiv");
    const id = document.createElement("p");
    id.className = "business-address";
    id.textContent = address;
    card.append(heading, id);
    await accountInventory(address, card);
    return card;
  }));
  if (render !== businessRender) return;
  $("businesses").replaceChildren(...cards);
  if (!cards.length) {
    const empty = document.createElement("p");
    empty.className = "wide";
    empty.textContent = state.central ? "Asnjë biznes për këta filtra." : "Kjo adresë nuk është regjistruar si biznes.";
    $("businesses").append(empty);
  }
  $("businessPagination").hidden = !state.central || pages === 1;
  $("businessPage").textContent = "Faqja " + (businessPage + 1) + " nga " + pages;
  $("previousBusinesses").disabled = businessPage === 0;
  $("nextBusinesses").disabled = businessPage + 1 >= pages;
}
async function available() {
  if (!$("product").value) return;
  const b = await balances(state.contracts.inventory, state.account, $("product").value);
  $("available").textContent = "E disponueshme " + b.available + " · E rezervuar " + b.reserved;
}
function detail() {
  const r = requests.get($("pending").value);
  $("detail").textContent = r
    ? `Kërkesa #${r.id}\n${label(r.sender)} → ${label(r.receiver)}\n${items.get(r.productId)} · ${r.quantity} njësi`
    : "Nuk ka kërkesa në pritje.";
}
async function history() {
  const id = $("requests").value;
  if (!id) {
    $("log").textContent = "Nuk ka veprime të regjistruara.";
    return;
  }
  const records = await state.contracts.history.getRecords(id);
  $("log").textContent = records
    .map(
      (r) =>
        `${new Date(Number(r.timestamp) * 1000).toLocaleString("sq-AL")} · ${label(r.actor)} · Blloku ${r.blockNumber}\n${r.note}\nDërguesi ${r.senderBalance} · Marrësi ${r.receiverBalance}`
    )
    .join("\n\n");
}
async function refresh() {
  const { actors, products, workflow } = state.contracts;
  const accessAccount = $("accessAccount").value;
  const inventoryAccount = $("inventoryAccount").value;
  const inventoryProduct = $("inventoryProduct").value;
  for (const k of ["stock", "businesses", "product", "to", "pending", "requests", "accessAccount", "inventoryAccount", "inventoryProduct"])
    $(k).replaceChildren();
  names.clear();
  items.clear();
  requests.clear();
  businesses.clear();
  names.set(state.operator, "Operatori qendror");
  const participant = await actors.isActiveParticipant(state.account);
  $("walletInfo").textContent = (state.central ? "Operatori qendror" : participant ? "Biznes aktiv" : "Biznes joaktiv ose i paregjistruar")
    + " · " + state.account;
  $("admin").hidden = !state.central;
  $("businessFilters").hidden = !state.central;
  $("businessHeading").textContent = state.central ? "Bizneset dhe inventarët" : "Inventari i biznesit";
  $("open").querySelector("button").disabled = !participant;
  $("direction").value = state.central ? "transfer" : "return";
  $("direction").disabled = true;
  if (!state.central) $("to").add(new Option("Operatori qendror", state.operator));
  const [ids, titles, active] = await products.getProducts();
  ids.forEach((id, i) => {
    items.set(id, titles[i]);
    const text = titles[i] + (active[i] ? "" : " · Joaktiv");
    $("product").add(new Option(text, id));
    $("inventoryProduct").add(new Option(text, id));
  });
  if (inventoryProduct) $("inventoryProduct").value = inventoryProduct;
  await accountInventory(state.operator, $("stock"));
  const addresses = state.central ? await actors.getBusinessAccounts() : [state.account];
  $("inventoryAccount").add(new Option("Operatori qendror", state.operator));
  const entries = [];
  for (let i = 0; i < addresses.length; i += 20)
    entries.push(...await Promise.all(addresses.slice(i, i + 20).map(async address =>
      [address, await actors.getBusiness(address)])));
  for (const [a, b] of entries) {
    if (!b.exists) continue;
    businesses.set(a, b);
    names.set(a, b.name + " · " + b.nipt);
    const localOption = Array.from($("localRole").options).find(option => option.value === a);
    if (localOption) localOption.textContent = b.name + (b.active ? "" : " · Joaktiv");
    if (state.central && b.active) $("to").add(new Option(label(a), a));
    if (state.central) $("accessAccount").add(new Option(label(a) + (b.active ? "" : " · Joaktiv"), a));
    if (state.central && b.active) $("inventoryAccount").add(new Option(label(a), a));
  }
  if (businesses.has(accessAccount)) $("accessAccount").value = accessAccount;
  if (inventoryAccount && (inventoryAccount === state.operator || businesses.get(inventoryAccount)?.active)) {
    $("inventoryAccount").value = inventoryAccount;
  }
  showBusinessStatus();
  const idsForUser = await workflow.getRequestIdsForAccount(state.account);
  for (const id of Array.from(idsForUser).reverse()) {
    const r = await workflow.getRequest(id);
    requests.set(String(id), r);
    $("requests").add(
      new Option("#" + id + " · " + items.get(r.productId) + " · " + status[r.status], id)
    );
    if (r.status === 1n && r.receiver === state.account)
      $("pending").add(new Option("#" + id + " · " + label(r.sender), id));
  }
  detail();
  await Promise.all([available(), history(), renderBusinesses()]);
}
on("wallet", async () => {
  await connect(state);
  $("wallet").textContent =
    "● " + (state.local ? "Rrjet lokal" : "Sepolia") + " · " + short(state.account);
  await refresh();
});
const resetBusinessFilter = () => {
  businessPage = 0;
  return renderBusinesses();
};
$("businessSearch").oninput = () => resetBusinessFilter().catch(err => show(err.message));
on("businessFilter", resetBusinessFilter, "change");
function stepBusinessPage(step) {
  businessPage += step;
  return renderBusinesses();
}
$("previousBusinesses").onclick = () => stepBusinessPage(-1).catch(err => show(err.message));
$("nextBusinesses").onclick = () => stepBusinessPage(1).catch(err => show(err.message));
on("refresh", refresh);
on("product", available, "change");
on("pending", detail, "change");
on("requests", history, "change");
on(
  "open",
  () => {
    const w = state.contracts.workflow,
      p = $("product").value,
      q = BigInt($("qty").value);
    return send(
      state.central ? w.createTransferRequest($("to").value, p, q) : w.createReturnRequest(p, q)
    );
  },
  "submit"
);
on("confirm", () => {
  if ($("pending").value)
    return send(state.contracts.workflow.confirmRequest($("pending").value));
});
on("reject", () => {
  if (!$("reason").value.trim() || !$("pending").value)
    throw Error("Zgjidhni kërkesën dhe plotësoni arsyen.");
  return send(
    state.contracts.workflow.rejectRequest($("pending").value, $("reason").value.trim())
  );
});
function requireOperator() {
  if (!state.central) throw Error("Këtë veprim e kryen vetëm operatori qendror.");
}
function showBusinessStatus() {
  const business = businesses.get($("accessAccount").value);
  $("accessStatus").value = business?.active ? "active" : "inactive";
}
$("accessAccount").onchange = showBusinessStatus;
on("registerBusiness", async () => {
  requireOperator();
  const raw = $("account").value.trim();
  if (!ethers.isAddress(raw) || ethers.getAddress(raw) === ethers.ZeroAddress)
    throw Error("Vendosni një adresë publike Ethereum të vlefshme.");
  const address = ethers.getAddress(raw);
  const nipt = $("businessCode").value.trim().toUpperCase();
  const name = $("businessName").value.trim();
  if (!nipt || !name) throw Error("Plotësoni NIPT-in dhe emrin e biznesit.");
  if (address === state.operator) throw Error("Përdorni adresën e biznesit.");
  await send(state.contracts.actors.registerBusiness(address, nipt, name));
  $("registerBusiness").reset();
  $("accessAccount").value = address;
  showBusinessStatus();
}, "submit");
on("businessAccess", () => {
  requireOperator();
  const account = $("accessAccount").value;
  const active = $("accessStatus").value === "active";
  if (!businesses.has(account)) throw Error("Zgjidhni një biznes të regjistruar.");
  if (businesses.get(account).active === active) {
    show("Biznesi e ka tashmë këtë status.");
    return;
  }
  return send(state.contracts.actors.setBusinessStatus(account, active));
}, "submit");
function showInventoryFields() {
  for (const field of $("manage").querySelectorAll("[data-task]"))
    field.hidden = !field.dataset.task.split(" ").includes($("task").value);
}
$("task").onchange = showInventoryFields;
showInventoryFields();
on(
  "manage",
  async () => {
    requireOperator();
    const { products, inventory } = state.contracts,
      a = $("inventoryAccount").value,
      c = $("code").value.trim(),
      n = $("name").value.trim(),
      p = $("inventoryProduct").value;
    switch ($("task").value) {
      case "product":
        if (!c || !n) throw Error("Plotësoni kodin dhe emrin e produktit.");
        return send(products.registerProduct(ethers.id(c), n));
      case "active":
        if (!p) throw Error("Zgjidhni produktin.");
        return send(products.setProductStatus(p, !(await products.getProduct(p)).active));
      case "init":
        if (!a || !p || !$("initial").value) throw Error("Zgjidhni pjesëmarrësin, produktin dhe sasinë.");
        return send(inventory.initializeInventoryBatch(a, [p], [BigInt($("initial").value)]));
    }
  },
  "submit"
);

const network = await getNetworkConfig();
const role = $("localRole");
if (network.mode === "local") {
  role.hidden = false;
  for (const item of network.roles) role.add(new Option(item.label, item.address));
  $("wallet").textContent = "Lidh llogarinë lokale";
  $("walletInfo").textContent = "Rrjet lokal · " + location.host;
  role.onchange = () => $("wallet").click();
} else {
  $("walletInfo").textContent = network.deliveryWorkflowAddress
    ? "Ethereum Sepolia · lidh MetaMask"
    : "Ethereum Sepolia · vendos kontratat me npm run deploy";
}
$("inspect").onclick = async () => {
  try {
    const id = $("requests").value;
    if (!id || !network.deliveryInspectorAddress)
      throw Error("Zgjidhni një kërkesë dhe konfiguroni DeliveryInspector.");
    const abi = await (await fetch("/abi/DeliveryInspector.json")).json();
    const inspector = new ethers.Contract(
      network.deliveryInspectorAddress,
      abi,
      state.contracts.workflow.runner
    );
    const evidence = await inspector.inspect(id);
    $("inspection").textContent =
      "Inventari dërgues: " +
      evidence.senderBalance +
      " | Marrësi: " +
      evidence.receiverBalance +
      " | Rezervuar: " +
      evidence.senderReserved +
      " / " +
      evidence.receiverReserved +
      " | Historiku: " +
      evidence.recordsCount;
  } catch (error) {
    show(error.shortMessage || error.message);
  }
};

async function deliveryEvidence() {
  if (!state.account || !network.deliveryEvidenceAddress || !$("requests").value)
    throw Error("Lidhni portofolin, konfiguroni DeliveryEvidence dhe zgjidhni kërkesën.");
  const abi = await (await fetch("/abi/DeliveryEvidence.json")).json();
  return new ethers.Contract(
    network.deliveryEvidenceAddress,
    abi,
    state.contracts.workflow.runner
  );
}
async function readEvidence() {
  const c = await deliveryEvidence();
  const rows = await c.getEvidence($("requests").value);
  $("evidenceList").textContent =
    rows
      .map(
        (r) =>
          r.submittedBy +
          " · " +
          new Date(Number(r.timestamp) * 1000).toLocaleString("sq-AL") +
          " · " +
          r.documentHash
      )
      .join("\n") || "Nuk ka prova të regjistruara.";
}
on("readEvidence", readEvidence);
on("recordEvidence", async () => {
  const c = await deliveryEvidence(),
    file = $("deliveryFile").files[0];
  if (!file) throw Error("Zgjidhni dokumentin e dorëzimit.");
  const hash = ethers.keccak256(new Uint8Array(await file.arrayBuffer()));
  await commit(await c.recordEvidence($("requests").value, hash), { evidence: c }, show);
  await readEvidence();
});
