import { id } from "ethers";
export function payloadHash(text) {
  return id(text);
}
