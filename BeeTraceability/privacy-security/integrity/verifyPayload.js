import { payloadHash } from "./payloadHash.js";
export function verifyPayload(content, hash) {
  if (payloadHash(content) !== hash) throw Error("Përmbajtja nuk përputhet me regjistrimin");
  return JSON.parse(content);
}
