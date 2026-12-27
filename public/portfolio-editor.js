import { nameFields } from "./shared.js";
import { $, esc as e, icon as i, api } from "./shared.js";
export function editPortfolio(site, mark) {
  site.clients ??= [];
  site.gallery ??= [];
  const sections = {
    clients: ["Our Clients", "client"],
    gallery: ["Work Gallery", "project"],
  };
  $("section").innerHTML =
    `<form id="portfolio"><h2>Clients & Gallery</h2><small>Each section appears on the website once you publish its first entry. Only upload work and logos you have permission to share.</small>
 <button type="button" id="clear-demo" class="remove" ${[...site.clients, ...site.gallery].some((v) => v.demo) ? "" : "hidden"}>Remove all demo entries</button>
 ${Object.entries(sections)
   .map(
     ([key, [title, item]]) =>
       `<div class="panel" data-group="${key}"><div class="row"><h3>${title}</h3><button class="add-item" type="button">${i("plus")} Add ${item}</button></div>${nameFields(key, site.headings[key])}<div class="entries"></div></div>`,
   )
   .join("")}
 <div class="save panel"><output role="status"></output><button class="btn">Publish changes ${i("arrow-up-right")}</button></div></form>`;
  const form = $("#portfolio"),
    status = $("output");
  const changed = () => {
    mark(true);
    status.textContent = "Unpublished changes";
  };
  function render(key, open = -1) {
    const list = site[key],
      project = key === "gallery",
      item = sections[key][1];
    const box = $('[data-group="' + key + '"] .entries');
    box.innerHTML =
      list
        .map((v, n) => {
          const field = (k, title, required = false) =>
            `<label>${title}<input data-field="${k}" maxlength="120" value="${e(v[k])}" ${required ? "required" : ""}></label>`;
          const photos = project ? v.photos : v.logo ? [v.logo] : [];
          return `<details data-pos="${n}" ${open === n ? "open" : ""}><summary>${n + 1}. <span>${e(project ? v.title : v.name) || "New " + item}</span>${v.demo ? " · Demo" : ""}</summary>
 ${v.demo ? '<label class="demo-check"><input type="checkbox" checked data-demo> Show Demo badge until you replace this sample with real details</label>' : ""}
 <div class="fields">${project ? field("title", "Project name", true) + field("category", "Service (optional)") + field("location", "Location (optional)") + `<label>Project description (optional)<textarea rows="3" data-field="caption" maxlength="800">${e(v.caption)}</textarea></label>` : field("name", "Client name", true)}</div>
 <div class="photo-strip">${photos.map((url, j) => `<div><img src="${e(url)}" alt="${project ? "Project photo " + (j + 1) : "Client logo"}">${project ? (j ? `<button type="button" data-cover="${j}">Set as cover</button>` : "<small>Cover</small>") : ""}<button type="button" class="remove" data-drop="${j}">Remove ${project ? "photo" : "logo"}</button></div>`).join("")}</div>
 <label>${project ? "Add photos (1–12 per project)" : "Client logo (optional)"}<input type="file" accept="image/jpeg,image/png,image/webp" ${project ? "multiple" : ""}></label>
 <small>JPEG, PNG or WebP · up to 12 MB per file</small>
 <div class="entry-actions"><button type="button" data-step="-1" ${n ? "" : "disabled"}>↑ Move up</button><button type="button" data-step="1" ${n === list.length - 1 ? "disabled" : ""}>↓ Move down</button><button type="button" class="remove" data-remove>Remove ${item}</button></div></details>`;
        })
        .join("") || `<small>No ${item}s yet. This section is hidden.</small>`;
  }
  $("#clear-demo").onclick = () => {
    if (
      !confirm(
        "Remove all items marked Demo on publish? Your other entries will stay.",
      )
    )
      return;
    for (const key of Object.keys(sections)) {
      const items = site[key];
      items.splice(0, items.length, ...items.filter((v) => !v.demo));
      render(key);
    }
    $("#clear-demo").hidden = true;
    changed();
  };
  for (const group of form.querySelectorAll("[data-group]")) {
    const key = group.dataset.group,
      list = site[key],
      project = key === "gallery";
    render(key);
    group.onclick = (ev) => {
      const b = ev.target.closest("button");
      if (!b) return;
      let n = Number(b.closest("details")?.dataset.pos);
      const v = list[n];
      if (b.matches(".add-item")) {
        if (list.length >= 60) return alert("Up to 60 entries per section.");
        n =
          list.push(
            project
              ? {
                  title: "",
                  category: "",
                  location: "",
                  caption: "",
                  photos: [],
                }
              : { name: "", logo: "" },
          ) - 1;
      } else if (b.hasAttribute("data-remove")) {
        if (!confirm("Remove this entry when you publish?")) return;
        list.splice(n, 1);
        n = -1;
      } else if (b.dataset.step) {
        const next = n + Number(b.dataset.step);
        list.splice(next, 0, list.splice(n, 1)[0]);
        n = next;
      } else if (b.dataset.cover)
        v.photos.unshift(v.photos.splice(+b.dataset.cover, 1)[0]);
      else if (b.dataset.drop) {
        if (project) v.photos.splice(+b.dataset.drop, 1);
        else v.logo = "";
      } else return;
      changed();
      render(key, n);
      const current = group.querySelector("details[open]");
      if (b.matches(".add-item")) current.querySelector("input").focus();
      else current?.querySelector("summary").focus();
    };
    group.oninput = ({ target: t }) => {
      if (t.dataset.section) {
        site.headings[key][t.dataset.name] = t.value;
        changed();
        return;
      }
      if (t.hasAttribute("data-demo")) {
        list[t.closest("details").dataset.pos].demo = t.checked;
        changed();
        return;
      }
      const k = t.dataset.field;
      if (!k) return;
      const d = t.closest("details");
      list[d.dataset.pos][k] = t.value;
      if (k === "title" || k === "name")
        d.querySelector("summary span").textContent = t.value;
      changed();
    };
    group.onchange = async ({ target: t }) => {
      if (!t.files?.length) return;
      const n = +t.closest("details").dataset.pos,
        v = list[n],
        files = [...t.files];
      if (project && files.length + v.photos.length > 12) {
        t.value = "";
        return alert("Choose up to 12 photos per project.");
      }
      if (files.some((f) => f.size > 12582912)) {
        t.value = "";
        return alert("Each file must be 12 MB or smaller.");
      }
      $(".workspace").inert = true;
      try {
        for (const [j, file] of files.entries()) {
          status.textContent = `Optimizing ${j + 1} of ${files.length}…`;
          const { url } = await api(
            project ? "upload?gallery=1" : "upload",
            file,
          );
          if (project) v.photos.push(url);
          else v.logo = url;
          changed();
        }
      } catch (err) {
        status.textContent = "Upload stopped. " + err.message;
      } finally {
        $(".workspace").inert = false;
        render(key, n);
      }
    };
  }
  form.addEventListener(
    "invalid",
    (ev) => {
      const d = ev.target.closest("details");
      if (d) d.open = true;
    },
    true,
  );
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const missing = site.gallery.findIndex((v) => !v.photos.length);
    if (missing >= 0) {
      const d = $('[data-group="gallery"] [data-pos="' + missing + '"]');
      d.open = true;
      d.querySelector("input[type=file]").focus();
      status.textContent = "Add at least one photo per project.";
      return;
    }
    $(".workspace").inert = true;
    try {
      await api("portfolio", {
        clients: site.clients,
        gallery: site.gallery,
        headings: site.headings,
      });
      render("gallery");
      render("clients");
      mark(false);
      status.textContent = "Published successfully";
    } catch (err) {
      status.textContent = err.message;
    } finally {
      $(".workspace").inert = false;
    }
  };
}
