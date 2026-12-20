const ContractBase = require("../ledger/ContractBase");
const sha256 = require("../utils/hashing");
const validatePrescription = require("../validation/validatePrescription");
class PrescriptionLifecycle extends ContractBase {
  constructor() {
    super("PrescriptionLifecycle");
  }
  // KF-RE-01–04; KJF-RE-01–03
  async createPrescription(ctx, validUntil) {
    this.requireRole(ctx, "MedicalMSP", "doctor");

    const raw = ctx.stub.getTransient().get("prescription");
    if (!raw) throw Error("Mungojnë të dhënat e recetës");

    const details = JSON.parse(raw.toString());
    validatePrescription(details);

    const rxId = "RX-" + ctx.stub.getTxID();
    const now = this.txTime(ctx);
    if (!Number.isSafeInteger(Number(validUntil)) || Number(validUntil) <= now)
      throw Error("Afat i pavlefshëm");

    const shared = {
      doctor: sha256(ctx.clientIdentity.getID()),
      docType: "prescription",
      rxId: rxId,
      status: "ACTIVE",
      validUntil: Number(validUntil),
      payloadHash: sha256(raw),
      createdAt: now,
      updatedAt: now,
      createdByMSP: ctx.clientIdentity.getMSPID()
    };

    await ctx.stub.putPrivateData("collectionPrescriptionDetails", "RX:" + rxId, raw);
    await ctx.stub.putState("RX:" + rxId, Buffer.from(JSON.stringify(shared)));
    await this.writeAudit(ctx, rxId, "CREATED", "ACCEPTED");
    ctx.stub.setEvent("PrescriptionActivated", Buffer.from(JSON.stringify({ rxId, validUntil })));

    return { rxId, status: "ACTIVE" };
  }
  async cancelPrescription(ctx, rxId) {
    this.requireRole(ctx, "MedicalMSP", "doctor");
    const key = "RX:" + rxId,
      rx = await this.readState(ctx, key);
    if (rx.status !== "ACTIVE" || rx.doctor !== sha256(ctx.clientIdentity.getID()))
      throw Error("Anulimi nuk lejohet");
    const reason = ctx.stub.getTransient().get("reason");
    if (!reason?.toString().trim()) throw Error("Mungon arsyeja e anulimit");
    await ctx.stub.putPrivateData("collectionPrescriptionDetails", "CANCEL:" + rxId, reason);
    rx.status = "CANCELLED";
    rx.updatedAt = this.txTime(ctx);
    rx.cancelledByMSP = ctx.clientIdentity.getMSPID();
    rx.reasonHash = sha256(reason);
    await this.put(ctx, key, rx);
    await this.writeAudit(ctx, rxId, "CANCELLED", "ACCEPTED");
    ctx.stub.setEvent("PrescriptionCancelled", Buffer.from(JSON.stringify({ rxId })));
    return JSON.stringify({ rxId, status: rx.status });
  }
  async getPrescription(ctx, rxId) {
    const role = this.role(ctx, "doctor", "pharmacist", "auditor");
    const rx = await this.readState(ctx, "RX:" + rxId);
    if (role === "doctor" && rx.doctor !== sha256(ctx.clientIdentity.getID()))
      throw Error("Recetë e një mjeku tjetër");
    if (role !== "auditor") {
      rx.details = await this.details(ctx, rx);
      if (rx.reasonHash) {
        const reason = await ctx.stub.getPrivateData(
          "collectionPrescriptionDetails",
          "CANCEL:" + rxId
        );
        if (sha256(reason) === rx.reasonHash) rx.reason = reason.toString();
      }
    }
    return JSON.stringify(rx);
  }
  async verifyPrescription(ctx, rxId) {
    this.requireRole(ctx, "PharmacyMSP", "pharmacist");
    const rx = await this.readState(ctx, "RX:" + rxId);
    const check = await this.checkExecutionConditions(ctx, rx, this.txTime(ctx));
    return JSON.stringify({ rx, details: await this.details(ctx, rx), check });
  }
  async executePrescription(ctx, rxId) {
    this.requireRole(ctx, "PharmacyMSP", "pharmacist");
    const key = `RX:${rxId}`;
    const rx = await this.readState(ctx, key);
    const now = this.txTime(ctx);
    const check = await this.checkExecutionConditions(ctx, rx, now);

    if (!check.allowed) {
      await this.writeAudit(ctx, rxId, "EXECUTION_REFUSED", "REFUSED", check.reasons);
      return JSON.stringify(check);
    }
    rx.status = "EXECUTED";
    rx.executedAt = now;
    rx.updatedAt = now;
    rx.executedByMSP = ctx.clientIdentity.getMSPID();
    rx.executionTxId = ctx.stub.getTxID();
    await ctx.stub.putState(key, Buffer.from(JSON.stringify(rx)));
    await this.writeAudit(ctx, rxId, "EXECUTED", "ACCEPTED");
    ctx.stub.setEvent(
      "PrescriptionExecuted",
      Buffer.from(JSON.stringify({ rxId, executedAt: now }))
    );
    return JSON.stringify({ allowed: true, rxId, status: rx.status });
  }
  async getHistory(ctx, rxId) {
    this.requireRole(ctx, "CentralMSP", "auditor");
    await this.readState(ctx, "RX:" + rxId);
    return JSON.stringify(await this.list(ctx, "AUDIT:" + rxId + ":"));
  }
  async getStatusHistory(ctx, rxId) {
    this.role(ctx, "doctor", "pharmacist");
    await this.getPrescription(ctx, rxId);
    return JSON.stringify(
      (await this.list(ctx, "AUDIT:" + rxId + ":")).map(({ action, outcome, time, txId }) => ({
        action,
        outcome,
        time,
        txId
      }))
    );
  }
}
module.exports = PrescriptionLifecycle;
