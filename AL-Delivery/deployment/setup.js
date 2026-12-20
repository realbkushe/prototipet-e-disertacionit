import { copyFileSync, constants } from "node:fs";
copyFileSync(
  new URL("../.env.example", import.meta.url),
  new URL("../.env", import.meta.url),
  constants.COPYFILE_EXCL
);
console.log(
  "Konfigurimi u krijua në .env. Plotësoni SEPOLIA_RPC_URL dhe DEPLOYER_KEY për llogarinë e vendosjes. Portofolat e pjesëmarrësve lidhen në MetaMask."
);
