export async function balances(inventory, a, p) {
  const [total, reserved, available] = await Promise.all(
    ["getInventory", "getReservedInventory", "getAvailableInventory"].map((f) =>
      inventory[f](a, p)
    )
  );
  return { total, reserved, available };
}
