import "dotenv/config";
import { ThorClient, VeChainProvider, VeChainPrivateKeySigner } from "@vechain/sdk-network";
import { getBytes, Interface, isAddress } from "ethers";
import { writeFileSync } from "node:fs";
import { artifacts } from "./compile.js";
const client = ThorClient.at(process.env.THOR_URL || "https://testnet.vechain.org");
const provider = new VeChainProvider(client);
const config = {};
try {
  const genesis = await client.blocks.getBlockCompressed(0);
  if (
    !genesis ||
    genesis.id !== "0x000000000b2bce3c70bc649a02749e8687721b09ed2e15997f466536b20bb127"
  )
    throw Error("Nevojitet VeChainThor Testnet");
  const signer = new VeChainPrivateKeySigner(getBytes(process.env.DEPLOYER_KEY), provider);
  async function send(to, data) {
    const hash = await signer.sendTransaction({ to, data, value: 0 });
    console.log(hash);
    const receipt = await client.transactions.waitForTransaction(hash);
    if (!receipt || receipt.reverted) throw Error("Kontrolloni transaksionin " + hash);
    return receipt.outputs[0].contractAddress;
  }
  async function deploy(name, ...args) {
    const { abi, bytecode } = artifacts[name];
    const addr = await send(null, bytecode + new Interface(abi).encodeDeploy(args).slice(2));
    if (!isAddress(addr)) throw Error(name);
    config[name] = addr;
    console.log(name, addr);
    return addr;
  }
  const registry = await deploy("ApiaryRegistry");
  const ledger = await deploy("HiveDataLedger", registry);
  const batches = await deploy("BatchRegistry", registry, ledger);
  const products = await deploy("ProductTraceability", registry, batches);
  await deploy("TraceabilityInspector", products, batches, ledger);
  await deploy("QualityAttestation", products);
  const abi = new Interface(artifacts.ApiaryRegistry.abi);
  for (const [role, a] of [
    ["Producer", process.env.PRODUCER_ADDRESS],
    ["Seller", process.env.SELLER_ADDRESS]
  ]) {
    if (a) await send(registry, abi.encodeFunctionData("authorize" + role, [a, true]));
  }
  writeFileSync(
    new URL("vechain-testnet.json", import.meta.url),
    JSON.stringify(config, null, 2)
  );
} finally {
  provider.destroy();
}
