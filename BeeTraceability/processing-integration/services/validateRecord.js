export function validateRecord(r) {
  if (
    !r.hiveId ||
    !r.sourceId ||
    !r.activity ||
    !(r.observedAt > 0 && r.observedAt <= Date.now() / 1000)
  )
    throw Error("Kontrolloni kosheren, burimin, aktivitetin dhe datën");
  if (r.quantity != null && (!Number.isFinite(r.quantity) || r.quantity < 0))
    throw Error("Sasi e pavlefshme");
  if (r.correctionOf && !/^0x[0-9a-f]{64}$/i.test(r.correctionOf))
    throw Error("Identifikues i pasaktë");
}
