import { mkdtemp } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { createServer } from "node:http";
import { ContractFactory, JsonRpcProvider, id } from "ethers";
import { artifacts } from "../blockchain/deployment/compile.js";

if (process.platform === "win32" && process.versions.modules === "137") {
  process.env.UWS_USE_FALLBACK ??= "1";
}
const { default: ganache } = await import("ganache");

export async function startChain() {
  const chainId = 31338;
  const chain = ganache.server({ chain: { chainId }, wallet: { totalAccounts: 6 }, logging: { quiet: true } });
  await chain.listen(0, "127.0.0.1");
  const rpc = "http://127.0.0.1:" + chain.address().port;
  const provider = new JsonRpcProvider(rpc, chainId);
  try {
    const [admin, producer1, producer2, seller1, seller2] = await provider.listAccounts();
    const contracts = {};
    async function deploy(name, ...args) {
      const { abi, bytecode } = artifacts[name];
      const contract = await new ContractFactory(abi, bytecode, admin).deploy(...args);
      await contract.waitForDeployment();
      contracts[name] = contract.target;
      return contract;
    }
    const registry = await deploy("ApiaryRegistry");
    const ledger = await deploy("HiveDataLedger", registry.target);
    const batches = await deploy("BatchRegistry", registry.target, ledger.target);
    const products = await deploy("ProductTraceability", registry.target, batches.target);
    await deploy("TraceabilityInspector", products.target, batches.target, ledger.target);
    await deploy("QualityAttestation", products.target);
    const send = async (tx) => (await tx).wait();
    const producerSets = [
      [producer1, "B-001", ["K-001", "K-003"]],
      [producer2, "B-002", ["K-002"]]
    ];
    for (const [signer, name, hives] of producerSets) {
      await send(registry.authorizeProducer(signer.address, true));
      const own = registry.connect(signer);
      await send(own.registerApiary(id(name)));
      for (const hive of hives) {
        await send(own.registerHive(id(name), id(hive)));
        await send(own.registerSource(id(hive), id("MANUAL"), signer.address));
        await send(own.registerSource(id(hive), id("MSPB"), signer.address));
      }
    }
    for (const seller of [seller1, seller2]) await send(registry.authorizeSeller(seller.address, true));
    const roles = [
      ["Administratori", "admin", admin],
      ["Prodhuesi 1", "producer", producer1],
      ["Shitësi 1", "seller", seller1],
      ["Prodhuesi 2", "producer", producer2],
      ["Shitësi 2", "seller", seller2]
    ].map(([label, role, signer]) => ({ label, role, address: signer.address }));
    return { chain, config: { mode: "local", chainId, rpc, roles, ...contracts } };
  } catch (error) {
    await chain.close();
    throw error;
  } finally {
    provider.destroy();
  }
}

function listen(server, port) {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      server.off("error", reject);
      resolve();
    });
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { chain, config } = await startChain();
  const server = createServer();
  try {
    const storage = await mkdtemp(join(tmpdir(), "beetrace-"));
    Object.assign(process.env, {
      LOCAL_CHAIN_CONFIG: JSON.stringify(config),
      LOCAL_DATA: "1",
      DATA_KEY: randomBytes(32).toString("hex"),
      ACCESS_STORAGE: pathToFileURL(storage + sep).href,
      RECORD_STORAGE: join(storage, "records")
    });
    const { app } = await import("./server.js");
    server.on("request", app);
    try {
      await listen(server, Number(process.env.LOCAL_BT_PORT || 4102));
    } catch (error) {
      if (error.code !== "EADDRINUSE") throw error;
      await listen(server, 0);
    }
    process.env.PUBLIC_URL = "http://127.0.0.1:" + server.address().port;
    console.log("BeeTraceability · " + process.env.PUBLIC_URL);
    const close = async () => {
      server.close();
      await chain.close();
    };
    process.once("SIGINT", close);
    process.once("SIGTERM", close);
  } catch (error) {
    server.close();
    await chain.close();
    throw error;
  }
}
