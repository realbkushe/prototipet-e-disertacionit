export async function commit(tx, contracts, display) {
  display("Në pritje të konfirmimit", tx.hash);
  const receipt = await tx.wait();
  const events = [];
  for (const log of receipt.logs)
    for (const c of Object.values(contracts)) {
      if (c.target.toLowerCase() !== log.address.toLowerCase()) continue;
      const event = c.interface.parseLog(log);
      if (event) events.push(event.name);
    }
  display("Blloku " + receipt.blockNumber + " · " + events.join(", "), receipt.hash);
}
