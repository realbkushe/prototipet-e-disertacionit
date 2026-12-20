import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { sep } from "node:path";
import { pathToFileURL } from "node:url";
import { getAddress, id, isAddress, isHexString } from "ethers";
import { readRecord } from "../../privacy-security/storage/readRecord.js";
import { configuredReader } from "./networkRead.js";

const roleMethods = {
  producer: "isAuthorizedProducer",
  seller: "isAuthorizedSeller"
};
const digest = (token) => createHash("sha256").update(token).digest("hex");
const statusError = (status, message) => Object.assign(Error(message), { status });
const roles = Object.keys(roleMethods);
const addressOf = (value) => {
  if (!isAddress(value)) throw statusError(400, "Adresa publike është e pavlefshme.");
  return getAddress(value);
};

export function createParticipants({ localConfig, directory, adminToken, read }) {
  const localAccounts = localConfig
    ? Object.fromEntries(localConfig.roles.map(({address,role}) => [
        getAddress(address), { role, token: randomBytes(32).toString("hex") }
      ]))
    : null;
  adminToken = localAccounts ? Object.values(localAccounts).find((entry) => entry.role === "admin").token : adminToken;
  const file = (address, role) => new URL(address.toLowerCase() + "." + role + ".json", directory);
  async function find(address, role) {
    try {
      return JSON.parse(await readFile(file(address, role), "utf8"));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      const fixture = localAccounts?.[address];
      return fixture?.role === role ? { address, role, digest: digest(fixture.token) } : null;
    }
  }
  async function allowed(address, role) {
    const registry = "ApiaryRegistry";
    if (role === "admin") return addressOf(await read(registry, "admin")) === address;
    return Boolean(await read(registry, roleMethods[role], address));
  }
  const equal = (a,b) => timingSafeEqual(Buffer.from(a,"hex"),Buffer.from(b,"hex"));
  return {
    localAccounts,
    async authenticate(req, res, next) {
      res.set("Cache-Control", "no-store");
      const header = req.get("authorization") || "";
      const publicAddress = req.get("x-bee-account") || "";
      if (!/^Bearer [a-f0-9]{64}$/i.test(header) || !isAddress(publicAddress)) {
        return next(statusError(401, "Lidhni portofolin dhe vendosni kodin e aksesit."));
      }
      const address = addressOf(publicAddress);
      const actual = digest(header.slice(7));
      const matches = [];
      if (adminToken && equal(actual, digest(adminToken))) matches.push("admin");
      for (const role of roles) {
        const record = await find(address, role);
        if (record?.digest && equal(actual, record.digest)) matches.push(role);
      }
      if (matches.length !== 1 || !(await allowed(address, matches[0]))) {
        return next(statusError(403, "Kodi dhe adresa nuk kanë akses për këtë rol."));
      }
      req.participant = { address, role: matches[0] };
      next();
    },
    async update(value, role, enabled) {
      const address = addressOf(value);
      if (typeof enabled !== "boolean" || !roles.includes(role)) {
        throw statusError(400, "Zgjidhni rolin dhe statusin e aksesit.");
      }
      if (enabled && !(await allowed(address, role))) {
        throw statusError(400, "Autorizoni adresën për rolin përkatës përpara se të krijoni kodin.");
      }
      const token = enabled ? randomBytes(32).toString("hex") : null;
      const record = { address, role, digest: token ? digest(token) : null };
      await mkdir(directory, { recursive: true, mode: 0o700 });
      const temp = new URL(randomBytes(16).toString("hex") + ".tmp", directory);
      await writeFile(temp, JSON.stringify(record), { flag: "wx", mode: 0o600 });
      await rename(temp, file(address, role));
      return { address, role, token };
    },
    async list() {
      const stored = await readdir(directory).catch((error) => {
        if (error.code === "ENOENT") return [];
        throw error;
      });
      const entries = new Map();
      for (const [address, account] of Object.entries(localAccounts || {})) {
        if (account.role !== "admin") entries.set(address + account.role, { address, role: account.role, hasCode: true });
      }
      for (const name of stored.filter((value) => /^0x[0-9a-f]{40}\.(producer|seller)\.json$/.test(value))) {
        const {address,role,digest} = JSON.parse(await readFile(new URL(name,directory),"utf8"));
        entries.set(address + role, { address, role, hasCode: Boolean(digest) });
      }
      return Promise.all([...entries.values()].map(async (entry) => ({
        ...entry, active: await allowed(entry.address, entry.role)
      })));
    },
    async ownHive(address, value) {
      const hiveId = isHexString(value, 32) ? value : id(String(value || "").trim());
      if (addressOf(await read("ApiaryRegistry", "hiveOwner", hiveId)) !== address)
        throw statusError(403, "Kosherja nuk i përket prodhuesit të lidhur.");
      return hiveId;
    },
    async checkSource(address, hive, source) {
      const hiveId = await this.ownHive(address, id(String(hive || "").trim()));
      if (!(await read("ApiaryRegistry","isAuthorizedSource",hiveId,id(String(source || "").trim()),address)))
        throw statusError(403, "Burimi nuk është autorizuar për këtë adresë.");
    },
    async record(address, recordId) {
      if (!isHexString(recordId,32)) throw statusError(400,"Identifikues i pavlefshëm.");
      const row = await read("HiveDataLedger","getRecord",recordId);
      await this.ownHive(address, row.hiveId);
      try {
        const data = await readRecord(row.payloadHash);
        if (id(data.hiveId) !== row.hiveId || id(data.sourceId) !== row.sourceId ||
            BigInt(data.observedAt) !== row.observedAt) {
          throw statusError(403, "Përmbajtja nuk i përket këtij regjistrimi.");
        }
        return {observedAt:data.observedAt,activity:data.activity,quantity:data.quantity,notes:data.notes,measurements:data.measurements};
      } catch (error) {
        if (error.code === "ENOENT") return {observedAt:Number(row.observedAt),activity:"—",quantity:null};
        throw error;
      }
    }
  };
}

export async function participantsFromEnvironment() {
  const config = process.env.LOCAL_CHAIN_CONFIG ? JSON.parse(process.env.LOCAL_CHAIN_CONFIG) : null;
  const local = process.env.LOCAL_DATA === "1" && config?.mode === "local";
  if (local) {
    config.roles = config.roles.map((entry, index) => ({
      ...entry, role: entry.role || ["admin", "producer", "seller"][index]
    }));
  }
  const directory = process.env.ACCESS_STORAGE
    ? new URL("./access/", new URL(process.env.ACCESS_STORAGE))
    : local && process.env.RECORD_STORAGE
      ? new URL("./access/", pathToFileURL(process.env.RECORD_STORAGE + sep))
      : new URL("../../var/access/", import.meta.url);
  let reader;
  return createParticipants({
    localConfig: local ? config : null,
    directory,
    adminToken: process.env.ADMIN_TOKEN,
    read: async (...args) => {
      reader ??= await configuredReader();
      return reader(...args);
    }
  });
}
