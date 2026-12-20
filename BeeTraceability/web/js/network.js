export async function getNetworkConfig() {
  const config = await (await fetch("/vechain-testnet.json")).json();
  if (config.mode === "local") return config;
  const saved = localStorage.getItem("bt-network");
  return saved ? { ...JSON.parse(saved), ...config } : config;
}
