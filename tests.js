import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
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
  site.headline = "Published";
  assert.ok((await request("site", site)).ok);
  assert.equal((await (await request("site")).json()).headline, "Published");
  await request("logout", {});
  assert.equal((await request("dashboard")).status, 401);
});
