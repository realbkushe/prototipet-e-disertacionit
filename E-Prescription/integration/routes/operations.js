const rx = "PrescriptionLifecycle",
  supply = "SupplyCoordination",
  drug = "DrugAuthorization";
const clinical = ["MedicalMSP", "PharmacyMSP"],
  commercial = ["PharmacyMSP", "DepotMSP"],
  central = ["CentralMSP", "MedicalMSP"];
export const operations = {
  listMyPrescriptions: ["PrescriptionQuery", ["doctor"], []],
  getAuditSummary: ["PrescriptionQuery", ["auditor"], ["rxId"]],
  createPrescription: [rx, ["doctor"], ["validUntil"], clinical, "prescription"],
  cancelPrescription: [rx, ["doctor"], ["rxId"], clinical, "reason"],
  executePrescription: [rx, ["pharmacist"], ["rxId"], clinical],
  verifyPrescription: [rx, ["pharmacist"], ["rxId"]],
  getPrescription: [rx, ["doctor", "pharmacist", "auditor"], ["rxId"]],
  getHistory: [rx, ["auditor"], ["rxId"]],
  getStatusHistory: [rx, ["doctor", "pharmacist"], ["rxId"]],
  openSupplyRequest: [supply, ["pharmacist"], ["rxId"], commercial, "missingDrugs"],
  completeSupplyRequest: [supply, ["depot"], ["requestId"], commercial],
  getSupplyRequest: [supply, ["pharmacist", "depot"], ["requestId"]],
  getPendingSupplyRequests: [supply, ["pharmacist", "depot"], []],
  registerDrug: [drug, ["admin"], ["code", "name"], central],
  updateDrugStatus: [drug, ["admin"], ["code", "status"], central],
  updateDirective: [drug, ["admin"], ["code", "text"], central],
  getAuthorizedDrugs: [drug, ["doctor", "pharmacist", "admin"], []],
  isDrugAuthorized: [drug, ["doctor", "pharmacist", "admin"], ["code"]]
};
