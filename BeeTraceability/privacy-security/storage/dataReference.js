import { mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve, sep } from "node:path";
export async function dataReference(hash) {
  if (!/^0x[0-9a-f]{64}$/.test(hash)) throw Error("Referencë e pavlefshme");
  const dir = process.env.RECORD_STORAGE
    ? pathToFileURL(resolve(process.env.RECORD_STORAGE) + sep)
    : new URL("../../var/records/", import.meta.url);
  await mkdir(dir, { recursive: true, mode: 0o700 });
  return new URL(hash + ".bin", dir);
}
