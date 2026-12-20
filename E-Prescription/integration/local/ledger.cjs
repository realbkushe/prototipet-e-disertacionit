const { randomUUID } = require("node:crypto");
const contracts = require("../../chaincode/eprescription").contracts;
const instances = new Map(
  contracts.map((C) => {
    const c = new C();
    return [c.getName(), c];
  })
);
const orgs = {
  doctor: "MedicalMSP",
  pharmacist: "PharmacyMSP",
  depot: "DepotMSP",
  admin: "CentralMSP",
  auditor: "CentralMSP"
};
const membership = {
  collectionPrescriptionDetails: ["MedicalMSP", "PharmacyMSP"],
  collectionSupplyRequests: ["PharmacyMSP", "DepotMSP"]
};
let state = new Map(),
  privateState = new Map(),
  queue = Promise.resolve();
function context(role, txId, transient, working, privateWorking) {
  const org = orgs[role];
  const read = (map, key) => map.get(key) || Buffer.alloc(0);
  const check = (collection) => {
    if (!membership[collection]?.includes(org)) throw Error("Koleksion i kufizuar");
  };
  return {
    clientIdentity: {
      getMSPID: () => org,
      getAttributeValue: () => role,
      getID: () => role + "@" + org
    },
    stub: {
      getTxID: () => txId,
      getTxTimestamp: () => ({ seconds: Math.floor(Date.now() / 1000) }),
      getTransient: () => new Map(Object.entries(transient || {})),
      getState: (k) => read(working, k),
      putState: (k, v) => working.set(k, Buffer.from(v)),
      deleteState: (k) => working.delete(k),
      getPrivateData: (c, k) => {
        check(c);
        return read(privateWorking, c + ":" + k);
      },
      putPrivateData: (c, k, v) => {
        check(c);
        privateWorking.set(c + ":" + k, Buffer.from(v));
      },
      setEvent: () => {},
      getStateByRange: (a, b) => {
        const entries = [...working]
          .filter(([k]) => k >= a && k < b)
          .sort(([a], [b]) => a.localeCompare(b));
        return {
          next: async () =>
            entries.length ? { value: { value: entries.shift()[1] } } : { done: true },
          close: async () => {}
        };
      }
    }
  };
}
function invoke({ name, method, role, args, transient, write }) {
  const work = async () => {
    const txId = "LOCAL-" + randomUUID();
    const working = new Map(state),
      privateWorking = new Map(privateState);
    const ctx = context(role, txId, transient, working, privateWorking);
    const value = await instances.get(name)[method](ctx, ...args);
    if (write) {
      state = working;
      privateState = privateWorking;
    }
    return {
      result: typeof value === "string" ? JSON.parse(value) : value,
      mode: "memory",
      ...(write ? { txId, valid: true, block: null } : {})
    };
  };
  const result = queue.then(work);
  queue = result.catch(() => {});
  return result;
}
module.exports = { invoke };
