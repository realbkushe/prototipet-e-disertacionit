const { Contract } = require("fabric-contract-api");
const sha256 = require("../utils/hashing");
class ContractBase extends Contract {
  // KJF-RE-01 dhe KJF-RE-02
  requireRole(ctx, expectedMSP, expectedRole) {
    const mspId = ctx.clientIdentity.getMSPID();
    const role = ctx.clientIdentity.getAttributeValue("role");
    if (mspId !== expectedMSP || role !== expectedRole)
      throw new Error("Veprim i paautorizuar për identitetin aktual");
  }

  role(ctx, ...allowed) {
    const roles = {
      doctor: "MedicalMSP",
      pharmacist: "PharmacyMSP",
      depot: "DepotMSP",
      admin: "CentralMSP",
      auditor: "CentralMSP"
    };
    const role = ctx.clientIdentity.getAttributeValue("role");
    if (!allowed.includes(role)) throw Error("Akses i kufizuar");
    this.requireRole(ctx, roles[role], role);
    return role;
  }
  txTime(ctx) {
    return Number(ctx.stub.getTxTimestamp().seconds.toString());
  }
  async readState(ctx, key) {
    const raw = await ctx.stub.getState(key);
    if (!raw?.length) throw Error("Regjistrimi nuk u gjet");
    return JSON.parse(raw.toString());
  }
  async put(ctx, key, value) {
    await ctx.stub.putState(key, Buffer.from(JSON.stringify(value)));
  }
  async list(ctx, prefix) {
    const iterator = await ctx.stub.getStateByRange(prefix, prefix + "\uffff");
    const rows = [];
    try {
      while (true) {
        const { done, value } = await iterator.next();
        if (value) rows.push(JSON.parse(value.value.toString()));
        if (done) break;
      }
    } finally {
      await iterator.close();
    }
    return rows;
  }
  async writeAudit(ctx, rxId, action, outcome, reasons = []) {
    const time = this.txTime(ctx),
      txId = ctx.stub.getTxID();
    await this.put(ctx, "AUDIT:" + rxId + ":" + time + ":" + txId, {
      rxId,
      action,
      outcome,
      reasons,
      time,
      txId,
      organization: ctx.clientIdentity.getMSPID(),
      actor: sha256(ctx.clientIdentity.getID()),
      role: ctx.clientIdentity.getAttributeValue("role")
    });
  }
  async details(ctx, rx) {
    const raw = await ctx.stub.getPrivateData("collectionPrescriptionDetails", "RX:" + rx.rxId);
    if (!raw?.length || sha256(raw) !== rx.payloadHash)
      throw Error("Përmbajtja e recetës nuk u verifikua");
    return JSON.parse(raw.toString());
  }
  async checkExecutionConditions(ctx, rx, now) {
    const reasons = [];
    if (rx.status !== "ACTIVE") reasons.push("INACTIVE");
    if (now >= rx.validUntil) reasons.push("EXPIRED");
    if ((await ctx.stub.getState("OPEN:" + rx.rxId)).length) reasons.push("SUPPLY_PENDING");
    const { drugs } = await this.details(ctx, rx);
    for (const d of drugs) {
      const raw = await ctx.stub.getState("DRUG:" + d.code);
      if (!raw.length || !JSON.parse(raw.toString()).active) {
        reasons.push("DRUG_NOT_AUTHORIZED");
        break;
      }
    }
    return { allowed: !reasons.length, reasons, rxId: rx.rxId, status: rx.status };
  }
}
module.exports = ContractBase;
