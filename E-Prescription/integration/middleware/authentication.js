import { timingSafeEqual } from "node:crypto";
const roles = ["doctor", "pharmacist", "depot", "admin", "auditor"];

function configuredIdentities() {
  const identities = roles.map((role) => ({
    role,
    user: role,
    token: process.env[role.toUpperCase() + "_TOKEN"]
  }));
  if (process.env.LOCAL_PRESCRIPTION !== "1") {
    for (const [name, token] of Object.entries(process.env)) {
      const match = /^(DOCTOR|PHARMACIST)_([2-9]|[1-9][0-9]{1,5})_TOKEN$/.exec(name);
      if (match) {
        const role = match[1].toLowerCase();
        identities.push({ role, user: role + "-" + match[2], token });
      }
    }
  }
  return identities;
}

export function authentication(req, res, next) {
  res.set("Cache-Control", "no-store");
  const actual = Buffer.from(req.get("authorization") || "");
  const matched = configuredIdentities().filter(({ token }) => {
    if (!token || token.length < 24) return false;
    const expected = Buffer.from("Bearer " + token);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  });
  if (matched.length !== 1) return res.status(401).json({ error: "Identitet i paautorizuar" });
  req.role = matched[0].role;
  req.user = matched[0].user;
  next();
}
