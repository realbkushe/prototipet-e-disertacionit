export function normalizeRecord(input) {
  const observedAt = Math.floor(new Date(input.observedAt).getTime() / 1000);
  return {
    ...input,
    hiveId: String(input.hiveId || "").trim(),
    sourceId: String(input.sourceId || "").trim(),
    activity: String(input.activity || "").trim(),
    observedAt
  };
}
