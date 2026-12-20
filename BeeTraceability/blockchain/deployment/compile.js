import solc from "solc";
import fs from "node:fs";
const base = new URL("../", import.meta.url);
const dir = new URL("contracts/", base);
const sources = Object.fromEntries(
  fs
    .readdirSync(dir, { recursive: true })
    .filter((f) => f.endsWith(".sol"))
    .map((f) => [f.replaceAll("\\", "/"), { content: fs.readFileSync(new URL(f, dir), "utf8") }])
);
const settings = {
  optimizer: { enabled: true, runs: 200 },
  evmVersion: "paris",
  outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } }
};
const result = JSON.parse(
  solc.compile(JSON.stringify({ language: "Solidity", sources, settings }))
);
const errors = result.errors?.filter((e) => e.severity === "error");
if (errors?.length) throw Error(errors.map((e) => e.formattedMessage).join("\n"));
fs.mkdirSync(new URL("abi/", base), { recursive: true });
export const artifacts = {};
for (const file of Object.values(result.contracts))
  for (const [name, item] of Object.entries(file)) {
    if (!item.evm.bytecode.object) continue;
    artifacts[name] = { abi: item.abi, bytecode: "0x" + item.evm.bytecode.object };
    fs.writeFileSync(
      new URL("abi/" + name + ".json", base),
      JSON.stringify(item.abi, null, 2) + "\n"
    );
  }
