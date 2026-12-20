import dotenv from "dotenv";
import express from "express";
import { fileURLToPath, pathToFileURL } from "node:url";
const base = new URL("./", import.meta.url);
const resolve = (path) => fileURLToPath(new URL(path, base));
dotenv.config({ path: resolve(".env") });
const app = express();
app.use(express.static(resolve("web")));
app.use("/abi", express.static(resolve("abi")));
app.get("/sepolia.json", (_, res) =>
  process.env.LOCAL_CHAIN_CONFIG
    ? res.json(JSON.parse(process.env.LOCAL_CHAIN_CONFIG))
    : res.sendFile(resolve("deployment/sepolia.json"))
);
app.get("/ethers.js", (_, res) =>
  res.sendFile(resolve("node_modules/ethers/dist/ethers.umd.min.js"))
);
export { app };
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  app.listen(Number(process.env.PORT || 4101), "127.0.0.1");
