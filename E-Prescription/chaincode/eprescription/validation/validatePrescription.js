module.exports = function validatePrescription(details) {
  if (
    !details ||
    typeof details.patientId !== "string" ||
    !details.patientId.trim() ||
    !Array.isArray(details.drugs) ||
    !details.drugs.length
  )
    throw Error("Plotësoni të dhënat e pacientit dhe barnat");
  const used = new Set();
  for (const d of details.drugs) {
    if (
      !/^[A-Z0-9-]{1,40}$/.test(d.code) ||
      used.has(d.code) ||
      !Number.isSafeInteger(d.quantity) ||
      d.quantity < 1 ||
      typeof d.dose !== "string" ||
      !d.dose.trim() ||
      !d.instructions?.trim()
    )
      throw Error("Kontrolloni kodin, sasinë, dozën dhe udhëzimet");
    used.add(d.code);
  }
};
