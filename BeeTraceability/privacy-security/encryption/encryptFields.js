import { createCipheriv, randomBytes } from "node:crypto";
export function key() {
  if (!/^[a-f0-9]{64}$/i.test(process.env.DATA_KEY || ""))
    throw Error("Duhet konfiguruar DATA_KEY");
  return Buffer.from(process.env.DATA_KEY, "hex");
}
export function encryptFields(data) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(data, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]);
}
