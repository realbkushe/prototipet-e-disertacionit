import { loadDataset } from "../../data-source/mspb/loadDataset.js";
import { prepareRecord } from "./prepareRecord.js";
export async function batchImport({ csv, fields }) {
  const groups = [];
  const rows = loadDataset(csv, fields);
  for (let i = 0; i < rows.length; i += 10)
    groups.push(await Promise.all(rows.slice(i, i + 10).map(prepareRecord)));
  return groups;
}
