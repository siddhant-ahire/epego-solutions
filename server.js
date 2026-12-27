import { installBackups } from "./backups.js";
import express from "express";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, timingSafeEqual, randomUUID } from "node:crypto";
import fs from "node:fs";
import sharp from "sharp";
import seed, {
  headings,
  demoClients,
  demoGallery,
  flooring,
  brandDefaults,
} from "./seed.js";
const app = express(),
  dir = process.env.DATA_DIR || "data",
  prod = process.env.NODE_ENV === "production";
fs.mkdirSync(dir + "/media", { recursive: true, mode: 0o700 });
const file = dir + "/admin-password.txt";
if (prod && !process.env.ADMIN_PASSWORD) throw Error("Set ADMIN_PASSWORD");
if (!process.env.ADMIN_PASSWORD && !fs.existsSync(file))
  fs.writeFileSync(file, randomBytes(18).toString("base64url"), {
    mode: 0o600,
  });
const password =
  process.env.ADMIN_PASSWORD || fs.readFileSync(file, "utf8").trim();
if (password.length < 14) throw Error("Use at least 14 characters");
const db = new DatabaseSync(dir + "/site.sqlite"),
  sql = (q) => db.prepare(q);
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS content(id INTEGER PRIMARY KEY,json TEXT);
CREATE TABLE IF NOT EXISTS leads(id INTEGER PRIMARY KEY,created INTEGER,name TEXT,phone TEXT,email TEXT,service TEXT,message TEXT,status TEXT);
CREATE TABLE IF NOT EXISTS events(created INTEGER,visitor TEXT,kind TEXT,device TEXT,browser TEXT,source TEXT,place TEXT,ms INTEGER);
CREATE INDEX IF NOT EXISTS dates ON events(created)`);
sql("INSERT OR IGNORE INTO content VALUES(1,?)").run(JSON.stringify(seed));
const content = () => {
  const saved = JSON.parse(sql("SELECT json FROM content").get().json);
  const brand = { ...brandDefaults };
  for (const key of Object.keys(brand)) {
    if (saved.brand?.[key] !== undefined) brand[key] = saved.brand[key];
  }
  return { ...saved, brand };
};
function validBrand(brand, root = dir) {
  if (!brand || typeof brand.showLogo !== "boolean") return false;
  const limits = {
    alt: 120,
    copyright: 200,
    note: 300,
    privacyLabel: 60,
    privacyText: 5000,
  };
  if (
    !Object.entries(limits).every(
      ([key, max]) =>
        typeof brand[key] === "string" &&
        brand[key].length <= max &&
        (key === "note" || brand[key].trim()),
    )
  )
    return false;
  return (
    brand.logo === brandDefaults.logo ||
    (typeof brand.logo === "string" &&
      /^\/media\/[a-f0-9-]{36}\.webp$/.test(brand.logo) &&
      fs.existsSync(root + brand.logo))
  );
}
// Initialize older sites once. Explicit removals stay removed after restart.
const initial = content();
if (!initial.headings) {
  initial.headings = headings;
  if (!initial.clients?.length)
    initial.clients = [{ name: "Insomniacs", logo: "" }, ...demoClients];
  if (!initial.gallery?.length) initial.gallery = [flooring, ...demoGallery];
  sql("UPDATE content SET json=?").run(JSON.stringify(initial));
}
function validHeadings(values, keys = Object.keys(headings)) {
  return keys.every((key) =>
    Object.keys(headings[key]).every((field) => {
      const text = values?.[key]?.[field];
      return (
        typeof text === "string" &&
        (field === "label" || text.trim()) &&
        text.length <= (field === "nav" ? 24 : 90)
      );
    }),
  );
}
const demoPhotos = new Set([flooring, ...demoGallery].flatMap((p) => p.photos));
const demoLogos = new Set(demoClients.map((c) => c.logo));
const sessions = new Map(),
  hits = new Map(),
  token = (req) =>
    req.headers.cookie?.match(/(?:^|; *)zsession=([a-f0-9]+)/)?.[1];
setInterval(() => {
  hits.clear();
  for (const [k, v] of sessions) if (v < Date.now()) sessions.delete(k);
  sql("DELETE FROM events WHERE created<?").run(Date.now() - 90 * 86400000);
}, 600000).unref();
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy":
      "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    "Referrer-Policy": "strict-origin-when-cross-origin",
  });
  if (req.path.startsWith("/api")) res.set("Cache-Control", "no-store");
  if (req.method === "POST") {
    if (req.get("x-zepego") !== "1") return res.sendStatus(403);
    const ip =
      process.env.TRUST_CLOUDFLARE === "1"
        ? req.get("cf-connecting-ip") || req.ip
        : req.ip;
    const key = ip + req.path,
      count = (hits.get(key) || 0) + 1;
    hits.set(key, count);
    if (count > ({ "/api/login": 10, "/api/enquiry": 12 }[req.path] || 600))
      return res.status(429).json({ error: "Please try again in 10 minutes." });
  }
  next();
});
app.use(express.json({ limit: "768kb" }));
app.use(
  "/media",
  express.static(dir + "/media", { maxAge: "1y", immutable: true }),
);
app.use(
  express.static("public", {
    extensions: ["html"],
    setHeaders: (res, path) => {
      if (/webp|woff2/.test(path))
        res.set("Cache-Control", "public,max-age=604800");
    },
  }),
);
app.get("/api/site", (req, res) => res.json(content()));
const clean = (s, n = 200) =>
  typeof s === "string" ? s.trim().slice(0, n) : "";
const invalid = (res) =>
  res.status(400).json({ error: "Please check the entered details." });
const phone = (s) =>
  /^\+?[\d ()-]+$/.test(s) && /^\d{7,15}$/.test(s.replace(/\D/g, ""));
app.post("/api/enquiry", (req, res) => {
  const { name, phone: p, email, service, message, website } = req.body;
  if (
    website ||
    !clean(name) ||
    !phone(clean(p, 30)) ||
    !clean(message) ||
    (email && !/^\S+@\S+\.\S+$/.test(clean(email)))
  )
    return invalid(res);
  sql("INSERT INTO leads VALUES(NULL,?,?,?,?,?,?,'New')").run(
    Date.now(),
    clean(name, 100),
    clean(p, 30),
    clean(email),
    clean(service),
    clean(message, 3000),
  );
  res.json({ ok: true });
});
app.post("/api/event", (req, res) => {
  const { visitor, kind, source, ms } = req.body,
    ua = req.get("user-agent") || "";
  if (
    !/^[a-f0-9-]{36}$/.test(visitor) ||
    !["View", "Call", "WhatsApp", "Instagram", "Share", "Email"].includes(
      kind,
    ) ||
    /bot|crawler|spider/i.test(ua)
  )
    return res.sendStatus(204);
  const device = /ipad|tablet/i.test(ua)
    ? "Tablet"
    : /mobile|android/i.test(ua)
      ? "Mobile"
      : "Desktop";
  const browser = /Edg/.test(ua)
    ? "Edge"
    : /Firefox|FxiOS/.test(ua)
      ? "Firefox"
      : /Chrome|CriOS/.test(ua)
        ? "Chrome"
        : /Safari/.test(ua)
          ? "Safari"
          : "Other";
  let ref = "Direct";
  try {
    ref = new URL(source).hostname.slice(0, 100) || ref;
  } catch {}
  const place =
    process.env.TRUST_CLOUDFLARE === "1"
      ? [req.get("cf-ipcity"), req.get("cf-region"), req.get("cf-ipcountry")]
          .filter(Boolean)
          .join(", ")
      : "";
  sql("INSERT INTO events VALUES(?,?,?,?,?,?,?,?)").run(
    Date.now(),
    visitor,
    kind,
    device,
    browser,
    ref,
    clean(place) || "Unknown",
    Number.isInteger(ms) && ms > 0 && ms < 120000 ? ms : null,
  );
  res.sendStatus(204);
});
app.post("/api/login", (req, res) => {
  const input = Buffer.from(clean(req.body.password));
  if (
    input.length !== Buffer.byteLength(password) ||
    !timingSafeEqual(input, Buffer.from(password))
  )
    return res.status(401).json({ error: "Invalid password." });
  const id = randomBytes(32).toString("hex");
  sessions.set(id, Date.now() + 28800000);
  res
    .cookie("zsession", id, {
      httpOnly: true,
      sameSite: "strict",
      secure: prod,
      maxAge: 28800000,
    })
    .json({ ok: true });
});
app.use("/api", (req, res, next) =>
  sessions.get(token(req)) > Date.now() ? next() : res.sendStatus(401),
);
app.post("/api/logout", (req, res) => {
  sessions.delete(token(req));
  res.clearCookie("zsession").json({ ok: true });
});
app.get("/api/dashboard", (req, res) => {
  const days = [7, 30, 90].includes(+req.query.days) ? +req.query.days : 30;
  const start =
    Math.floor((Date.now() + 19800000) / 86400000) * 86400000 -
    19800000 -
    (days - 1) * 86400000;
  const views = " FROM events WHERE created>=? AND kind='View' ";
  const stats = sql(
    "SELECT count(*) views,count(distinct visitor) visitors,round(avg(ms)) speed" +
      views,
  ).get(start);
  for (const k of ["device", "browser", "source", "place", "kind"])
    stats[k] = sql(
      "SELECT " +
        k +
        " label,count(*) n" +
        (k === "kind"
          ? " FROM events WHERE created>=? AND kind IN ('Call','WhatsApp','Instagram','Share','Email') "
          : views) +
        " GROUP BY 1 ORDER BY n DESC LIMIT 20",
    ).all(start);
  stats.daily = sql(
    "SELECT (created-?)/86400000 day,count(*) n" + views + " GROUP BY 1",
  ).all(start, start);
  res.json({
    stats,
    start,
    leads: sql("SELECT * FROM leads ORDER BY id DESC").all(),
    site: content(),
  });
});
app.post("/api/status", (req, res) => {
  const { status, id } = req.body;
  if (!["New", "In progress", "Closed"].includes(status)) return invalid(res);
  sql("UPDATE leads SET status=? WHERE id=?").run(status, id);
  res.json({ ok: true });
});
app.post(
  "/api/upload",
  express.raw({ type: "image/*", limit: "12mb" }),
  async (req, res) => {
    try {
      const pic = sharp(req.body, { limitInputPixels: 40000000 }),
        { format } = await pic.metadata();
      if (!["jpeg", "png", "webp", "avif", "heif"].includes(format))
        return invalid(res);
      const name = randomUUID() + ".webp";
      await pic
        .rotate()
        .resize({
          width: req.query.logo
            ? 720
            : req.query.hero
              ? 1920
              : req.query.gallery
                ? 1600
                : 860,
          height: req.query.logo ? 360 : 1500,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp(req.query.logo ? { lossless: true } : { quality: 82 })
        .toFile(dir + "/media/" + name);
      res.json({ url: "/media/" + name });
    } catch {
      invalid(res);
    }
  },
);
// Keep the portfolio independent of edits from another open website editor.
function validPortfolio({ clients, gallery, headings }, root = dir) {
  const text = (value, max = 120) =>
    typeof value === "string" && value.length <= max;
  const photo = (url) =>
    typeof url === "string" &&
    /^\/media\/[a-f0-9-]{36}\.webp$/.test(url) &&
    fs.existsSync(root + url);
  if (
    (headings !== undefined &&
      !validHeadings(headings, ["clients", "gallery"])) ||
    !Array.isArray(clients) ||
    clients.length > 60 ||
    !Array.isArray(gallery) ||
    gallery.length > 60 ||
    !clients.every(
      (c) =>
        text(c?.name) &&
        c.name.trim() &&
        (c.logo === "" || demoLogos.has(c.logo) || photo(c.logo)),
    ) ||
    !gallery.every(
      (p) =>
        text(p?.title) &&
        p.title.trim() &&
        text(p.category) &&
        text(p.location) &&
        text(p.caption, 800) &&
        Array.isArray(p.photos) &&
        p.photos.length > 0 &&
        p.photos.length <= 12 &&
        p.photos.every((url) => demoPhotos.has(url) || photo(url)),
    )
  )
    return false;
  return true;
}
app.post("/api/portfolio", (req, res) => {
  if (!validPortfolio(req.body || {})) return invalid(res);
  const { clients, gallery } = req.body;
  const updated = {
    ...content(),
    clients: clients.map(({ name, logo, demo }) => ({
      name: name.trim(),
      logo,
      ...(demo === true ? { demo: true } : {}),
    })),
    gallery: gallery.map(
      ({ title, category, location, caption, photos, demo }) => ({
        ...(demo === true ? { demo: true } : {}),
        title: title.trim(),
        category: category.trim(),
        location: location.trim(),
        caption: caption.trim(),
        photos,
      }),
    ),
  };
  if (req.body.headings)
    for (const key of ["gallery", "clients"])
      updated.headings[key] = req.body.headings[key];
  sql("UPDATE content SET json=?").run(JSON.stringify(updated));
  res.json({ ok: true });
});
function validSite(s, root = dir) {
  const valid = (v, model) =>
    Object.keys(model).every(
      (k) =>
        typeof v?.[k] === "string" &&
        v[k].length <= 2500 &&
        (v[k].trim() || ["alternate", "instagram"].includes(k)),
    ) && /^\/(media\/)?[a-z0-9-]+\.webp$/.test(v.image);
  const { services, ...base } = seed;
  if (
    !valid(s, base) ||
    !validHeadings(s.headings) ||
    !validBrand(s.brand, root) ||
    !phone(s.phone) ||
    !phone(s.whatsapp) ||
    (s.alternate && !phone(s.alternate)) ||
    !/^@?[\w.]{0,30}$/.test(s.instagram) ||
    !Array.isArray(s.services) ||
    !s.services.length ||
    s.services.length > 50 ||
    !s.services.every((v) => valid(v, services[0]))
  )
    return false;
  return true;
}
installBackups(app, {
  db,
  dir,
  content,
  token,
  validate: (site, root) => validSite(site, root) && validPortfolio(site, root),
});
app.post("/api/site", (req, res) => {
  const s = req.body;
  if (!s || !validSite(s)) return invalid(res);
  const { clients, gallery } = content();
  sql("UPDATE content SET json=?").run(
    JSON.stringify({ ...s, clients, gallery }),
  );
  res.json({ ok: true });
});
app.use((err, req, res, next) =>
  res.status(err.status || 500).json({
    error:
      err.status === 413 ? "File too large." : "Unable to process the request.",
  }),
);
export const server = app.listen(
  Number(process.env.PORT || 4179),
  process.env.HOST || "127.0.0.1",
  (err) => {
    if (!err) console.log("ZEPEGO ready on port " + server.address().port);
  },
);
server.on("error", (err) => {
  console.error(err.message);
  process.exitCode = 1;
});
