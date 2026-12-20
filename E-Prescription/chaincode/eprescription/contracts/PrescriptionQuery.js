const ContractBase = require("../ledger/ContractBase");
const sha256 = require("../utils/hashing");
class PrescriptionQuery extends ContractBase {
  constructor() {
    super("PrescriptionQuery");
  }
  async listMyPrescriptions(ctx) {
    this.requireRole(ctx, "MedicalMSP", "doctor");
    const doctor = sha256(ctx.clientIdentity.getID());
    const rows = await this.list(ctx, "RX:");
    return JSON.stringify(
      rows
        .filter((r) => r.doctor === doctor)
        .map(({ rxId, status, createdAt, validUntil }) => ({
          rxId,
          status,
          createdAt,
          validUntil
        }))
    );
  }
  async getAuditSummary(ctx, rxId) {
    this.requireRole(ctx, "CentralMSP", "auditor");
    const rx = await this.readState(ctx, "RX:" + rxId);
    const history = await this.list(ctx, "AUDIT:" + rxId + ":");
    return JSON.stringify({
      rxId,
      status: rx.status,
      createdAt: rx.createdAt,
      updatedAt: rx.updatedAt,
      accepted: history.filter((r) => r.outcome === "ACCEPTED").length,
      refused: history.filter((r) => r.outcome === "REFUSED").length,
      executionTxId: rx.executionTxId || null
    });
  }
}
module.exports = PrescriptionQuery;
