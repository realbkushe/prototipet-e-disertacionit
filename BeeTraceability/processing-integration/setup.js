import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { parse } from "dotenv";

const file = new URL("../.env", import.meta.url);
let current = "";
try {
  current = readFileSync(file, "utf8");
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
const existing = parse(current);
const values = {
  PORT: "4102",
  THOR_URL: "https://testnet.vechain.org",
  PUBLIC_URL: "http://127.0.0.1:4102",
  DATA_KEY: randomBytes(32).toString("hex"),
  ADMIN_TOKEN: randomBytes(32).toString("hex"),
  DEPLOYER_KEY: "",
  PRODUCER_ADDRESS: "",
  SELLER_ADDRESS: ""
};
for (const key of Object.keys(values)) {
  if (key in existing && (existing[key] || !["DATA_KEY", "ADMIN_TOKEN"].includes(key))) continue;
  const setting = key + "=" + values[key];
  const line = new RegExp("^" + key + "=.*$", "m");
  current = line.test(current) ? current.replace(line, setting) : current.trimEnd() + "\n" + setting + "\n";
}
writeFileSync(file, current.trimStart(), { mode: 0o600 });
console.log("Konfigurimi u ruajt në .env. Për panelin përdorni ADMIN_TOKEN dhe portofolin që vendosi kontratat.");
