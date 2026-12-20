import "dotenv/config";
import { Wallet, JsonRpcProvider, ContractFactory, NonceManager } from "ethers";
import { writeFileSync } from "node:fs";
import { artifacts } from "./compile.js";
import { configureWorkflow } from "./configureWorkflow.js";
const rpc = new JsonRpcProvider(process.env.SEPOLIA_RPC_URL);
if ((await rpc.getNetwork()).chainId !== 11155111n) throw Error("Nevojitet rrjeti Sepolia");
const signer = new NonceManager(new Wallet(process.env.DEPLOYER_KEY, rpc));
async function deploy(name, ...args) {
  const { abi, bytecode } = artifacts[name];
  const c = await new ContractFactory(abi, bytecode, signer).deploy(...args);
  await c.waitForDeployment();
  console.log(name, c.target);
  return c;
}
const actors = await deploy("ActorRegistry"),
  products = await deploy("ProductCatalog");
const inventory = await deploy("InventoryLedger", actors.target, products.target);
const history = await deploy("DeliveryHistory", actors.target);
const workflow = await deploy(
  "DeliveryWorkflow",
  actors.target,
  products.target,
  inventory.target,
  history.target
);
await configureWorkflow(inventory, history, workflow.target);
const inspector = await deploy(
  "DeliveryInspector",
  workflow.target,
  inventory.target,
  history.target
);
const evidence = await deploy("DeliveryEvidence", workflow.target);
writeFileSync(
  new URL("sepolia.json", import.meta.url),
  JSON.stringify(
    {
      actorRegistryAddress: actors.target,
      productCatalogAddress: products.target,
      inventoryLedgerAddress: inventory.target,
      deliveryHistoryAddress: history.target,
      deliveryWorkflowAddress: workflow.target,
      deliveryInspectorAddress: inspector.target,
      deliveryEvidenceAddress: evidence.target
    },
    null,
    2
  )
);
