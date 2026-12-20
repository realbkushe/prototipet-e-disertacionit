export async function getNetworkConfig() {
  const config = await (await fetch("/sepolia.json")).json();
  if (config.mode === "local") return config;
  const saved = localStorage.getItem("ad-network");
  return saved ? { ...config, ...JSON.parse(saved) } : config;
}
