export function mapHiveIdentifiers(label, map) {
  if (!label) throw Error("Mungon identifikuesi i kosheres");
  return String(Object.hasOwn(map, label) ? map[label] : label).trim();
}
