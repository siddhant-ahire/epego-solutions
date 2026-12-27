import { spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { existsSync, readdirSync } from "node:fs";
if (Number(process.versions.node.split(".")[0]) >= 24)
  await import("./server.js");
else {
  const dir = (process.env.NVM_DIR || homedir() + "/.nvm") + "/versions/node";
  const version =
    existsSync(dir) &&
    readdirSync(dir)
      .filter((v) => v.startsWith("v24."))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
      .pop();
  if (!version) throw Error("Install Node.js 24 and run npm start");
  const result = spawnSync(dir + "/" + version + "/bin/node", ["server.js"], {
    stdio: "inherit",
  });
  process.exitCode = result.status ?? 1;
}
