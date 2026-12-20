import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
const roles = ["DOCTOR", "PHARMACIST", "DEPOT", "ADMIN", "AUDITOR"];
const config = roles.map((r) => r + "_TOKEN=" + randomBytes(32).toString("hex"));
writeFileSync(".env", ["PORT=4103", ...config, ""].join("\n"), { mode: 0o600, flag: "wx" });
