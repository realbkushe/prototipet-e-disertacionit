import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const npmCli = process.env.npm_execpath;
if (!npmCli) throw Error("Ekzekuto npm run setup.");
const root = fileURLToPath(new URL("../", import.meta.url));
for (const folder of [
  "AL-Delivery",
  "BeeTraceability",
  "E-Prescription",
  "E-Prescription/chaincode/eprescription"
]) {
  const result = spawnSync(
    process.execPath,
    [npmCli, "ci", "--ignore-scripts", "--no-audit", "--no-fund"],
    { cwd: root + folder, stdio: "inherit" }
  );
  if (result.status !== 0) process.exit(result.status || 1);
}
