import dotenv from "dotenv";
import express from "express";
import { fileURLToPath, pathToFileURL } from "node:url";
import { manualRecord } from "../data-source/producer/manualRecord.js";
import { loadDataset } from "../data-source/mspb/loadDataset.js";
import { prepareRecord } from "./services/prepareRecord.js";
import { generateQRCode } from "./services/generateQRCode.js";
import { participantsFromEnvironment } from "./services/participants.js";
import { isHexString } from "ethers";

const base = new URL("../", import.meta.url);
const resolve = (path) => fileURLToPath(new URL(path, base));
dotenv.config({ path: resolve(".env") });
const participants = await participantsFromEnvironment();
const app = express();
app.use(express.static(resolve("web")));
app.use("/abi", express.static(resolve("blockchain/abi")));
for (const [path, file] of Object.entries({
  "/ethers.js": "node_modules/ethers/dist/ethers.umd.min.js",
  "/connex.js": "node_modules/@vechain/connex/dist/connex.min.js",
  "/vechain-testnet.json": "blockchain/deployment/vechain-testnet.json"
}))
  app.get(path, (_, res) =>
    path === "/vechain-testnet.json" && process.env.LOCAL_CHAIN_CONFIG
      ? res.json(JSON.parse(process.env.LOCAL_CHAIN_CONFIG))
      : res.sendFile(resolve(file))
  );
app.get("/local-access", (_, res) => {
  if (!participants.localAccounts) return res.sendStatus(404);
  res.set("Cache-Control","no-store").json(participants.localAccounts);
});
app.get("/qr/:id", async (req, res) => {
  if (!isHexString(req.params.id, 32)) return res.sendStatus(400);
  res.type("png").send(await generateQRCode(req.params.id));
});
app.use("/api", participants.authenticate);
app.use("/api", express.json({ limit: "8mb" }));
const role = (expected) => (req, res, next) => req.participant.role === expected
  ? next()
  : res.status(403).json({ error: "Roli juaj nuk e lejon këtë veprim." });

app.get("/api/session", (req, res) => res.json(req.participant));
app.get("/api/admin/participants", role("admin"), async (_, res) => res.json(await participants.list()));
app.post("/api/admin/participants", role("admin"), async (req, res) => {
  res.json(await participants.update(req.body.address, req.body.role, req.body.active));
});
app.post("/api/records", role("producer"), async (req, res) => {
  const record = manualRecord(req.body);
  await participants.checkSource(req.participant.address, record.hiveId, record.sourceId);
  res.json(await prepareRecord(record));
});
app.post("/api/import", role("producer"), async (req, res) => {
  const rows = loadDataset(req.body.csv, req.body.fields);
  if (!rows.length || rows.length > 2000) return res.status(400).json({error:"Përdorni një skedar me 1–2000 regjistrime."});
  const sources = new Map();
  for (const row of rows) sources.set(JSON.stringify([row.hiveId,row.sourceId]),row);
  for (const row of sources.values())
    await participants.checkSource(req.participant.address, row.hiveId, row.sourceId);
  const groups = [];
  for (let i = 0; i < rows.length; i += 10)
    groups.push(await Promise.all(rows.slice(i, i+10).map(prepareRecord)));
  res.json(groups);
});
app.get("/api/records/:id", role("producer"), async (req, res) =>
  res.json(await participants.record(req.participant.address, req.params.id))
);
app.use((err, req, res, next) =>
  res.status(err.status || 400).json({ error: err.code ? "Kontrolloni të dhënat e ruajtura." : err.message })
);
export { app };
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  app.listen(Number(process.env.PORT || 4102), "127.0.0.1");
