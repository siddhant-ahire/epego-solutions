import icons from "./icons.js";
export const $ = (s) => document.querySelector(s);
export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
export const icon = (k) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[k] || icons["building-2"]}</svg>`;
export function logo(brand) {
  return `<a href="/" class="logo"><img src="${esc(brand?.logo || "/logo.webp")}" alt="${esc(brand?.alt || "ZEPEGO Solutions")}"></a>`;
}
export function footer(brand, preview = false) {
  const copy = brand.copyright.replaceAll(
    "{year}",
    String(new Date().getFullYear()),
  );
  return `<footer class="wrap row">${brand.showLogo ? logo(brand) : ""}<div class="footer-copy">${brand.note.trim() ? `<strong>${esc(brand.note)}</strong>` : ""}${esc(copy)}</div>${preview ? `<span>${esc(brand.privacyLabel)}</span>` : `<button id="privacy">${esc(brand.privacyLabel)}</button>`}</footer>`;
}
export async function api(path, data) {
  const file = data instanceof File;
  const response = await fetch(
    "/api/" + path,
    data
      ? {
          method: "POST",
          headers: {
            "X-Zepego": "1",
            "Content-Type": file ? data.type : "application/json",
          },
          body: file ? data : JSON.stringify(data),
        }
      : {},
  );
  const out = await response.json().catch(() => ({}));
  if (!response.ok)
    throw Error(
      out.error ||
        (response.status === 401 ? "Sign in again." : "Please try again."),
    );
  return out;
}

export function nameFields(key, values) {
  const titles = {
    nav: "Menu label",
    title: "Section heading",
    label: "Small heading (optional)",
    form: "Enquiry form heading",
  };
  return `<div class="naming">${Object.entries(titles)
    .filter(([k]) => Object.hasOwn(values, k))
    .map(
      ([k, t]) =>
        `<label>${t}<input data-section="${key}" data-name="${k}" value="${esc(values[k])}" maxlength="${k === "nav" ? 24 : 90}" ${k === "label" ? "" : 'required pattern=".*\\S.*"'}></label>`,
    )
    .join("")}</div>`;
}
