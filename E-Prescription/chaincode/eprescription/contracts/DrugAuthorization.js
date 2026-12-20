const ContractBase = require("../ledger/ContractBase");
class DrugAuthorization extends ContractBase {
  constructor() {
    super("DrugAuthorization");
  }
  async registerDrug(ctx, code, name) {
    this.requireRole(ctx, "CentralMSP", "admin");
    if (
      !/^[A-Z0-9-]{1,40}$/.test(code) ||
      !name.trim() ||
      (await ctx.stub.getState("DRUG:" + code)).length
    )
      throw Error("Kontrolloni barin dhe kodin");
    const drug = { code, name, active: true, updatedAt: this.txTime(ctx) };
    await this.put(ctx, "DRUG:" + code, drug);
    return JSON.stringify(drug);
  }
  async updateDrugStatus(ctx, code, status) {
    this.requireRole(ctx, "CentralMSP", "admin");
    if (!["true", "false"].includes(status)) throw Error("Status i pavlefshëm");
    const drug = await this.readState(ctx, "DRUG:" + code);
    drug.active = status === "true";
    drug.updatedAt = this.txTime(ctx);
    await this.put(ctx, "DRUG:" + code, drug);
    return JSON.stringify(drug);
  }
  async isDrugAuthorized(ctx, code) {
    this.role(ctx, "admin", "pharmacist", "doctor");
    return JSON.stringify((await this.readState(ctx, "DRUG:" + code)).active);
  }
  async getAuthorizedDrugs(ctx) {
    this.role(ctx, "admin", "pharmacist", "doctor");
    return JSON.stringify((await this.list(ctx, "DRUG:")).filter((d) => d.active));
  }
  async updateDirective(ctx, code, text) {
    this.requireRole(ctx, "CentralMSP", "admin");
    if (!text.trim()) throw Error("Mungon direktiva");
    const drug = await this.readState(ctx, "DRUG:" + code);
    drug.directive = text;
    drug.updatedAt = this.txTime(ctx);
    await this.put(ctx, "DRUG:" + code, drug);
    ctx.stub.setEvent("DirectiveUpdated", Buffer.from(JSON.stringify({ code })));
    return JSON.stringify(drug);
  }
}
module.exports = DrugAuthorization;
