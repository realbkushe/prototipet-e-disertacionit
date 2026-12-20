export async function configureWorkflow(inventory, history, address) {
  for (const contract of [inventory, history]) await (await contract.setWorkflow(address)).wait();
}
