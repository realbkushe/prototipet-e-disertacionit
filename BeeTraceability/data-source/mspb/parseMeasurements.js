import { mapHiveIdentifiers } from "./mapHiveIdentifiers.js";
export function parseMeasurements(
  row,
  { hive = "hiveId", time = "timestamp", source = "MSPB", identifiers = {} } = {}
) {
  const value = row[time];
  const date = /^\d{10,13}$/.test(value)
    ? new Date(Number(value) * (value.length === 10 ? 1000 : 1))
    : new Date(value);
  return {
    hiveId: mapHiveIdentifiers(row[hive], identifiers),
    sourceId: source,
    observedAt: date.toISOString(),
    activity: "Matje automatike",
    measurements: row
  };
}
