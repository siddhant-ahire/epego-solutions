import { $, esc, icon } from "./shared.js";

export function setupReel(brand, track) {
  if (!brand.showReel) return;
  const button = document.createElement("button");
  button.className = "reel-launch";
  button.type = "button";
  button.setAttribute("aria-haspopup", "dialog");
  button.innerHTML = `<span class="filmstrip" aria-hidden="true">${[0, 1, 2].map((n) => `<img src="/clip${n}.webp" alt="" width="42" height="60">`).join("")}</span>
 <span class="reel-title">${esc(brand.reelLabel)}<small>01:00 &nbsp; / &nbsp; ZEPEGO</small></span>
 <span class="play-disc"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z"/></svg></span>`;
  $("#home").append(button);
  const player = document.createElement("dialog");
  player.className = "reel-player";
  player.setAttribute("aria-label", "ZEPEGO Solutions • 60 second promo");
  player.innerHTML = `<button type="button" aria-label="Close video" autofocus>${icon("x")}</button>
 <video controls playsinline preload="none" aria-label="ZEPEGO services, Insomniacs flooring project and contact information"></video>
 <a href="#contact">Discuss your project ${icon("arrow-right")}</a>`;
  document.body.append(player);
  const video = player.querySelector("video");
  player.querySelector("button").onclick = () => player.close();
  player.querySelector("a").onclick = () => player.close();
  player.onclick = (ev) => {
    if (ev.target === player) player.close();
  };
  player.onclose = () => {
    video.pause();
    video.removeAttribute("src");
    video.load();
  };
  button.onclick = () => {
    player.showModal();
    video.src = "/promo.mp4";
    video.onplaying = () => {
      track("Reel play");
      video.onplaying = null;
    };
    video.play().catch(() => {
      /* Native playback controls remain available. */
    });
  };
}
