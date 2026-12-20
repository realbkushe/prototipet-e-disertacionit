import { normalizeRecord } from "./normalizeRecord.js";
import { validateRecord } from "./validateRecord.js";
import { saveRecord } from "../../privacy-security/storage/saveRecord.js";
import { readRecord } from "../../privacy-security/storage/readRecord.js";
import { id, ZeroHash } from "ethers";
export async function prepareRecord(input) {
  const r = normalizeRecord(input);
  validateRecord(r);
  const hash = await saveRecord(r);
  await readRecord(hash);
  return {
    hive: r.hiveId,
    activity: r.activity,
    hash,
    args: [
      id(r.hiveId),
      id(r.sourceId),
      r.observedAt,
      hash,
      "record:" + hash,
      r.correctionOf || ZeroHash
    ]
  };
}
