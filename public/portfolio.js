import { $, esc as e, icon as i } from "./shared.js";

export function portfolioSections(s, label) {
  const work = s.gallery?.length
    ? `<section class="wrap block" id="gallery">${label(s.headings.gallery.label)}<h2>${e(s.headings.gallery.title)}</h2>
 <div class="projects">${s.gallery
   .map(
     (
       p,
       n,
     ) => `<button type="button" class="project" data-project="${n}" ${n > 5 ? "hidden" : ""}>
 <span class="frame">${p.demo ? '<span class="sample-tag">Demo</span>' : ""}<img loading="lazy" src="${e(p.photos[0])}" alt="">${p.photos.length > 1 ? `<small>${p.photos.length} photos</small>` : ""}</span>
 <span class="project-info"><span><strong>${e(p.title)}</strong><small>${e([p.category, p.location].filter(Boolean).join(" · "))}</small></span>${i("arrow-up-right")}</span></button>`,
   )
   .join("")}</div>
 ${s.gallery.length > 6 ? '<button class="more-work" aria-expanded="false">View all projects</button>' : ""}</section>`
    : "";
  const clients = s.clients?.length
    ? `<section id="clients" class="block"><div class="wrap">${label(s.headings.clients.label)}<h2>${e(s.headings.clients.title)}</h2>
 <ul class="client-grid">${s.clients.map((c) => `<li>${c.demo ? '<span class="sample-tag">Demo</span>' : ""}${c.logo ? `<img loading="lazy" src="${e(c.logo)}" alt="">` : ""}<strong>${e(c.name)}</strong></li>`).join("")}</ul></div></section>`
    : "";
  return work + clients;
}
export function setupGallery(s) {
  if (!s.gallery?.length) return;
  const more = $(".more-work");
  if (more)
    more.onclick = () => {
      const expand = more.getAttribute("aria-expanded") === "false";
      more.setAttribute("aria-expanded", String(expand));
      more.textContent = expand ? "Show fewer" : "View all projects";
      document
        .querySelectorAll(".project")
        .forEach((b, n) => (b.hidden = n >= 6 && !expand));
      if (!expand) $("#gallery").scrollIntoView();
    };
  const d = document.createElement("dialog");
  d.className = "viewer";
  d.setAttribute("aria-labelledby", "work-title");
  document.body.append(d);
  $(".projects").onclick = (event) => {
    const b = event.target.closest("[data-project]");
    if (!b) return;
    const p = s.gallery[b.dataset.project],
      count = p.photos.length;
    let index = 0;
    d.innerHTML = `<button type="button" aria-label="Close gallery">${i("x")}</button>
 <img class="full-photo" alt=""><div class="row viewer-caption"><div><small>${e([p.category, p.location].filter(Boolean).join(" · "))}</small><h3 id="work-title">${p.demo ? "Demo · " : ""}${e(p.title)}</h3></div>
 <div class="row" ${count === 1 ? "hidden" : ""}><button aria-label="Previous photo">${i("arrow-left")}</button><span aria-live="polite"></span><button aria-label="Next photo">${i("arrow-right")}</button></div></div><p>${e(p.caption)}</p>`;
    const move = (step) => {
      index = (index + step + count) % count;
      const img = d.querySelector("img");
      img.src = p.photos[index];
      img.alt = p.title + " — photo " + (index + 1);
      d.querySelector("[aria-live]").textContent = index + 1 + " / " + count;
    };
    const [close, prev, next] = d.querySelectorAll("button");
    close.onclick = () => d.close();
    prev.onclick = () => move(-1);
    next.onclick = () => move(1);
    d.onkeydown = (ev) => {
      if (ev.key === "ArrowLeft") move(-1);
      if (ev.key === "ArrowRight") move(1);
    };
    let x;
    d.ontouchstart = (ev) => (x = ev.touches[0].clientX);
    d.ontouchend = (ev) => {
      const delta = x - ev.changedTouches[0].clientX;
      if (Math.abs(delta) > 65) move(Math.sign(delta));
    };
    move(0);
    d.showModal();
  };
}
