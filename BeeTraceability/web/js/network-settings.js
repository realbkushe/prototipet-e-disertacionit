import { getNetworkConfig } from "./network.js";
const config = await getNetworkConfig();
const form = document.querySelector("#configForm"),
  status = document.querySelector("#networkStatus"),
  feedback = document.querySelector("#feedback");
const fields = [
  "ApiaryRegistry",
  "HiveDataLedger",
  "BatchRegistry",
  "ProductTraceability",
  "TraceabilityInspector",
  "QualityAttestation"
];
status.textContent =
  config.mode === "local"
    ? "Konfigurimi i rrjetit lokal krijohet automatikisht."
    : "Për administrimin dhe aksesin sipas rolit, vendosni adresat e kontratave te blockchain/deployment/vechain-testnet.json. Adresat që ruhen në shfletues përdoren për konsultim kur mungon konfigurimi i skedarit.";
for (const field of fields) {
  const label = document.createElement("label"),
    input = document.createElement("input");
  label.textContent = field;
  input.name = field;
  input.value = config[field] || "";
  input.placeholder = "0x...";
  input.disabled = config.mode === "local";
  label.append(input);
  form.append(label);
}
const save = document.createElement("button"),
  reset = document.createElement("button");
save.textContent = "Ruaj konfigurimin";
reset.textContent = "Përdor konfigurimin e skedarit";
reset.type = "button";
save.disabled = reset.disabled = config.mode === "local";
form.append(save, reset);
form.onsubmit = (e) => {
  e.preventDefault();
  const entries = Object.fromEntries(new FormData(form));
  for (const [name, address] of Object.entries(entries)) {
    if (address && !ethers.isAddress(address)) {
      feedback.textContent = "Adresa nuk është e vlefshme: " + name;
      return;
    }
    if (address) entries[name] = ethers.getAddress(address);
  }
  localStorage.setItem("bt-network", JSON.stringify(entries));
  feedback.textContent = "Konfigurimi u ruajt në këtë shfletues.";
};
reset.onclick = () => {
  localStorage.removeItem("bt-network");
  location.reload();
};
