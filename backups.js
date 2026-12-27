import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
import { createGzip, createGunzip } from "node:zlib";
import { pipeline } from "node:stream/promises";
import { randomUUID } from "node:crypto";
import sharp from "sharp";

const MB = 1024 * 1024,
  limit = 512 * MB,
  expiry = 10 * 60 * 1000;
const mediaName = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}\.webp$/;
const tables = {
  leads: [
    "id",
    "created",
    "name",
    "phone",
    "email",
    "service",
    "message",
    "status",
  ],
  events: [
    "created",
    "visitor",
    "kind",
    "device",
    "browser",
    "source",
    "place",
    "ms",
  ],
};
const line = (value) => JSON.stringify(value) + "\n";
function check(condition) {
  if (!condition) throw new Error("Invalid backup");
}
function media(root) {
  return fs
    .readdirSync(path.join(root, "media"), { withFileTypes: true })
    .filter((f) => f.isFile() && mediaName.test(f.name))
    .map((f) => f.name);
}
function verifyImages(site, files) {
  for (const url of [
    site.brand.logo,
    site.image,
    ...site.services.map((v) => v.image),
    ...site.clients.map((v) => v.logo),
    ...site.gallery.flatMap((v) => v.photos),
  ]) {
    if (!url) continue;
    if (url.startsWith("/media/")) check(files.has(url.slice(7)));
    else
      check(
        /^\/[a-z0-9-]+\.(webp|svg)$/.test(url) && fs.existsSync("public" + url),
      );
  }
}

// A read-only SQLite snapshot and immutable media keep a download consistent
// while new enquiries arrive. Only data records go into the backup.
async function* records(dir, site, files) {
  const reader = new DatabaseSync(path.join(dir, "site.sqlite"), {
    readOnly: true,
  });
  try {
    reader.exec("BEGIN");
    reader.prepare("SELECT id FROM content").get();
    const counts = { leads: 0, events: 0, images: 0 };
    yield line(["ZEPEGO", 1, Date.now(), site]);
    for (const [table, columns] of Object.entries(tables)) {
      const stmt = reader.prepare(
        "SELECT " + columns.join(",") + " FROM " + table,
      );
      stmt.setReturnArrays(true);
      for (const row of stmt.iterate()) {
        counts[table]++;
        yield line([table, row]);
      }
    }
    reader.exec("COMMIT");
    for (const name of files) {
      const bytes = await fs.promises.readFile(path.join(dir, "media", name));
      yield line(["image", name, bytes.toString("base64")]);
      counts.images++;
    }
    yield line(["end", counts.leads, counts.events, counts.images]);
  } finally {
    reader.close();
  }
}

function validateRow(table, row) {
  check(Array.isArray(row) && row.length === 8);
  const time = table === "leads" ? row[1] : row[0];
  check(Number.isSafeInteger(time) && time > 0 && time < 8640000000000000);
  if (table === "leads") {
    check(
      Number.isSafeInteger(row[0]) &&
        row[0] > 0 &&
        ["New", "In progress", "Closed"].includes(row[7]),
    );
    check(
      row
        .slice(2, 7)
        .every(
          (v, i) =>
            typeof v === "string" && v.length <= [100, 30, 200, 200, 3000][i],
        ),
    );
    check(/^[+0-9 ()-]+$/.test(row[3]));
  } else {
    check(
      row.slice(1, 7).every((v) => typeof v === "string" && v.length <= 200),
    );
    check(
      row[7] === null ||
        (Number.isInteger(row[7]) && row[7] >= 0 && row[7] < 120000),
    );
  }
}

