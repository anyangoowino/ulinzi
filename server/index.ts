import app from "./app";
import { db } from "./db";

const port = Number(process.env.API_PORT ?? 4000);
const host = process.env.API_HOST ?? "127.0.0.1";

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("API_PORT must be a valid TCP port.");
}

const server = app.listen(port, host, () => {
  console.log(`ULINZI API listening at http://${host}:${port}`);
});

function shutdown(): void {
  server.close((error) => {
    if (error) {
      console.error("API shutdown failed:", error);
      process.exitCode = 1;
    }
    db.close();
  });
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
