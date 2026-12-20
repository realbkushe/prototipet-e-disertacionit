import { getNetworkConfig } from "./network.js";
export async function bindContracts(state, signer) {
  const load = async (name) => (await fetch("/abi/" + name + ".json")).json();
  const [ACTOR_ABI, PRODUCT_ABI, INVENTORY_ABI, WORKFLOW_ABI, HISTORY_ABI] = await Promise.all(
    [
      "ActorRegistry",
      "ProductCatalog",
      "InventoryLedger",
      "DeliveryWorkflow",
      "DeliveryHistory"
    ].map(load)
  );
  const {
    actorRegistryAddress,
    productCatalogAddress,
    inventoryLedgerAddress,
    deliveryWorkflowAddress,
    deliveryHistoryAddress
  } = await getNetworkConfig();
  if (!deliveryWorkflowAddress) throw Error("Kontratat nuk janë vendosur ende në Sepolia.");
  state.contracts = {
    actors: new ethers.Contract(actorRegistryAddress, ACTOR_ABI, signer),
    products: new ethers.Contract(productCatalogAddress, PRODUCT_ABI, signer),
    inventory: new ethers.Contract(inventoryLedgerAddress, INVENTORY_ABI, signer),
    workflow: new ethers.Contract(deliveryWorkflowAddress, WORKFLOW_ABI, signer),
    history: new ethers.Contract(deliveryHistoryAddress, HISTORY_ABI, signer)
  };
}