// Never open an uploaded database or execute SQL from an archive. Build a new
// staging database from validated rows with server-defined column names.
async function inspect(req, root, validate) {
  check(
    req.is("application/octet-stream") &&
      Number(req.get("content-length")) > 0 &&
      Number(req.get("content-length")) <= limit,
  );
  const stage = new DatabaseSync(path.join(root, "preview.db"));
  const counts = { leads: 0, events: 0, images: 0 },
    files = new Set();
  let site,
    created,
    ended = false,
    total = 0,
    tail = "";
  try {
    fs.mkdirSync(path.join(root, "media"));
    const insert = {};
    for (const [name, cols] of Object.entries(tables)) {
      stage.exec("CREATE TABLE " + name + "(" + cols.join(",") + ")");
      insert[name] = stage.prepare(
        "INSERT INTO " + name + " VALUES(?,?,?,?,?,?,?,?)",
      );
    }
    stage.exec("CREATE UNIQUE INDEX unique_leads ON leads(id); BEGIN");
    const stream = createGunzip();
    stream.setEncoding("utf8");
    req.on("aborted", () => stream.destroy(new Error("Upload interrupted")));
    req.pipe(stream);
    try {
      for await (const chunk of stream) {
        total += Buffer.byteLength(chunk);
        check(total <= 1024 * MB);
        const lines = (tail + chunk).split("\n");
        tail = lines.pop();
        check(tail.length <= 20 * MB);
        for (const raw of lines) {
          check(!ended);
          const entry = JSON.parse(raw);
          check(Array.isArray(entry));
          const [type, a, b, c] = entry;
          if (!site) {
            check(
              type === "ZEPEGO" &&
                a === 1 &&
                Number.isSafeInteger(b) &&
                b > 0 &&
                b < 8640000000000000 &&
                c &&
                raw.length < 2 * MB,
            );
            site = c;
            created = b;
          } else if (type === "leads" || type === "events") {
            validateRow(type, a);
            insert[type].run(...a);
            counts[type]++;
          } else if (type === "image") {
            check(
              typeof a === "string" &&
                mediaName.test(a) &&
                !files.has(a) &&
                typeof b === "string" &&
                b.length <= 18 * MB,
            );
            const bytes = Buffer.from(b, "base64");
            check(bytes.toString("base64") === b);
            const pic = sharp(bytes, { limitInputPixels: 4000000 });
            const info = await pic.metadata();
            check(
              info.format === "webp" &&
                info.width <= 1920 &&
                info.height <= 1500,
            );
            await pic.resize(1, 1).raw().toBuffer();
            fs.writeFileSync(path.join(root, "media", a), bytes, {
              flag: "wx",
              mode: 0o600,
            });
            files.add(a);
            counts.images++;
          } else {
            check(
              type === "end" &&
                a === counts.leads &&
                b === counts.events &&
                c === counts.images,
            );
            ended = true;
          }
        }
      }
    } finally {
      req.unpipe(stream);
      stream.destroy();
      req.resume();
    }
    check(ended && !tail && validate(site, root));
    verifyImages(site, files);
    stage.exec("COMMIT");
    return {
      site,
      files,
      summary: {
        ...counts,
        created,
        services: site.services.length,
        clients: site.clients.length,
        projects: site.gallery.length,
      },
    };
  } finally {
    stage.close();
  }
}

function apply(db, dir, preview, includeRecords) {
  const added = [];
  db.prepare("ATTACH DATABASE ? AS incoming").run(
    path.join(preview.root, "preview.db"),
  );
  try {
    db.exec("BEGIN IMMEDIATE");
    for (const name of preview.files) {
      const src = path.join(preview.root, "media", name),
        dest = path.join(dir, "media", name);
      if (fs.existsSync(dest)) {
        check(fs.readFileSync(src).equals(fs.readFileSync(dest)));
      } else {
        fs.copyFileSync(src, dest, fs.constants.COPYFILE_EXCL);
        added.push(dest);
      }
    }
    db.prepare("UPDATE main.content SET json=? WHERE id=1").run(
      JSON.stringify(preview.site),
    );
    if (includeRecords) {
      for (const table of Object.keys(tables)) {
        db.exec(
          "DELETE FROM main." +
            table +
            "; INSERT INTO main." +
            table +
            " SELECT * FROM incoming." +
            table,
        );
      }
    }
    db.exec("COMMIT");
  } catch (err) {
    if (db.isTransaction) db.exec("ROLLBACK");
    for (const dest of added) fs.rmSync(dest, { force: true });
    throw err;
  } finally {
    db.exec("DETACH DATABASE incoming");
  }
}

