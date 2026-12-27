import { portfolioSections, setupGallery } from "./portfolio.js";
import { $, esc as e, icon as i, api, logo } from "./shared.js";
const s = await api("site").catch(() => {
  $("#app").innerHTML = '<a href="/">Unable to load. Retry</a>';
});
const wa =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 17a10 10 0 1 1 3 3L2 22Z"/><path fill="currentColor" stroke="none" d="M8 6q-4 2 1 8t8 3q2-2-2-3.5l-1.5 1.4q-3-1.3-4.3-4.2L10.5 9 9 6Z"/></svg>';
let visitor =
  crypto.randomUUID?.() ||
  Array.from(crypto.getRandomValues(new Uint8Array(18)), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
try {
  visitor = localStorage.zid || visitor;
  localStorage.zid = visitor;
} catch {}
function track(kind) {
  if (navigator.doNotTrack === "1") return;
  fetch("/api/event", {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json", "X-Zepego": "1" },
    body: JSON.stringify({
      kind,
      visitor,
      source: document.referrer.split("/").slice(0, 3).join("/"),
      ms: Math.round(
        performance.getEntriesByType("navigation")[0]?.loadEventEnd,
      ),
    }),
  }).catch(() => {});
}
if (document.readyState === "complete") track("View");
else addEventListener("load", () => setTimeout(() => track("View"), 0));
const h = s.headings;
const navigation = Object.fromEntries(
  ["home", "services", "industries", "gallery", "clients", "about", "contact"]
    .filter((k) => !["gallery", "clients"].includes(k) || s[k]?.length)
    .map((k) => [k, h[k].nav]),
);
const links = Object.values(navigation),
  ids = Object.keys(navigation);
const whatsapp = `href="https://wa.me/${s.whatsapp.replace(/\D/g, "")}?text=Hi%20ZEPEGO%2C%20I%27d%20like%20to%20discuss%20a%20requirement." target="_blank" rel="noopener" data-track="WhatsApp"`;
const hero = [s, ...s.services.slice(0, 2)];
const call = (p) =>
  `<a href="tel:${p.replace(/[^+\d]/g, "")}" data-track="Call">${i("phone")}${e(p)}</a>`;
const label = (t) => (t.trim() ? `<div class="label">${e(t)}</div>` : "");
$("#app").innerHTML = `
<header><div class="wrap row">${logo}<nav>${links.map((l, n) => `<a href="#${ids[n]}">${e(l)}</a>`).join("")}</nav><a href="#contact" class="btn">Get a Quote ${i("arrow-up-right")}</a><button class="mobile" aria-label="Menu">${i("menu")}</button></div></header>
<section id="home"><div id="scene"></div><div class="wrap controls row"><div id="steps"></div><div class="row"><button aria-label="Previous slide">${i("arrow-left")}</button><button aria-label="Next slide">${i("arrow-right")}</button></div></div></section>
<section class="block wrap" id="services">${label(h.services.label)}<div class="row sectiontitle"><h2>${e(h.services.title)}</h2><button id="all">View all services ${i("arrow-right")}</button></div>
<div class="cards">${s.services.map((v, n) => `<button class="card" data-n="${n}" ${n >= 4 ? "hidden" : ""}><img loading="lazy" src="${e(v.image)}" alt=""><span>${i(v.icon)}${e(v.title)}${i("arrow-up-right")}</span></button>`).join("")}</div></section>
<section id="industries" class="block"><div class="wrap">${label(h.industries.label)}<h2>${e(h.industries.title)}</h2><div class="grid">${s.industries
  .split(",")
  .map(
    (v, n) =>
      `<div>${i(["building-2", "store", "dumbbell", "utensils", "warehouse", "briefcase-business", "house", "calendar-days"][n])}${e(v)}</div>`,
  )
  .join("")}</div></div></section>
${portfolioSections(s, label)}
<section id="about" class="block wrap split"><img src="/p15.webp" alt="Business meeting" loading="lazy"><div>${label(h.about.label)}<h2>${e(h.about.title)}</h2><p>${e(s.about)}</p><a href="#contact" class="btn">Discuss your project ${i("arrow-right")}</a></div></section>
<section id="contact" class="block"><div class="wrap split"><div>${label(h.contact.label)}<h2>${e(h.contact.title)}</h2><div class="direct">${call(s.phone)}${s.alternate ? call(s.alternate) : ""}<a ${whatsapp}>${wa} WhatsApp</a>${s.instagram ? `<a href="https://www.instagram.com/${e(s.instagram.replace("@", ""))}/" data-track="Instagram" target="_blank" rel="noopener">${i("arrow-up-right")} Instagram</a>` : ""}<a data-track="Email" href="mailto:${e(s.email)}">${i("mail")}${e(s.email)}</a><span>${i("map-pin")}${e(s.location)}</span><button id="share" data-track="Share">${i("share-2")} Share contact</button></div></div>
<form><h3>${e(h.contact.form)}</h3><label>Full name<input required maxlength="100" name="name" autocomplete="name"></label><label>Phone number<input required name="phone" type="tel" maxlength="30" autocomplete="tel"></label><label>Email (optional)<input type="email" name="email" autocomplete="email"></label><label>Service<select name="service"><option>General enquiry</option>${s.services.map((v) => `<option>${e(v.title)}</option>`).join("")}</select></label><input hidden name="website" tabindex="-1"><label>How can we help?<textarea name="message" required maxlength="3000" rows="3"></textarea></label><small>ZEPEGO will use these details to respond to your enquiry.</small><button class="btn">Submit enquiry ${i("arrow-right")}</button><output role="status"></output></form></div></section>
<footer class="wrap row">© ${new Date().getFullYear()} ZEPEGO Solutions<button id="privacy">Privacy</button></footer>
<dialog><button aria-label="Close">${i("x")}</button><article></article></dialog>`;
let index = 0;
function slide(n) {
  index = (n + hero.length) % hero.length;
  const v = hero[index];
  $("#scene").innerHTML =
    `<img class="bg" fetchpriority="high" ${v.image === "/lobby.webp" ? 'srcset="/small.webp 960w, /lobby.webp 1920w" sizes="(max-width:700px) 960px, 100vw"' : ""} src="${e(v.image)}" alt=""><div class="wrap copy">${label(index ? "ZEPEGO Solutions" : s.tagline)}<h1>${e(index ? v.title : s.headline)}${index ? "" : `<br><em>${e(s.accent)}</em>`}</h1><p>${e(index ? v.description : s.intro)}</p><div class="actions"><a href="#services" class="btn">Explore Services ${i("arrow-right")}</a><a ${whatsapp} class="btn outline">${wa} WhatsApp Us</a></div></div>`;
  $("#steps").innerHTML =
    "0" +
    (index + 1) +
    hero
      .map(
        (_, j) =>
          `<button aria-label="Slide ${j + 1}" class="${index === j ? "on" : ""}"></button>`,
      )
      .join("") +
    "<span>0" +
    hero.length +
    "</span>";
  $("#steps")
    .querySelectorAll("button")
    .forEach((b, j) => (b.onclick = () => slide(j)));
}
slide(0);
$(".controls .row button").onclick = () => slide(index - 1);
$(".controls .row button:last-child").onclick = () => slide(index + 1);
$(".mobile").onclick = () => $("nav").classList.toggle("open");
$("nav").onclick = () => $("nav").classList.remove("open");
function highlight() {
  const current =
    ids.filter((id) => $("#" + id).getBoundingClientRect().top <= 150).pop() ||
    "home";
  document
    .querySelectorAll("nav a")
    .forEach((a) => a.classList.toggle("active", a.hash === "#" + current));
}
addEventListener("scroll", highlight);
highlight();
if (location.hash && ids.includes(location.hash.slice(1)))
  $(location.hash).scrollIntoView();
$("#all").hidden = s.services.length <= 4;
$("#all").onclick = () => {
  const expand = $(".card:nth-child(5)").hidden;
  document
    .querySelectorAll(".card")
    .forEach((c, n) => (c.hidden = !expand && n >= 4));
  $("#all").innerHTML =
    (expand ? "Show fewer" : "View all services") + i("arrow-right");
};
const modal = $("dialog");
$("dialog button").onclick = () => modal.close();
$(".cards").onclick = (ev) => {
  const b = ev.target.closest("button");
  if (!b) return;
  const v = s.services[b.dataset.n];
  $("article").innerHTML =
    `<img src="${e(v.image)}" alt=""><h3>${e(v.title)}</h3><p>${e(v.description)}</p>${v.items
      .split("|")
      .map((item) => `<div>${i("circle-check")} ${e(item)}</div>`)
      .join(
        "",
      )}<a class="btn" href="#contact">Request a quote ${i("arrow-right")}</a>`;
  $("article a").onclick = () => {
    modal.close();
    $("select").value = v.title;
  };
  modal.showModal();
};
$("#privacy").onclick = () => {
  $("article").innerHTML =
    "<h3>Privacy</h3><p>We store enquiry details for follow-up. For 90 days we count visits and contact clicks with a random browser ID, browser and device type, referring site, approximate location when available and page load time. Enable Do Not Track to opt out. Contact us for removal of an enquiry.</p>";
  modal.showModal();
};
document.addEventListener("click", (ev) => {
  const a = ev.target.closest("[data-track]");
  if (a) track(a.dataset.track);
});
$("#share").onclick = async () => {
  const text = [
    "ZEPEGO Solutions",
    s.phone,
    s.alternate,
    s.email,
    "https://wa.me/" + s.whatsapp.replace(/\D/g, ""),
    location.origin,
  ].join("\n");
  try {
    if (navigator.share) await navigator.share({ text });
    else {
      await navigator.clipboard.writeText(text);
      $("#share").textContent = "Contact copied";
    }
  } catch (err) {
    if (err.name !== "AbortError") prompt("Copy contact", text);
  }
};
$("form").onsubmit = async (ev) => {
  ev.preventDefault();
  const f = ev.target,
    b = $("form button");
  b.disabled = true;
  try {
    await api("enquiry", Object.fromEntries(new FormData(f)));
    f.reset();
    $("output").textContent = "Thank you! Your enquiry has been received.";
  } catch (err) {
    $("output").textContent = err.message;
  } finally {
    b.disabled = false;
  }
};

setupGallery(s);
