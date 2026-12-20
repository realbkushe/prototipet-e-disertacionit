import { writeFile } from "node:fs/promises";
import { dataReference } from "./dataReference.js";
import { encryptFields } from "../encryption/encryptFields.js";
import { payloadHash } from "../integrity/payloadHash.js";
export async function saveRecord(record) {
  const text = JSON.stringify(record),
    hash = payloadHash(text);
  try {
    await writeFile(await dataReference(hash), encryptFields(text), { flag: "wx", mode: 0o600 });
  } catch (e) {
    if (e.code !== "EEXIST") throw e;
  }
  return hash;
}
