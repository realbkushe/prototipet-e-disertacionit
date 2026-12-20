import { readFile } from "node:fs/promises";
import { Interface, JsonRpcProvider } from "ethers";

const deployment = new URL("../../blockchain/deployment/vechain-testnet.json", import.meta.url);
const abis = new Map();
let provider;

export function makeReader(config) {
  return async function read(contract, method, ...args) {
    const to = config[contract];
    if (!to) throw Error("Konfiguroni adresën e kontratës " + contract + ".");
    if (!abis.has(contract)) {
      const path = new URL("../../blockchain/abi/" + contract + ".json", import.meta.url);
      abis.set(contract, new Interface(JSON.parse(await readFile(path, "utf8"))));
    }
    const abi = abis.get(contract);
    const data = abi.encodeFunctionData(method, args);
    let output;
    if (config.mode === "local") {
      provider ??= new JsonRpcProvider(config.rpc, config.chainId);
      output = await provider.call({ to, data });
    } else {
      const url = new URL("/accounts/*", process.env.THOR_URL || "https://testnet.vechain.org");
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clauses: [{ to, data, value: "0x0" }] }),
        signal: AbortSignal.timeout(12000)
      });
      if (!response.ok) throw Error("Leximi nga VeChainThor dështoi.");
      const [result] = await response.json();
      if (!result || result.reverted) throw Error("Leximi u refuzua nga kontrata.");
      output = result.data;
    }
    return abi.decodeFunctionResult(method, output)[0];
  };
}

export async function configuredReader() {
  const config = process.env.LOCAL_CHAIN_CONFIG
    ? JSON.parse(process.env.LOCAL_CHAIN_CONFIG)
    : JSON.parse(await readFile(deployment, "utf8"));
  return makeReader(config);
}
