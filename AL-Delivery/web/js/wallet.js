import { getNetworkConfig } from "./network.js";
import { bindContracts } from "./contracts.js";
export async function connect(state) {
  const config = await getNetworkConfig();
  if (config.mode === "local") {
    const provider = new ethers.JsonRpcProvider(config.rpc, config.chainId);
    const signer = await provider.getSigner(document.querySelector("#localRole").value);
    await bindContracts(state, signer);
    state.account = await signer.getAddress();
    state.operator = await state.contracts.actors.centralOperator();
    state.central = state.operator === state.account;
    state.local = true;
    return;
  }
  if (!window.ethereum) throw Error("Lidhni MetaMask dhe përzgjidhni llogarinë Sepolia.");
  await ethereum.request({ method: "eth_requestAccounts" });
  await ethereum.request({
    method: "wallet_switchEthereumChain",
    params: [{ chainId: "0xaa36a7" }]
  });
  const provider = new ethers.BrowserProvider(ethereum);
  if ((await provider.getNetwork()).chainId !== 11155111n) throw Error("Zgjidhni Sepolia");
  const signer = await provider.getSigner();
  await bindContracts(state, signer);
  state.account = await signer.getAddress();
  state.operator = await state.contracts.actors.centralOperator();
  state.central = state.operator === state.account;
}
for (const e of ["accountsChanged", "chainChanged"])
  window.ethereum?.on?.(e, () => location.reload());
