import dotenv from "dotenv";
import express from "express";
import { fileURLToPath, pathToFileURL } from "node:url";
const base = new URL("../", import.meta.url);
const resolve = (path) => fileURLToPath(new URL(path, base));
dotenv.config({ path: resolve(".env") });
import { authentication } from "./middleware/authentication.js";
import { connection } from "./gateway/connection.js";
import { submit } from "./gateway/transactionStatus.js";
import { operations } from "./routes/operations.js";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const local = process.env.LOCAL_PRESCRIPTION === "1";
const localLedger = local ? require("./local/ledger.cjs") : null;
const app = express();
app.use(express.static(resolve("web")));
app.use(express.json({ limit: "256kb" }));
app.get("/mode", (_, res) =>
  res.json({
    mode: local ? "memory" : "fabric",
    roles: local ? JSON.parse(process.env.LOCAL_ROLE_TOKENS) : null
  })
);
app.use("/api", authentication);
app.get("/api/session", (req, res) => res.json({ role: req.role, user: req.user }));
app.post("/api/:method", async (req, res) => {
  const { method } = req.params;
  if (!Object.hasOwn(operations, method)) return res.sendStatus(404);
  const [name, roles, fields, endorsingOrganizations, secret] = operations[method];
  if (!roles.includes(req.role)) return res.status(403).json({ error: "Veprim i paautorizuar" });
  if (fields.some((k) => !String(req.body[k] ?? "").trim()) || (secret && !req.body[secret]))
    return res.status(400).json({ error: "Të dhëna të paplota" });
  const options = { arguments: fields.map((k) => String(req.body[k])) };
  if (endorsingOrganizations) options.endorsingOrganizations = endorsingOrganizations;
  if (secret)
    options.transientData = {
      [secret]: Buffer.from(
        secret === "reason" ? String(req.body[secret]) : JSON.stringify(req.body[secret])
      )
    };
  if (local) {
    if (method === "openSupplyRequest") {
      const result = await localLedger.invoke({
        name: "PrescriptionLifecycle",
        method: "verifyPrescription",
        role: req.role,
        args: [req.body.rxId]
      });
      const v = result.result;
      if (
        !v.check.allowed ||
        !Array.isArray(req.body.missingDrugs) ||
        req.body.missingDrugs.some(
          (d) =>
            !v.details.drugs.some((item) => item.code === d.code && d.quantity <= item.quantity)
        )
      )
        return res.status(400).json({ error: "Kontrolloni recetën dhe barnat e kërkuara" });
    }
    res.json(
      await localLedger.invoke({
        name,
        method,
        role: req.role,
        args: options.arguments,
        transient: options.transientData,
        write: Boolean(endorsingOrganizations)
      })
    );
    return;
  }
  const c = connection(req.role, req.user);
  try {
    const contract = c.network.getContract("eprescription", name);
    if (method === "openSupplyRequest") {
      const v = JSON.parse(
        Buffer.from(
          await c.network
            .getContract("eprescription", "PrescriptionLifecycle")
            .evaluateTransaction("verifyPrescription", req.body.rxId)
        ).toString()
      );
      if (
        !v.check.allowed ||
        !Array.isArray(req.body.missingDrugs) ||
        req.body.missingDrugs.some(
          (d) =>
            !v.details.drugs.some((item) => item.code === d.code && d.quantity <= item.quantity)
        )
      )
        return res.status(400).json({ error: "Kontrolloni recetën dhe barnat e kërkuara" });
    }
    const proposal = contract.newProposal(method, options);
    if (!endorsingOrganizations)
      return res.json({ result: JSON.parse(Buffer.from(await proposal.evaluate()).toString()) });
    res.json(await submit(proposal));
  } finally {
    c.close();
  }
});
app.use((err, req, res, next) =>
  res.status(502).json({
    error: local
      ? err.message
      : "Veprimi nuk u konfirmua. Kontrolloni statusin përpara ridërgimit.",
    txId: err.txId
  })
);
export { app };
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  app.listen(process.env.PORT || 4103, "127.0.0.1");
}
