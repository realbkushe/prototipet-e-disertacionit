import { read } from "./thor.js";
export async function verifyTraceRoot(product) {
  const batch = await read("BatchRegistry", "getBatch", product.batchId);
  let root = ethers.ZeroHash;
  const rows = [];
  for (const id of batch.recordIds) {
    const r = await read("HiveDataLedger", "getRecord", id);
    if (r.status !== 1n) throw Error("Regjistrim i papranuar");
    root = ethers.solidityPackedKeccak256(
      ["bytes32", "bytes32", "bytes32"],
      [root, r.recordId, r.payloadHash]
    );
    rows.push(
      new Date(Number(r.observedAt) * 1000).toLocaleDateString("sq-AL") +
        " · " +
        r.hiveId +
        (r.correctedBy !== ethers.ZeroHash ? " · Korrigjuar " + r.correctedBy : "")
    );
  }
  if (
    !batch.closed ||
    root !== batch.traceRoot ||
    root !== product.traceRoot ||
    ethers.id(product.publicDataRef) !== product.publicDataHash
  )
    throw Error("Të dhënat nuk përputhen");
  return [
    product.publicDataRef,
    "Seria " + product.batchId,
    "Gjurmë e verifikuar " + root,
    ...rows
  ].join("\n");
}
