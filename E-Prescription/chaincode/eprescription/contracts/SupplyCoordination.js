const ContractBase = require("../ledger/ContractBase");
const sha256 = require("../utils/hashing");
const collection = "collectionSupplyRequests";
class SupplyCoordination extends ContractBase {
  constructor() {
    super("SupplyCoordination");
  }
  async openSupplyRequest(ctx, rxId) {
    this.requireRole(ctx, "PharmacyMSP", "pharmacist");
    const rx = await this.readState(ctx, "RX:" + rxId),
      now = this.txTime(ctx);
    if (
      rx.status !== "ACTIVE" ||
      now >= rx.validUntil ||
      (await ctx.stub.getState("OPEN:" + rxId)).length
    )
      throw Error("Kërkesa për furnizim nuk lejohet");
    const raw = ctx.stub.getTransient().get("missingDrugs");
    if (!raw?.length) throw Error("Mungojnë barnat");
    const drugs = JSON.parse(raw.toString());
    if (
      !Array.isArray(drugs) ||
      !drugs.length ||
      new Set(drugs.map((d) => d.code)).size !== drugs.length
    )
      throw Error("Kontrolloni listën");
    const items = [];
    for (const { code, quantity } of drugs) {
      if (
        !/^[A-Z0-9-]{1,40}$/.test(code) ||
        !Number.isSafeInteger(quantity) ||
        quantity < 1 ||
        !(await this.readState(ctx, "DRUG:" + code)).active
      )
        throw Error("Kontrolloni kodin dhe sasinë");
      items.push({ code, quantity });
    }
    const requestId = "SUP-" + ctx.stub.getTxID(),
      key = "SUPPLY:" + requestId;
    const data = Buffer.from(JSON.stringify({ requestId, items }));
    await ctx.stub.putPrivateData(collection, key, data);
    await this.put(ctx, key, {
      requestId,
      status: "OPEN",
      createdAt: now,
      payloadHash: sha256(data)
    });
    await this.put(ctx, "OPEN:" + rxId, { requestId });
    await this.put(ctx, "LINK:" + requestId, { rxId });
    await this.writeAudit(ctx, rxId, "SUPPLY_REQUESTED", "ACCEPTED");
    ctx.stub.setEvent("SupplyRequested", Buffer.from(JSON.stringify({ requestId })));
    return JSON.stringify({ requestId, status: "OPEN" });
  }
  async completeSupplyRequest(ctx, requestId) {
    this.requireRole(ctx, "DepotMSP", "depot");
    const key = "SUPPLY:" + requestId,
      s = await this.readState(ctx, key);
    if (s.status !== "OPEN") throw Error("Furnizimi është mbyllur");
    const { rxId } = await this.readState(ctx, "LINK:" + requestId);
    if ((await this.readState(ctx, "OPEN:" + rxId)).requestId !== requestId)
      throw Error("Referencë e pavlefshme");
    s.status = "COMPLETED";
    s.completedAt = this.txTime(ctx);
    await this.put(ctx, key, s);
    await ctx.stub.deleteState("OPEN:" + rxId);
    await this.writeAudit(ctx, rxId, "SUPPLY_COMPLETED", "ACCEPTED");
    ctx.stub.setEvent("SupplyCompleted", Buffer.from(JSON.stringify({ requestId })));
    return JSON.stringify(s);
  }
  async getSupplyRequest(ctx, requestId) {
    this.role(ctx, "pharmacist", "depot");
    const key = "SUPPLY:" + requestId,
      s = await this.readState(ctx, key);
    const raw = await ctx.stub.getPrivateData(collection, key);
    if (!raw.length || sha256(raw) !== s.payloadHash) throw Error("Furnizimi nuk u verifikua");
    return JSON.stringify({ ...s, ...JSON.parse(raw.toString()) });
  }
  async getPendingSupplyRequests(ctx) {
    this.role(ctx, "pharmacist", "depot");
    return JSON.stringify((await this.list(ctx, "SUPPLY:")).filter((s) => s.status === "OPEN"));
  }
}
module.exports = SupplyCoordination;
