import { ethers } from "../AL-Delivery/node_modules/ethers/lib.esm/index.js";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { artifacts as ad } from "../AL-Delivery/deployment/compile.js";
import { artifacts as bt } from "../BeeTraceability/blockchain/deployment/compile.js";
if (process.platform === "win32" && process.versions.modules === "137")
  process.env.UWS_USE_FALLBACK ??= "1";
const { default: ganache } = await import("ganache");
const root = fileURLToPath(new URL("../", import.meta.url));
const active = process.argv[2] || "both";
const children = [];
const chains = [];
const adPort = process.env.LOCAL_AD_PORT || "4101";
const btPort = process.env.LOCAL_BT_PORT || "4102";
const rePort = process.env.LOCAL_RE_PORT || "4103";
async function chain(chainId) {
  const server = ganache.server({
    chain: { chainId },
    wallet: { totalAccounts: 6 },
    logging: { quiet: true }
  });
  await server.listen(0, "127.0.0.1");
  chains.push(server);
  const { port } = server.address();
  const provider = new ethers.JsonRpcProvider("http://127.0.0.1:" + port);
  provider.pollingInterval = 100;
  const accounts = await provider.listAccounts();
  return { provider, accounts, url: "http://127.0.0.1:" + port, chainId };
}
async function deploy(artifacts, signer, name, ...args) {
  const item = artifacts[name];
  const contract = await new ethers.ContractFactory(item.abi, item.bytecode, signer).deploy(
    ...args
  );
  await contract.waitForDeployment();
  return contract;
}
const run = async (tx) => (await tx).wait();
const manifestFile = join(root, "runtime", "local-ports.json");
const urls = {};
function serve(id, label, folder, script, config, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [join(root, "local", "serve.js"), folder, script], {
      cwd: root + folder,
      stdio: ["ignore", "inherit", "inherit", "ipc"],
      env: { ...process.env, ...env, LOCAL_CHAIN_CONFIG: JSON.stringify(config) }
    });
    children.push(child);
    let ready = false;
    const timer = setTimeout(() => reject(Error(label + " nuk u nis brenda afatit.")), 15000);
    child.once("message", ({ url, error }) => {
      clearTimeout(timer);
      if (error) return reject(Error(label + " · " + error));
      ready = true;
      urls[id] = url;
      console.log(label + " · " + url);
      resolve();
    });
    child.once("error", error => {
      clearTimeout(timer);
      reject(error);
    });
    child.once("exit", () => {
      clearTimeout(timer);
      if (!ready) reject(Error(label + " u mbyll gjatë nisjes."));
      else if (!shuttingDown) {
        console.error(label + " u mbyll papritur.");
        void close().finally(() => { process.exitCode = 1; });
      }
    });
  });
}
async function delivery() {
  const c = await chain(31337);
  const [operator, ...businesses] = c.accounts;
  const d = (name, ...args) => deploy(ad, operator, name, ...args);
  const a = await d("ActorRegistry"),
    p = await d("ProductCatalog");
  const i = await d("InventoryLedger", a.target, p.target),
    h = await d("DeliveryHistory", a.target);
  const w = await d("DeliveryWorkflow", a.target, p.target, i.target, h.target);
  const x = await d("DeliveryInspector", w.target, i.target, h.target);
  const e = await d("DeliveryEvidence", w.target);
  await run(i.setWorkflow(w.target));
  await run(h.setWorkflow(w.target));
  const ids = Array.from((await p.getProducts())[0]);
  await run(i.initializeInventoryBatch(operator.address, ids, [1000000, 1000000, 1000000]));
  const roles = [{ label: "Operatori qendror", address: operator.address }];
  for (let j = 0; j < 3; j++) {
    const account = businesses[j];
    await run(a.registerBusiness(account.address, "TEST" + (j + 1), "Biznesi " + (j + 1)));
    await run(i.initializeInventoryBatch(account.address, ids, [10000, 10000, 10000]));
    roles.push({ label: "Biznesi " + (j + 1), address: account.address });
  }
  await serve(
    "ad", "AL-Delivery", "AL-Delivery",
    "server.js",
    {
      mode: "local",
      rpc: c.url,
      chainId: c.chainId,
      roles,
      actorRegistryAddress: a.target,
      productCatalogAddress: p.target,
      inventoryLedgerAddress: i.target,
      deliveryHistoryAddress: h.target,
      deliveryWorkflowAddress: w.target,
      deliveryInspectorAddress: x.target,
      deliveryEvidenceAddress: e.target
    },
    { PORT: adPort }
  );
}
async function traceability() {
  const c = await chain(31338);
  const [admin, producer, seller] = c.accounts;
  const d = (name, ...args) => deploy(bt, admin, name, ...args);
  const a = await d("ApiaryRegistry"),
    l = await d("HiveDataLedger", a.target),
    b = await d("BatchRegistry", a.target, l.target);
  const p = await d("ProductTraceability", a.target, b.target),
    x = await d("TraceabilityInspector", p.target, b.target, l.target);
  const e = await d("QualityAttestation", p.target);
  await run(a.authorizeProducer(producer.address, true));
  await run(a.authorizeSeller(seller.address, true));
  const reg = a.connect(producer);
  await run(reg.registerApiary(ethers.id("B-001")));
  for (const name of ["K-001", "K-002", "K-003"]) {
    await run(reg.registerHive(ethers.id("B-001"), ethers.id(name)));
    await run(reg.registerSource(ethers.id(name), ethers.id("MANUAL"), producer.address));
    await run(reg.registerSource(ethers.id(name), ethers.id("MSPB"), producer.address));
  }
  const roles = [
    { label: "Administratori", address: admin.address },
    { label: "Prodhuesi", address: producer.address },
    { label: "Shitësi", address: seller.address }
  ];
  await serve(
    "bt", "BeeTraceability", "BeeTraceability",
    "processing-integration/server.js",
    {
      mode: "local",
      rpc: c.url,
      chainId: c.chainId,
      roles,
      ApiaryRegistry: a.target,
      HiveDataLedger: l.target,
      BatchRegistry: b.target,
      ProductTraceability: p.target,
      TraceabilityInspector: x.target,
      QualityAttestation: e.target
    },
    {
      PORT: btPort,
      PUBLIC_URL: "http://127.0.0.1:" + btPort,
      DATA_KEY: randomBytes(32).toString("hex"),
      PRODUCER_TOKEN: randomBytes(32).toString("hex"),
      LOCAL_DATA: "1",
      RECORD_STORAGE: mkdtempSync(join(tmpdir(), "beetrace-"))
    }
  );
}
let shuttingDown = false;
async function close() {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) child.kill();
  try {
    const manifest = JSON.parse(readFileSync(manifestFile, "utf8"));
    if (manifest.pid === process.pid) rmSync(manifestFile);
  } catch (error) {
    if (error.code !== "ENOENT") console.error(error.message);
  }
  for (const server of chains) await server.close();
}
process.on("SIGINT", async () => {
  await close();
  process.exit(0);
});
process.on("SIGTERM", async () => {
  await close();
  process.exit(0);
});
try {
  if (active === "ad" || active === "both") await delivery();
  if (active === "bt" || active === "both") await traceability();
  if (active === "both") {
    const roles = ["doctor", "pharmacist", "depot", "admin", "auditor"];
    const tokens = Object.fromEntries(
      roles.map((role) => [role, randomBytes(24).toString("hex")])
    );
    const env = {
      ...process.env,
      PORT: rePort,
      LOCAL_PRESCRIPTION: "1",
      LOCAL_ROLE_TOKENS: JSON.stringify(tokens)
    };
    for (const role of roles) env[role.toUpperCase() + "_TOKEN"] = tokens[role];
    await serve("re", "Receta elektronike (regjistër në memorie)", "E-Prescription", "integration/server.js", {}, env);
  }
  mkdirSync(join(root, "runtime"), { recursive: true });
  writeFileSync(manifestFile, JSON.stringify({ pid: process.pid, urls }));
  if (active === "both") console.log("Kontrolli automatik: npm run verify:local");
} catch (error) {
  await close();
  console.error(error.message);
  process.exitCode = 1;
}
