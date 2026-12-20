const { createHash } = require("node:crypto");
module.exports = (raw) => createHash("sha256").update(raw).digest("hex");
