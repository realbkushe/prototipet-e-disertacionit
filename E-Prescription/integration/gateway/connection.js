import grpc from "@grpc/grpc-js";
import { connect, signers } from "@hyperledger/fabric-gateway";
import { readFileSync, readdirSync } from "node:fs";
import { createPrivateKey } from "node:crypto";
const orgs = {
  doctor: ["medical", "MedicalMSP", 7051],
  pharmacist: ["pharmacy", "PharmacyMSP", 8051],
  depot: ["depot", "DepotMSP", 9051],
  admin: ["central", "CentralMSP", 10051],
  auditor: ["central", "CentralMSP", 10051]
};
const root = new URL("../../network/runtime/", import.meta.url);
function first(path) {
  const dir = new URL(path + "/", root);
  const files = readdirSync(dir);
  if (files.length !== 1) throw Error("Kontrolloni identitetin e përdoruesit");
  return readFileSync(new URL(files[0], dir));
}
export function connection(role, user = role) {
  const additional = /^(doctor|pharmacist)-([2-9]|[1-9][0-9]{1,5})$/.exec(user);
  if (
    !Object.hasOwn(orgs, role) ||
    (user !== role && additional?.[1] !== role)
  ) {
    throw Error("Identitet i panjohur");
  }
  const [org, mspId, port] = orgs[role],
    base = org + "/users/" + user + "/msp/";
  const identity = { mspId, credentials: first(base + "signcerts") };
  const signer = signers.newPrivateKeySigner(createPrivateKey(first(base + "keystore")));
  const tls = grpc.credentials.createSsl(readFileSync(new URL(org + "/peer/tls/ca.crt", root)));
  const client = new grpc.Client("127.0.0.1:" + port, tls, {
    "grpc.ssl_target_name_override": "peer." + org + ".rx"
  });
  const gateway = connect({
    client,
    identity,
    signer,
    evaluateOptions: () => ({ deadline: Date.now() + 15000 }),
    endorseOptions: () => ({ deadline: Date.now() + 30000 }),
    submitOptions: () => ({ deadline: Date.now() + 15000 }),
    commitStatusOptions: () => ({ deadline: Date.now() + 60000 })
  });
  return {
    network: gateway.getNetwork("prescriptionchannel"),
    close() {
      gateway.close();
      client.close();
    }
  };
}
