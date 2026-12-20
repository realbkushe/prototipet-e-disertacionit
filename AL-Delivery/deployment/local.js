import { createServer } from "node:http";
import { ContractFactory, JsonRpcProvider } from "ethers";
import { artifacts } from "./compile.js";
import { configureWorkflow } from "./configureWorkflow.js";

if (process.platform === "win32" && process.versions.modules === "137")
  process.env.UWS_USE_FALLBACK ??= "1";
const { default: ganache } = await import("ganache");
const host = "127.0.0.1";
const chainId = 31337;
const chain = ganache.server({
  chain: { chainId },
  wallet: { totalAccounts: 10 },
  logging: { quiet: true }
});
await chain.listen(0, host);
const rpc = "http://" + host + ":" + chain.address().port;
const provider = new JsonRpcProvider(rpc, chainId);
const server = createServer();

function listen(port) {
  return new Promise((resolve, reject) => {
    const failed = error => {
      server.off("listening", ready);
      reject(error);
    };
    const ready = () => {
      server.off("error", failed);
      resolve();
    };
    server.once("error", failed);
    server.once("listening", ready);
    server.listen(port, host);
  });
}

try {
  const [operator, ...accounts] = await provider.listAccounts();
  async function deploy(name, ...args) {
    const { abi, bytecode } = artifacts[name];
    const contract = await new ContractFactory(abi, bytecode, operator).deploy(...args);
    await contract.waitForDeployment();
    return contract;
  }
  const actors = await deploy("ActorRegistry");
  const products = await deploy("ProductCatalog");
  const inventory = await deploy("InventoryLedger", actors.target, products.target);
  const history = await deploy("DeliveryHistory", actors.target);
  const workflow = await deploy("DeliveryWorkflow", actors.target, products.target, inventory.target, history.target);
  await configureWorkflow(inventory, history, workflow.target);
  const inspector = await deploy("DeliveryInspector", workflow.target, inventory.target, history.target);
  const evidence = await deploy("DeliveryEvidence", workflow.target);
  const [productIds] = await products.getProducts();
  const ids = Array.from(productIds);
  await (await inventory.initializeInventoryBatch(operator.address, ids, ids.map(() => 1000000))).wait();
  const roles = [{ label: "Operatori qendror", address: operator.address }];
  for (const [index, account] of accounts.entries()) {
    const number = index + 1;
    const label = index < 3 ? "Biznesi " + number : "Llogari prove " + number;
    if (index < 3) {
      await (await actors.registerBusiness(account.address, "TEST" + number, label)).wait();
      await (await inventory.initializeInventoryBatch(account.address, ids, ids.map(() => 10000))).wait();
    }
    roles.push({ label, address: account.address });
  }
  process.env.LOCAL_CHAIN_CONFIG = JSON.stringify({
    mode: "local", rpc, chainId, roles,
    actorRegistryAddress: actors.target,
    productCatalogAddress: products.target,
    inventoryLedgerAddress: inventory.target,
    deliveryHistoryAddress: history.target,
    deliveryWorkflowAddress: workflow.target,
    deliveryInspectorAddress: inspector.target,
    deliveryEvidenceAddress: evidence.target
  });
  const { app } = await import("../server.js");
  server.on("request", app);
  try {
    await listen(Number(process.env.LOCAL_AD_PORT || 4101));
  } catch (error) {
    if (error.code !== "EADDRINUSE") throw error;
    await listen(0);
  }
  console.log("AL-Delivery · http://" + host + ":" + server.address().port);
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
} finally {
  provider.destroy();
}
