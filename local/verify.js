import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { ethers } from "../AL-Delivery/node_modules/ethers/lib.esm/index.js";
import { randomUUID } from "node:crypto";
const get = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw Error(url + " " + r.status);
  return r.json();
};
const { urls } = JSON.parse(await readFile(new URL("../runtime/local-ports.json", import.meta.url), "utf8").catch(error => {
  if (error.code === "ENOENT") throw Error("Nis të tre prototipet me npm run local.");
  throw error;
}));
const { ad: adURL, bt: btURL, re: rxURL } = urls;
if (!adURL || !btURL || !rxURL) throw Error("Nis të tre prototipet me npm run local.");
const send = async (tx) => (await tx).wait();
const suffix = randomUUID();
const hash = ethers.id;
async function delivery() {
  const c = await get(adURL + "/sepolia.json");
  assert.equal(c.mode, "local");
  const provider = new ethers.JsonRpcProvider(c.rpc);
  const [operator, business] = await Promise.all(
    c.roles.slice(0, 2).map((r) => provider.getSigner(r.address))
  );
  const contract = async (name, address, signer = operator) =>
    new ethers.Contract(address, await get(adURL + "/abi/" + name + ".json"), signer);
  const catalog = await contract("ProductCatalog", c.productCatalogAddress);
  const inventory = await contract("InventoryLedger", c.inventoryLedgerAddress);
  const workflow = await contract("DeliveryWorkflow", c.deliveryWorkflowAddress);
  const proof = await contract("DeliveryEvidence", c.deliveryEvidenceAddress, business);
  const p = (await catalog.getProducts())[0][0];
  const init = await inventory.getInventory(operator.address, p);
  const requestId = await workflow.nextRequestId();
  await send(workflow.createTransferRequest(business.address, p, 5));
  assert.equal((await workflow.getRequest(requestId)).status, 1n);
  await assert.rejects(workflow.confirmRequest.staticCall(requestId));
  await send(workflow.connect(business).confirmRequest(requestId));
  assert.equal(await inventory.getInventory(operator.address, p), init - 5n);
  await assert.rejects(workflow.connect(business).confirmRequest.staticCall(requestId));
  await send(proof.recordEvidence(requestId, hash("receipt-" + suffix)));
  assert.equal((await proof.getEvidence(requestId)).length, 1);
  const returnId = await workflow.nextRequestId();
  await send(workflow.connect(business).createReturnRequest(p, 2));
  await send(workflow.confirmRequest(returnId));
  assert.equal(await inventory.getInventory(operator.address, p), init - 3n);
  const rejectedId = await workflow.nextRequestId();
  await send(workflow.createTransferRequest(business.address, p, 1));
  await send(workflow.connect(business).rejectRequest(rejectedId, "Kontroll prove"));
  assert.equal((await workflow.getRequest(rejectedId)).status, 3n);
  assert.equal(await inventory.getInventory(operator.address, p), init - 3n);
  console.log("SD-AD-01/02/03: OK");
  provider.destroy();
}
async function bee() {
  const c = await get(btURL + "/vechain-testnet.json");
  assert.equal(c.mode, "local");
  const provider = new ethers.JsonRpcProvider(c.rpc);
  const producer = await provider.getSigner(c.roles[1].address),
    seller = await provider.getSigner(c.roles[2].address);
  const contract = async (name, signer = producer) =>
    new ethers.Contract(c[name], await get(btURL + "/abi/" + name + ".json"), signer);
  const records = await contract("HiveDataLedger"),
    batches = await contract("BatchRegistry"),
    products = await contract("ProductTraceability");
  const proof = await contract("QualityAttestation");
  const h = hash("K-001"),
    source = hash("MANUAL"),
    now = Number((await provider.getBlock("latest")).timestamp);
  async function submit(label, previous = ethers.ZeroHash) {
    const receipt = await send(
      records.submitRecord(
        h,
        source,
        now,
        hash(label + suffix),
        "record:" + label + suffix,
        previous
      )
    );
    return receipt.logs
      .map((l) => {
        try {
          return records.interface.parseLog(l);
        } catch {
          return null;
        }
      })
      .find((l) => l?.name === "RecordSubmitted").args.recordId;
  }
  const accepted = await submit("accepted"),
    rejected = await submit("rejected");
  await send(records.reviewRecord(accepted, true, ""));
  await send(records.reviewRecord(rejected, false, "Kontroll prove"));
  const corrected = await submit("corrected", accepted);
  await send(records.reviewRecord(corrected, true, ""));
  const batch = hash("batch-" + suffix),
    product = hash("product-" + suffix);
  await send(batches.createBatch(batch, [h]));
  await assert.rejects(batches.addRecordsToBatch.staticCall(batch, [rejected]));
  await assert.rejects(batches.addRecordsToBatch.staticCall(batch, [accepted]));
  await send(batches.addRecordsToBatch(batch, [corrected]));
  await send(batches.closeBatch(batch));
  const metadata = JSON.stringify({ name: "Produkt prove", batch: suffix });
  await send(products.createProduct(product, batch, hash(metadata), metadata));
  await assert.rejects(products.getPublicTrace(product));
  await send(products.connect(seller).verifyAndPublish(product));
  const inspector = await contract("TraceabilityInspector");
  assert.equal((await inspector.inspect(product)).valid, true);
  await send(proof.issue(product, hash("certificate-" + suffix), "QC-" + suffix));
  assert.equal((await proof.getAttestations(product))[0].active, true);
  await send(proof.revoke(product, 0));
  assert.equal((await proof.getAttestations(product))[0].active, false);
  const qr = await fetch(btURL + "/qr/" + product);
  assert(qr.ok && qr.headers.get("content-type").startsWith("image/png"));
  console.log("SD-BT-01/02/03: OK (EVM lokale)");
  provider.destroy();
}
async function prescription() {
  const c = await get(rxURL + "/mode");
  assert.equal(c.mode, "memory");
  const api = async (method, role, data) => {
    const r = await fetch(rxURL + "/api/" + method, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + c.roles[role] },
      body: JSON.stringify(data)
    });
    if (!r.ok) throw Error(method + " " + (await r.text()));
    return (await r.json()).result;
  };
  const code = "D-" + suffix.slice(0, 8).toUpperCase();
  await api("registerDrug", "admin", { code, name: "Produkt prove" });
  const create = () =>
    api("createPrescription", "doctor", {
      validUntil: Math.floor(Date.now() / 1000) + 3600,
      prescription: {
        patientId: "PACIENT-PROVE",
        drugs: [{ code, quantity: 2, dose: "1", instructions: "Vetëm provë funksionale" }]
      }
    });
  const r = await create();
  const s = await api("openSupplyRequest", "pharmacist", {
    rxId: r.rxId,
    missingDrugs: [{ code, quantity: 1 }]
  });
  assert.equal((await api("executePrescription", "pharmacist", { rxId: r.rxId })).allowed, false);
  await api("completeSupplyRequest", "depot", { requestId: s.requestId });
  assert.equal(
    (await api("verifyPrescription", "pharmacist", { rxId: r.rxId })).rx.status,
    "ACTIVE"
  );
  assert.equal((await api("executePrescription", "pharmacist", { rxId: r.rxId })).allowed, true);
  assert.equal((await api("executePrescription", "pharmacist", { rxId: r.rxId })).allowed, false);
  const cancelled = await create();
  await api("cancelPrescription", "doctor", { rxId: cancelled.rxId, reason: "Kontroll prove" });
  assert.equal(
    (await api("verifyPrescription", "pharmacist", { rxId: cancelled.rxId })).check.allowed,
    false
  );
  const audit = await api("getAuditSummary", "auditor", { rxId: r.rxId });
  assert.equal(audit.status, "EXECUTED");
  assert((await api("listMyPrescriptions", "doctor", {})).some((item) => item.rxId === r.rxId));
  console.log("SD-RE-01/02/03: OK (regjistër në memorie)");
}
for (const fn of [delivery, bee, prescription]) await fn();
