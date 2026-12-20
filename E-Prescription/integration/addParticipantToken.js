import { randomBytes } from "node:crypto";
import { appendFileSync, readdirSync, readFileSync } from "node:fs";
import dotenv from "dotenv";

const [role, number] = process.argv.slice(2);
const organizations = { doctor: "medical", pharmacist: "pharmacy" };
if (!Object.hasOwn(organizations, role)) throw Error("Roli i pjesëmarrësit është i panjohur.");
if (!/^([2-9]|[1-9][0-9]{1,5})$/.test(number || "")) {
  throw Error("Numri i pjesëmarrësit duhet të jetë një numër i plotë nga 2 deri në 999999.");
}

const project = new URL("../", import.meta.url);
const identity = new URL("network/runtime/" + organizations[role] + "/users/" + role + "-" + number + "/msp/", project);
for (const folder of ["signcerts", "keystore"]) {
  if (readdirSync(new URL(folder, identity)).length !== 1) {
    throw Error("Certifikata ose çelësi i pjesëmarrësit nuk është gati.");
  }
}

const envFile = new URL(".env", project);
const existing = readFileSync(envFile, "utf8");
const config = dotenv.parse(existing);
const name = role.toUpperCase() + "_" + number + "_TOKEN";
if (Object.hasOwn(config, name) && config[name].length < 24) {
  throw Error("Hiqni vlerën e paplotë " + name + " nga .env dhe përsëritni komandën.");
}
if (Object.hasOwn(config, name)) {
  console.log("Kodi ekzistues " + name + " u ruajt.");
} else {
  const newline = existing.includes("\r\n") ? "\r\n" : "\n";
  const separator = existing && !existing.endsWith("\n") ? newline : "";
  appendFileSync(envFile, separator + name + "=" + randomBytes(32).toString("hex") + newline);
  console.log("Kodi " + name + " u krijua në skedarin E-Prescription/.env.");
}
console.log("Rinisni aplikacionin dhe përdorni " + name + " te Lidh identitetin.");
