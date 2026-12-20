import { readFile } from "node:fs/promises";
import { decryptFields } from "../encryption/decryptFields.js";
import { dataReference } from "./dataReference.js";
import { verifyPayload } from "../integrity/verifyPayload.js";
export async function readRecord(hash) {
  return verifyPayload(decryptFields(await readFile(await dataReference(hash))), hash);
}
