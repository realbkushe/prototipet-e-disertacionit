import { parse } from "csv-parse/sync";
import { parseMeasurements } from "./parseMeasurements.js";
export function loadDataset(csv, fields) {
  return parse(csv, { columns: true, trim: true, bom: true, skip_empty_lines: true }).map((row) =>
    parseMeasurements(row, fields)
  );
}
