export function manualRecord(input) {
  return {
    hiveId: input.hiveId,
    sourceId: "MANUAL",
    observedAt: input.observedAt,
    activity: input.activity,
    quantity: input.quantity === "" ? null : Number(input.quantity),
    notes: String(input.notes || ""),
    correctionOf: input.correctionOf || null
  };
}
