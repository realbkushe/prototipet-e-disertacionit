import { getNetworkConfig } from "./network.js";
const url = "https://testnet.vechain.org";
let network;
const config = await getNetworkConfig();
const interfaces = {};
export { config };
let provider, localSigner;
export async function connectWallet(address) {
  if (config.mode === "local") {
    provider ??= new ethers.JsonRpcProvider(config.rpc, config.chainId);
    localSigner = await provider.getSigner(address);
    return localSigner.getAddress();
  }
  if (!window.vechain?.request) throw Error("Lidhni VeWorld në rrjetin Testnet.");
  const accounts = await window.vechain.request({ method: "eth_requestAccounts" });
  if (!accounts?.length) throw Error("Nuk u gjet llogaria në VeWorld.");
  return accounts[0];
}
export async function clause(name, method, ...args) {
  const to = config[name];
  if (!to) throw Error("Konfiguroni adresat në VeChainThor Testnet.");
  interfaces[name] ??= new ethers.Interface(await (await fetch("/abi/" + name + ".json")).json());
  return { to, value: "0x0", data: interfaces[name].encodeFunctionData(method, args) };
}
export async function read(name, method, ...args) {
  const call = await clause(name, method, ...args);
  if (config.mode === "local") {
    provider ??= new ethers.JsonRpcProvider(config.rpc, config.chainId);
    const data = await provider.call({ to: call.to, data: call.data });
    const decoded = interfaces[name].decodeFunctionResult(method, data);
    return decoded.length === 1 ? decoded[0] : decoded;
  }
  const res = await fetch(url + "/accounts/*", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clauses: [call] })
  });
  if (!res.ok) throw Error("Leximi nga rrjeti nuk u krye");
  const [out] = await res.json();
  if (out.reverted) throw Error("Kontrolloni identifikuesin dhe statusin e regjistrimit.");
  const decoded = interfaces[name].decodeFunctionResult(method, out.data);
  return decoded.length === 1 ? decoded[0] : decoded;
}
export async function sign(clauses) {
  if (config.mode === "local") {
    if (!localSigner) throw Error("Zgjidhni dhe lidhni llogarinë lokale.");
    const results = [];
    for (const clause of clauses) {
      const tx = await localSigner.sendTransaction({
        to: clause.to,
        data: clause.data,
        value: 0
      });
      const receipt = await tx.wait();
      results.push("Blloku " + receipt.blockNumber + " · " + receipt.hash);
      for (const entry of receipt.logs) {
        for (const abi of Object.values(interfaces)) {
          try {
            const event = abi.parseLog(entry);
            if (event) results.push(event.name + " " + event.args[0]);
          } catch {}
        }
      }
    }
    return results.join("\n");
  }
  network ??= new Connex({ node: url, network: "test" });
  let txid;
  if (window.vechain?.request) {
    const result = await window.vechain.request({
      method: "thor_sendTransaction",
      params: [clauses, {}, "0x000000000b2bce3c70bc649a02749e8687721b09ed2e15997f466536b20bb127"]
    });
    txid = typeof result === "string" ? result : result.txid;
  } else {
    ({ txid } = await network.vendor.sign("tx", clauses).request());
  }
  if (!txid) throw Error("Mungon identifikuesi i transaksionit");
  document.querySelector("#message").textContent = "Në pritje · " + txid;
  for (let i = 0; i < 60; i++) {
    const receipt = await network.thor.transaction(txid).getReceipt();
    if (receipt) {
      if (receipt.reverted) throw Error("Transaksioni u refuzua · " + txid);
      const ids = [];
      for (const out of receipt.outputs)
        for (const e of out.events)
          for (const abi of Object.values(interfaces)) {
            try {
              const event = abi.parseLog(e);
              if (event) ids.push(event.name + " " + event.args[0]);
            } catch (error) {
              if (error.code !== "BUFFER_OVERRUN" && error.code !== "INVALID_ARGUMENT")
                throw error;
            }
          }
      return [txid, ...ids].join("\n");
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw Error("Kontrolloni gjendjen e transaksionit " + txid);
}
export async function write(...args) {
  return sign([await clause(...args)]);
}
