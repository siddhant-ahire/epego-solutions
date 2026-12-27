import { nameFields } from "./shared.js";
import { editPortfolio } from "./portfolio-editor.js";
import { $, esc as e, icon as i, api, logo, footer } from "./shared.js";
let days = 30,
  data,
  tab = 0,
  dirty = false;
const tabs = ["Overview", "Enquiries", "Edit website", "Clients & Gallery"];
const date = (ms) =>
  new Date(ms).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });
function login() {
  $("#app").innerHTML =
    `<form class="login">${logo()}<h3>Admin sign in</h3><label>Password<input type="password" name="password" required autocomplete="current-password"></label><button class="btn">Sign in ${i("arrow-right")}</button><output></output></form>`;
  const loginLogo = $(".login .logo");
  api("site")
    .then((site) => {
      loginLogo.outerHTML = logo(site.brand);
    })
    .catch(() => {});
  $("form").onsubmit = async (ev) => {
    ev.preventDefault();
    try {
      await api("login", { password: $("input").value });
      await load();
    } catch (err) {
      $("output").textContent = err.message;
    }
  };
}
addEventListener("beforeunload", (ev) => {
  if (dirty) {
    ev.preventDefault();
    ev.returnValue = true;
  }
});
function discard() {
  if (dirty && !confirm("Discard unpublished changes?")) return false;
  dirty = false;
  return true;
}
async function load() {
  if ($(".workspace")) $(".workspace").inert = true;
  try {
    data = await api("dashboard?days=" + days);
  } catch {
    return login();
  }
  $("#app").innerHTML =
    `<header><div class="wrap row">${logo(data.site.brand)}<a href="/" target="_blank">View site ${i("arrow-up-right")}</a><button>${i("log-out")}Sign out</button></div></header><div class="workspace"><div class="tabs">${tabs.map((t, n) => `<button class="${tab === n ? "active" : ""}">${i(["chart-no-axes-combined", "inbox", "pencil", "briefcase-business"][n])}${t}</button>`).join("")}</div><section></section></div>`;
  $("header button").onclick = async () => {
    if (discard()) {
      await api("logout", {});
      tab = 0;
      login();
    }
  };
  document.querySelectorAll(".tabs button").forEach(
    (b, n) =>
      (b.onclick = () => {
        if (discard()) {
          tab = n;
          load();
        }
      }),
  );
  [
    overview,
    inbox,
    editor,
    () => editPortfolio(data.site, (value) => (dirty = value)),
  ][tab]();
}
function overview() {
  const { stats: a, start, leads } = data;
  const metrics = [
    ["users", "Unique browsers", a.visitors],
    ["eye", "Page views", a.views],
    ["inbox", "Enquiries", leads.filter((v) => v.created >= start).length],
    [
      "clock",
      "Avg. load time",
      a.speed ? (a.speed / 1000).toFixed(2) + " s" : "—",
    ],
  ];
  const peak = Math.max(1, ...a.daily.map((v) => v.n));
  $("section").innerHTML =
    `<div class="row top"><h2>Site overview</h2><select aria-label="Date range">${[7, 30, 90].map((d) => `<option value="${d}" ${days === d ? "selected" : ""}>Last ${d} days</option>`).join("")}</select></div>
 <div class="metrics">${metrics.map(([icon, t, v]) => `<div class="panel">${i(icon)}<small>${t}</small><strong>${v}</strong></div>`).join("")}</div>
 <div class="panel"><h3>Daily page views</h3><div class="chart">${Array.from(
   { length: days },
   (_, j) => {
     const n = a.daily.find((v) => v.day === j)?.n || 0;
     return `<div title="${date(start + j * 86400000)} · ${n} views" style="height:${(100 * n) / peak}%"></div>`;
   },
 ).join(
   "",
 )}</div><small class="row">${date(start)}<span>Today · IST</span></small></div>
 <div class="reports">${Object.entries({
   source: "Traffic sources",
   device: "Devices",
   place: "Approximate locations",
   browser: "Browsers",
   kind: "Contact clicks & reel plays",
 })
   .map(
     ([k, title]) =>
       `<div class="panel"><h3>${title}</h3>${a[k].map((v) => `<div class="row report" style="--w:${(100 * v.n) / a[k][0].n}%">${e(v.label)}<b>${v.n}</b></div>`).join("") || "<small>No activity yet</small>"}</div>`,
   )
   .join("")}</div>
 <small>Visitors are estimated by browser ID. Location requires trusted hosting headers. Load time measures the browser load event. Contact clicks do not confirm conversations.</small>`;
  $("select").onchange = (ev) => {
    days = Number(ev.target.value);
    load();
  };
}
const statuses = ["New", "In progress", "Closed"];
function inbox() {
  const leads = data.leads;
  $("section").innerHTML =
    `<div class="row top"><h2>Enquiries (${leads.length})</h2><button class="btn">Refresh</button></div><div class="fields"><input placeholder="Search name, service or phone" aria-label="Search"><select aria-label="Filter by status"><option value="">All statuses</option>${statuses.map((v) => `<option>${v}</option>`).join("")}</select></div><div id="results"></div>`;
  function render() {
    const q = $(".fields input").value.toLowerCase(),
      filter = $(".fields select").value;
    $("#results").innerHTML =
      leads
        .filter(
          (v) =>
            (!filter || filter === v.status) &&
            [v.name, v.phone, v.service, v.email]
              .join(" ")
              .toLowerCase()
              .includes(q),
        )
        .map(
          (v) =>
            `<div class="panel lead"><div class="row"><h3>${e(v.name)}</h3><select aria-label="Enquiry status" data-id="${v.id}">${statuses.map((t) => `<option ${v.status === t ? "selected" : ""}>${t}</option>`).join("")}</select></div><small>${e(new Date(v.created).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }))} IST · ${e(v.service)}</small><div><a href="tel:${e(v.phone)}">${e(v.phone)}</a><a href="mailto:${e(v.email)}">${e(v.email)}</a></div><p>${e(v.message)}</p></div>`,
        )
        .join("") || '<div class="panel">No enquiries found.</div>';
  }
  $(".top button").onclick = load;
  $(".fields").oninput = render;
  $("#results").onchange = async (ev) => {
    const id = Number(ev.target.dataset.id),
      status = ev.target.value;
    try {
      await api("status", { id, status });
      leads.find((v) => v.id === id).status = status;
    } catch (err) {
      alert(err.message);
    }
    render();
  };
  render();
}
function editor() {
  const s = data.site;
  const brand = s.brand;
  function brandField(key, label, max, rows = 0) {
    const opts = `data-brand="${key}" maxlength="${max}" ${key === "note" ? "" : "required"}`;
    return `<label>${label}${rows ? `<textarea ${opts} rows="${rows}">${e(brand[key])}</textarea>` : `<input ${opts} value="${e(brand[key])}">`}</label>`;
  }
  function fields(obj, labels) {
    return (
      '<div class="fields">' +
      Object.entries(labels)
        .map(([k, label]) => {
          const opts = `data-key="${k}" maxlength="2500" ${["instagram", "alternate"].includes(k) ? "" : "required"}`;
          return `<label>${label}${["intro", "about", "industries", "description", "items"].includes(k) ? `<textarea rows="3" ${opts}>${e(obj[k])}</textarea>` : `<input ${opts} value="${e(obj[k])}" ${k === "email" ? 'type="email"' : ""}>`}</label>`;
        })
        .join("") +
      "</div>"
    );
  }
  const photo = (v) =>
    `<label>Replace image · JPEG, PNG or WebP up to 12 MB<img class="thumb" src="${e(v.image)}" alt="Current image"><input type="file" accept="image/jpeg,image/png,image/webp"></label>`;
  $("section").innerHTML = `<form id="editor"><h2>Edit website</h2>
 <div class="panel"><h3>Website logo</h3>
 <div class="logo-editor"><div><img id="logo-preview" alt="Logo preview" src="${e(brand.logo)}"><button type="button" id="reset-logo">Restore original logo</button></div>
 <div><label>Upload logo<input id="logo-file" type="file" accept="image/jpeg,image/png,image/webp"></label>
 <small>PNG, WebP or JPEG up to 12 MB. Use a transparent PNG for a clean background.</small>
 ${brandField("alt", "Logo description", 120)}</div></div></div>
 <div class="panel"><h3>Homepage reel</h3><label class="footer-toggle"><input type="checkbox" data-brand="showReel" ${brand.showReel ? "checked" : ""}> Show promo on the homepage</label>${brandField("reelLabel", "Play button label", 24)}<small><a href="/promo.mp4" target="_blank" rel="noopener">Preview the 60-second video ↗</a> · Contact details inside the video are fixed at export.</small></div>
 <div class="panel"><h3>Footer</h3>
 <label class="footer-toggle"><input type="checkbox" data-brand="showLogo" ${brand.showLogo ? "checked" : ""}> Show website logo in footer</label>
 <div class="fields">${brandField("copyright", "Copyright line · {year} updates automatically", 200)}
 ${brandField("privacyLabel", "Privacy link label", 60)}
 ${brandField("note", "Extra line (optional)", 300, 2)}
 ${brandField("privacyText", "Privacy notice", 5000, 5)}</div>
 <small>Footer preview</small><div id="footer-preview"></div></div>
 <div class="panel"><h3>Section names & navigation</h3><small>Menu labels and headings can be different. Clear a small heading to hide it.</small>
 ${Object.entries(s.headings)
   .map(
     ([key, value]) =>
       `<div class="name-row"><strong>${e(key)}</strong>${nameFields(key, value)}</div>`,
   )
   .join(
     "",
   )}</div><div class="panel"><h3>Homepage</h3>${fields(s, { tagline: "Tagline", headline: "Headline", accent: "Highlighted line", intro: "Introduction", about: "About us", industries: "Industries, separated by commas" })}${photo(s)}</div>
 <div class="panel"><h3>Contact details</h3>${fields(s, { phone: "Main phone", alternate: "Second phone (optional)", whatsapp: "WhatsApp with country code", instagram: "Instagram username (optional)", email: "Email", location: "Location" })}</div>
 <div class="panel"><h3>Services</h3><div id="servicesList"></div><button type="button" id="add">${i("plus")} Add service</button></div>
 <div class="panel save"><output role="status"></output><button class="btn">Publish changes ${i("arrow-up-right")}</button></div></form>`;
  const form = $("form");
  function services() {
    $("#servicesList").innerHTML = s.services
      .map(
        (v, n) =>
          `<details data-index="${n}"><summary>${n + 1}. ${e(v.title)}</summary>${fields(v, { title: "Service name", description: "Description", items: "Included services, separated by |" })}${photo(v)}<button class="remove" type="button">Remove service</button></details>`,
      )
      .join("");
  }
  services();
  const changed = () => {
    dirty = true;
    $("output").textContent = "Unpublished changes";
  };
  const previewBrand = () => {
    $("#footer-preview").innerHTML = footer(brand, true);
    $("#footer-preview").inert = true;
    $("#logo-preview").src = brand.logo;
    $("#reset-logo").disabled = brand.logo === "/logo.webp";
  };
  previewBrand();
  $("#reset-logo").onclick = () => {
    brand.logo = "/logo.webp";
    previewBrand();
    changed();
  };
  $("#add").onclick = () => {
    s.services.push({
      title: "New service",
      description: "",
      items: "",
      image: "/p1.webp",
      icon: "building-2",
    });
    services();
    $("details:last-child").open = true;
    changed();
  };
  $("#servicesList").onclick = (ev) => {
    if (!ev.target.matches(".remove")) return;
    if (s.services.length === 1) return alert("Keep at least one service.");
    if (confirm("Remove this service on publish?")) {
      s.services.splice(+ev.target.closest("details").dataset.index, 1);
      services();
      changed();
    }
  };
  const model = (t) =>
    t.closest("details") ? s.services[t.closest("details").dataset.index] : s;
  form.oninput = ({ target: t }) => {
    if (t.dataset.brand) {
      brand[t.dataset.brand] = t.type === "checkbox" ? t.checked : t.value;
      previewBrand();
      changed();
    }
    if (t.dataset.section) {
      s.headings[t.dataset.section][t.dataset.name] = t.value;
      changed();
    }
    if (t.dataset.key) {
      model(t)[t.dataset.key] = t.value;
      changed();
    }
  };
  form.onchange = async ({ target: t }) => {
    if (!t.files?.length) return;
    const file = t.files[0],
      v = model(t);
    if (file.size > 12582912) {
      t.value = "";
      return alert("Choose an image under 12 MB.");
    }
    $("output").textContent = "Optimizing…";
    form.inert = true;
    try {
      if (t.id === "logo-file") {
        brand.logo = (await api("upload?logo=1", file)).url;
        previewBrand();
      } else {
        v.image = (await api("upload" + (v === s ? "?hero=1" : ""), file)).url;
        t.previousElementSibling.src = v.image;
      }
      changed();
    } catch (err) {
      $("output").textContent = err.message;
    } finally {
      form.inert = false;
      t.value = "";
    }
  };
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    form.inert = true;
    try {
      await api("site", s);
      $("header .logo").outerHTML = logo(brand);
      dirty = false;
      services();
      $("output").textContent = "Published successfully";
    } catch (err) {
      $("output").textContent = err.message;
    } finally {
      form.inert = false;
    }
  };
}
load();
