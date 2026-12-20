import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const [folder, script] = process.argv.slice(2);
const host = "127.0.0.1";
const preferredPort = Number(process.env.PORT);

function listen(server, port) {
  return new Promise((resolve, reject) => {
    const onError = (error) => {
      server.removeListener("listening", onListening);
      reject(error);
    };
    const onListening = () => {
      server.removeListener("error", onError);
      resolve();
    };
    server.once("error", onError);
    server.once("listening", onListening);
    server.listen(port, host);
  });
}

try {
  const { app } = await import(pathToFileURL(resolve(script)).href);
  const server = createServer(app);
  try {
    await listen(server, preferredPort);
  } catch (error) {
    if (error.code !== "EADDRINUSE") throw error;
    console.log("Porta " + preferredPort + " është e zënë. Po zgjedh një portë të lirë.");
    await listen(server, 0);
  }
  const url = "http://" + host + ":" + server.address().port;
  if (folder === "BeeTraceability") process.env.PUBLIC_URL = url;
  process.on("disconnect", () => server.close(() => process.exit(0)));
  process.send({ url });
} catch (error) {
  process.send({ error: error.message }, () => process.exit(1));
}
