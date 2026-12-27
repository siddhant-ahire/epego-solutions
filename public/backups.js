import { $, api, icon } from "./shared.js";

export async function backups() {
  const section = $("section");
  section.innerHTML = `<div class="backup">
 <h2>Backups</h2>
 <p>Save a copy before you deploy. Keep the downloaded file somewhere private.</p>
 <div id="storage-alert" hidden class="caution">Persistent storage was not detected for the data folder. Check the Railway volume mount before redeploying. Download a backup first.</div>
 <div class="panel"><h3>Download backup</h3>
 <p>Includes your published website settings, logo, services, client list, gallery, uploaded images, enquiries and visitor analytics.</p>
 <div id="backup-counts">Checking current data…</div>
 <a class="btn" href="/api/backup" download>${icon("download")} Download backup</a>
 <small>The .zepego file contains private customer information and is not encrypted. Your admin password, login sessions and application code are excluded.</small></div>
 <div class="panel"><h3>Restore backup</h3>
 <p>Upload a backup from this website. You can review its contents before making any changes.</p>
 <label>Backup file · up to 512 MB<input type="file" id="backup-file" accept=".zepego"></label>
 <button id="check-backup" class="btn" disabled>${icon("upload")} Check backup</button>
 <div id="restore-review" hidden></div>
 <output role="status"></output></div></div>`;
  const container = section.querySelector(".backup"),
    file = $("#backup-file"),
    check = $("#check-backup"),
    review = $("#restore-review"),
    out = $("output");
  const stats = (x) =>
    `<div class="snapshot">${Object.entries({
      images: "Uploads",
      leads: "Enquiries",
      events: "Analytics events",
      services: "Services",
      clients: "Clients",
      projects: "Projects",
    })
      .filter(([k]) => x[k] != null)
      .map(
        ([k, t]) =>
          `<div><b>${Number(x[k]).toLocaleString("en-IN")}</b><small>${t}</small></div>`,
      )
      .join("")}</div>`;
  async function refresh() {
    try {
      const current = await api("backup/status");
      if (!container.isConnected) return;
      $("#backup-counts").innerHTML = stats(current);
      $("#storage-alert").hidden = !current.volumeWarning;
    } catch (err) {
      if (container.isConnected) $("#backup-counts").textContent = err.message;
    }
  }
  refresh();
  file.onchange = () => {
    review.hidden = true;
    check.disabled =
      !file.files.length || file.files[0].size > 512 * 1024 * 1024;
    out.textContent =
      check.disabled && file.files.length ? "Select a file up to 512 MB." : "";
  };
  check.onclick = async () => {
    check.disabled = true;
    file.disabled = true;
    review.hidden = true;
    out.textContent = "Uploading and checking your backup…";
    try {
      const response = await fetch("/api/backup/preview", {
        method: "POST",
        headers: {
          "X-Zepego": "1",
          "Content-Type": "application/octet-stream",
        },
        body: file.files[0],
      });
      const info = await response.json().catch(() => ({}));
      if (!response.ok)
        throw Error(
          info.error ||
            (response.status === 401
              ? "Sign in again."
              : "Upload failed. Check the file and try again."),
        );
      if (!container.isConnected) return;
      out.textContent = "";
      review.hidden = false;
      review.innerHTML = `<h3>Backup from ${new Date(info.created).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST</h3>
 ${stats(info)}
 <label>What should be restored?<select id="scope"><option value="full">Entire website, enquiries and analytics</option><option value="site">Website and uploads only</option></select></label>
 <div class="caution"></div>
 <label class="footer-toggle"><input type="checkbox" id="accept-restore"> I understand the selected data will be replaced.</label>
 <button id="restore" class="btn" disabled>Restore backup</button>
 <small>This preview expires in 10 minutes. Only restore files you trust.</small>`;
      const go = $("#restore"),
        accept = $("#accept-restore"),
        scope = $("#scope");
      scope.onchange = () => {
        go.disabled = true;
        accept.checked = false;
        review.querySelector(".caution").textContent =
          scope.value === "full"
            ? "This replaces published content, enquiries and analytics. Newer records will be lost. Download the current backup first."
            : "This replaces published website content and restores its images. Current enquiries and analytics will stay unchanged.";
      };
      scope.onchange();
      accept.onchange = () => (go.disabled = !accept.checked);
      go.onclick = async () => {
        if (
          !accept.checked ||
          !confirm("Restore this backup and replace the selected data now?")
        )
          return;
        $(".workspace").inert = true;
        out.textContent = "Restoring…";
        try {
          await api("backup/restore", {
            id: info.id,
            confirm: true,
            includeRecords: scope.value === "full",
          });
          review.hidden = true;
          file.value = "";
          check.disabled = true;
          out.textContent =
            "Backup restored. Open the website to see the changes.";
          const site = await api("site");
          $("header .logo img").src = site.brand.logo;
          $("header .logo img").alt = site.brand.alt;
          refresh();
        } catch (error) {
          out.textContent = error.message;
          review.hidden = true;
        } finally {
          $(".workspace").inert = false;
        }
      };
    } catch (error) {
      out.textContent = error.message;
    } finally {
      file.disabled = false;
      check.disabled = false;
    }
  };
}