export function installBackups(app, { db, dir, content, token, validate }) {
  let pending = null,
    busy = false;
  const clear = () => {
    if (!pending) return;
    clearTimeout(pending.timer);
    fs.rmSync(pending.root, { recursive: true, force: true });
    pending = null;
  };
  // Ignore ordinary visit inserts while a preview is open, but reject intervening edits.
  const revision = () =>
    db
      .prepare("SELECT total_changes() - (SELECT count(*) FROM events) AS n")
      .get().n;
  app.get("/api/backup/status", (req, res) => {
    const mount = process.env.RAILWAY_VOLUME_MOUNT_PATH;
    const mounted =
      mount &&
      (path.resolve(dir) === path.resolve(mount) ||
        path.resolve(dir).startsWith(path.resolve(mount) + path.sep));
    res.json({
      images: media(dir).length,
      leads: db.prepare("SELECT count(*) n FROM leads").get().n,
      events: db.prepare("SELECT count(*) n FROM events").get().n,
      volumeWarning: Boolean(process.env.RAILWAY_PROJECT_ID && !mounted),
    });
  });
  app.get("/api/backup", async (req, res) => {
    const site = content(),
      files = media(dir);
    try {
      verifyImages(site, new Set(files));
      res.attachment(
        "ZEPEGO-" +
          new Date().toISOString().slice(0, 19).replaceAll(":", "-") +
          ".zepego",
      );
      res.type("application/octet-stream");
      await pipeline(records(dir, site, files), createGzip({ level: 2 }), res);
    } catch {
      if (!res.headersSent && !res.destroyed)
        res
          .status(500)
          .send("Backup failed. Check that all site images are present.");
    }
  });
  app.post("/api/backup/preview", async (req, res) => {
    if (busy)
      return res
        .status(409)
        .json({ error: "Another backup is being checked." });
    if (+req.get("content-length") > limit)
      return res.status(413).json({ error: "Maximum backup size is 512 MB." });
    clear();
    const root = fs.mkdtempSync(path.join(tmpdir(), "zepego-restore-"));
    busy = true;
    try {
      const parsed = await inspect(req, root, validate);
      pending = {
        ...parsed,
        root,
        owner: token(req),
        id: randomUUID(),
        revision: revision(),
        timer: setTimeout(clear, expiry).unref(),
      };
      res.json({ id: pending.id, ...parsed.summary });
    } catch (err) {
      fs.rmSync(root, { recursive: true, force: true });
      res
        .status(400)
        .json({
          error:
            err.code === "ENOSPC"
              ? "Not enough temporary disk space."
              : "Invalid, incomplete or incompatible backup. No changes made.",
        });
    } finally {
      busy = false;
    }
  });
  app.post("/api/backup/restore", (req, res) => {
    if (
      !pending ||
      pending.owner !== token(req) ||
      pending.id !== req.body?.id ||
      typeof req.body.includeRecords !== "boolean" ||
      req.body.confirm !== true
    )
      return res
        .status(400)
        .json({
          error:
            "Select and check your file again. Previews expire after 10 minutes.",
        });
    if (pending.revision !== revision())
      return res
        .status(409)
        .json({
          error:
            "The website or enquiries changed. Download a fresh copy and check the backup again.",
        });
    try {
      apply(db, dir, pending, req.body.includeRecords);
      res.json({ ok: true });
    } catch {
      res
        .status(409)
        .json({
          error:
            "Restore failed. Check storage and conflicting images. The original site was kept.",
        });
    } finally {
      clear();
    }
  });
}
