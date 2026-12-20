import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";
const roles = ["doctor", "pharmacist", "depot", "admin", "auditor"];
const tokens = Object.fromEntries(roles.map((role) => [role, randomBytes(24).toString("hex")]));
process.env.LOCAL_PRESCRIPTION = "1";
process.env.LOCAL_ROLE_TOKENS = JSON.stringify(tokens);
for (const role of roles) process.env[role.toUpperCase() + "_TOKEN"] = tokens[role];

const { app } = await import("../server.js");
const server = createServer(app);
const host = "127.0.0.1";
const port = Number(process.env.LOCAL_RE_PORT || process.env.PORT || 4103);
try {
  const listening = once(server, "listening");
  server.listen(port, host);
  await listening;
} catch (error) {
  if (error.code !== "EADDRINUSE") throw error;
  const listening = once(server, "listening");
  server.listen(0, host);
  await listening;
}
console.log("Receta elektronike · http://" + host + ":" + server.address().port);
