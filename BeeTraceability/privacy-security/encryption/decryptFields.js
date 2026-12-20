import { createDecipheriv } from "node:crypto";
import { key } from "./encryptFields.js";
export function decryptFields(file) {
  const decipher = createDecipheriv("aes-256-gcm", key(), file.subarray(0, 12));
  decipher.setAuthTag(file.subarray(12, 28));
  return Buffer.concat([decipher.update(file.subarray(28)), decipher.final()]).toString("utf8");
}
