import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
test("ZEPEGO public and private flows", async (t) => {
  const dir = mkdtempSync(tmpdir() + "/zepego-test-");
  const password = randomUUID();
  Object.assign(process.env, {
    PORT: "0",
    HOST: "127.0.0.1",
    ADMIN_PASSWORD: password,
    DATA_DIR: dir,
    TRUST_CLOUDFLARE: "1",
  });
  const { server } = await import("./server.js");
  if (!server.listening)
    await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  });
  let cookie = "";
  const request = (route, body) =>
    fetch("http://127.0.0.1:" + server.address().port + "/api/" + route, {
      method: body ? "POST" : "GET",
      headers: {
        "content-type": "application/json",
        "x-zepego": "1",
        cookie,
        "cf-ipcity": "Mumbai",
      },
      body: JSON.stringify(body),
    });
  assert.equal((await request("dashboard")).status, 401);
  assert.equal((await request("site", {})).status, 401);
  assert.equal((await request("backup")).status, 401);
  assert.equal((await request("backup/restore", {})).status, 401);
  assert.equal((await request("login", { password: "wrong" })).status, 401);
  assert.equal((await request("enquiry", {})).status, 400);
  assert.ok(
    (
      await request("enquiry", {
        name: "QA",
        phone: "1234567890",
        message: "Test",
      })
    ).ok,
  );
  const visitor = randomUUID();
  for (const kind of ["View", "View", "Call"])
    await request("event", { visitor, kind, ms: 100 });
  assert.equal((await request("portfolio", {})).status, 401);
  const auth = await request("login", { password });
  cookie = auth.headers.get("set-cookie").split(";")[0];
  const { stats, leads, site } = await (await request("dashboard")).json();
  assert.equal(stats.visitors, 1);
  assert.equal(stats.views, 2);
  assert.equal(stats.place[0].label, "Mumbai");
  assert.equal(stats.kind[0].label, "Call");
  assert.equal(leads[0].name, "QA");
  await request("status", { id: leads[0].id, status: "Closed" });
  assert.equal(
    (await (await request("dashboard")).json()).leads[0].status,
    "Closed",
  );
  assert.equal(site.clients[0].name, "Insomniacs");
  assert.equal(site.gallery[0].photos.length, 2);
  assert.equal(site.clients.filter((c) => c.demo).length, 5);
  assert.equal(site.gallery.filter((p) => p.demo).length, 3);
  assert.ok(
    (
      await request("portfolio", {
        clients: site.clients,
        gallery: site.gallery,
      })
    ).ok,
  );
  site.headings.gallery.title = "Recent work";
  site.headings.services.nav = "Solutions";
  site.headings.clients.label = "";
  assert.equal((await request("site", { ...site, headings: {} })).status, 400);
  const clients = [{ name: "Example", logo: "" }];
  const project = {
    title: "Office",
    caption: "",
    category: "",
    location: "",
    photos: [],
  };
  assert.equal(
    (await request("portfolio", { clients, gallery: [project] })).status,
    400,
  );
  const upload = await fetch(
    "http://127.0.0.1:" + server.address().port + "/api/upload?gallery=1",
    {
      method: "POST",
      headers: { "x-zepego": "1", cookie, "content-type": "image/webp" },
      body: readFileSync("public/p1.webp"),
    },
  );
  assert.ok(upload.ok);
  project.photos.push((await upload.json()).url);
  assert.ok((await request("portfolio", { clients, gallery: [project] })).ok);
  assert.equal(site.brand.logo, "/logo.webp");
  assert.equal(
    (
      await request("site", {
        ...site,
        brand: { ...site.brand, logo: "/media/../site.sqlite" },
      })
    ).status,
    400,
  );
  site.brand.logo = project.photos[0];
  site.brand.copyright = "© {year} Test";
  site.brand.privacyText = "Test notice";
  site.brand.showLogo = false;
  site.headline = "Published";
  assert.ok((await request("site", site)).ok);
  assert.equal((await (await request("site")).json()).headline, "Published");
  const after = await (await request("site")).json();
  assert.deepEqual(after.brand, site.brand);
  assert.deepEqual(after.headings, site.headings);
  assert.deepEqual(after.clients, clients);
  assert.deepEqual(after.gallery, [project]);
  const backup = await request("backup");
  assert.equal(backup.status, 200);
  const bytes = Buffer.from(await backup.arrayBuffer());
  const { gunzipSync, gzipSync } = await import("node:zlib");
  const raw = gunzipSync(bytes).toString();
  assert.ok(!raw.includes(password));
  const preview = (body) =>
    fetch("http://127.0.0.1:" + server.address().port + "/api/backup/preview", {
      method: "POST",
      body,
      headers: {
        "content-type": "application/octet-stream",
        "x-zepego": "1",
        cookie,
      },
    });
  const restore = (id, includeRecords = true) =>
    request("backup/restore", { id, includeRecords, confirm: true });
  assert.equal(
    (await preview(bytes.subarray(0, bytes.length - 7))).status,
    400,
  );
  assert.equal(
    (await preview(gzipSync(raw.replace('["image","', '["image","../'))))
      .status,
    400,
  );
  assert.equal(
    (await preview(gzipSync(raw.replace('"Published"', '""')))).status,
    400,
  );
  assert.equal((await (await request("site")).json()).headline, "Published");
  const changed = { ...after, headline: "Changed" };
  assert.ok((await request("site", changed)).ok);
  assert.ok((await request("status", { id: leads[0].id, status: "New" })).ok);
  const original = readFileSync(dir + project.photos[0]);
  rmSync(dir + project.photos[0]);
  const check = await (await preview(bytes)).json();
  assert.equal(check.images, 1);
  assert.equal(check.events, 3);
  assert.equal(check.leads, 1);
  assert.equal((await restore("wrong")).status, 400);
  assert.ok((await restore(check.id, false)).ok);
  assert.deepEqual(readFileSync(dir + project.photos[0]), original);
  assert.equal(
    (await (await request("dashboard")).json()).leads[0].status,
    "New",
  );
  assert.equal((await restore(check.id)).status, 400);
  const stale = await (await preview(bytes)).json();
  await request("enquiry", {
    name: "New lead",
    phone: "1234567890",
    message: "After backup",
  });
  assert.equal((await restore(stale.id)).status, 409);
  const full = await (await preview(bytes)).json();
  assert.ok((await restore(full.id)).ok);
  const restored = await (await request("dashboard")).json();
  assert.deepEqual(restored.site, after);
  assert.equal(restored.leads.length, 1);
  assert.equal(restored.leads[0].status, "Closed");
  assert.deepEqual(restored.stats, stats);
  assert.ok((await request("portfolio", { clients: [], gallery: [] })).ok);
  assert.deepEqual((await (await request("site")).json()).gallery, []);
  await request("logout", {});
  assert.equal((await request("dashboard")).status, 401);
});
