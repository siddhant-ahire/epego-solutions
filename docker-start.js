import fs from "node:fs";
import path from "node:path";

const dir = path.resolve(process.env.DATA_DIR || "/data/zepego");
const media = path.join(dir, "media");
const { R_OK, W_OK, X_OK } = fs.constants;

if (process.getuid() === 0) {
  // A new /data can be root-only even when its child belongs to node.
  // Allow traversal by the node group without granting directory listing.
  if (dir.startsWith("/data/")) {
    fs.mkdirSync("/data", { recursive: true, mode: 0o710 });
    const mode = fs.statSync("/data").mode & 0o7777;
    if (!(mode & 0o001)) {
      fs.chownSync("/data", -1, 1000);
      fs.chmodSync("/data", mode | 0o010);
    }
  }
  for (const folder of [dir, media]) {
    fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
    fs.chownSync(folder, 1000, 1000);
    fs.chmodSync(folder, 0o700);
  }
  // Preserve existing SQLite data, including any uncheckpointed WAL.
  for (const suffix of ["", "-wal", "-shm", "-journal"]) {
    const file = path.join(dir, "site.sqlite" + suffix);
    if (fs.existsSync(file)) fs.chownSync(file, 1000, 1000);
  }
  process.setgroups([]);
  process.setgid(1000);
  process.setuid(1000);
} else {
  fs.mkdirSync(media, { recursive: true, mode: 0o700 });
}

for (const folder of [dir, media]) fs.accessSync(folder, R_OK | W_OK | X_OK);
await import("./server.js");
