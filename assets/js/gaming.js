/**
 * ROYAL ARENA - Public Gaming Catalog Renderer
 * Dynamically populates #gamesGrid inside gaming.html from Firestore.
 */

import { isFirebaseConfigured } from "./firebase-config.js";
import { subscribeToGames } from "./games-service.js";

document.addEventListener("DOMContentLoaded", () => {
  const grid = document.getElementById("gamesGrid");
  if (!grid) return;

  if (!isFirebaseConfigured()) {
    renderMessageState(
      grid,
      "fa-solid fa-sliders",
      "Games catalog not connected yet. Add your Firebase config in assets/js/firebase-config.js."
    );
    return;
  }

  renderMessageState(grid, "fa-solid fa-circle-notch fa-spin", "Loading PS5 games library...");

  subscribeToGames(
    (games) => {
      if (!games.length) {
        renderMessageState(
          grid,
          "fa-solid fa-gamepad",
          "No games available yet. Check back soon or contact us for custom titles."
        );
        return;
      }

      grid.innerHTML = "";
      const fragment = document.createDocumentFragment();
      games.forEach((game) => fragment.appendChild(createGameCard(game)));
      grid.appendChild(fragment);
    },
    () => {
      renderMessageState(
        grid,
        "fa-solid fa-triangle-exclamation",
        "Unable to load games right now. Please refresh or book directly via our Reservations page."
      );
    }
  );
});

function isSafeHttpUrl(url) {
  return typeof url === "string" && /^https?:\/\//i.test(url);
}

function createGameCard(game) {
  const article = document.createElement("article");
  article.className = "media-card";

  // Poster container (preserves existing .poster-art design)
  const posterArt = document.createElement("div");
  posterArt.className = "poster-art";

  // Cover Image (if valid URL) + fallback emblem if image fails to load
  const emblem = document.createElement("i");
  emblem.className = "fa-solid fa-gamepad poster-emblem";

  if (isSafeHttpUrl(game.imageUrl)) {
    posterArt.classList.add("has-image");
    const img = document.createElement("img");
    img.className = "poster-cover-img";
    img.src = game.imageUrl;
    img.alt = game.name;
    img.loading = "lazy";

    img.addEventListener("error", () => {
      img.remove();
      posterArt.classList.remove("has-image");
    });

    posterArt.appendChild(img);
  }

  // Top badges (genre + optional badge)
  const posterTop = document.createElement("div");
  posterTop.className = "poster-top";

  const genreTag = document.createElement("span");
  genreTag.className = "poster-tag";
  genreTag.textContent = game.genre;
  posterTop.appendChild(genreTag);

  if (game.badge) {
    const badgeTag = document.createElement("span");
    badgeTag.className = "poster-tag poster-tag-badge";
    badgeTag.textContent = game.badge;
    posterTop.appendChild(badgeTag);
  }

  // Bottom title + subtitle
  const posterBottom = document.createElement("div");
  posterBottom.className = "poster-bottom";

  const titleEl = document.createElement("h3");
  titleEl.className = "poster-title";
  titleEl.textContent = game.name;

  const subEl = document.createElement("p");
  subEl.className = "poster-sub";
  subEl.textContent = "PlayStation 5";

  posterBottom.appendChild(titleEl);
  posterBottom.appendChild(subEl);

  posterArt.appendChild(posterTop);
  posterArt.appendChild(emblem);
  posterArt.appendChild(posterBottom);

  // Footer CTA button (links to booking.html with pre-filled game name)
  const footer = document.createElement("div");
  footer.className = "media-card-footer";

  const selectLink = document.createElement("a");
  selectLink.className = "btn btn-outline btn-sm";
  selectLink.style.width = "100%";
  selectLink.href = `booking.html?service=Gaming%20Session&title=${encodeURIComponent(game.name)}`;
  selectLink.textContent = "Select Game";

  footer.appendChild(selectLink);

  article.appendChild(posterArt);
  article.appendChild(footer);

  return article;
}

function renderMessageState(grid, iconClass, message) {
  grid.innerHTML = "";

  const box = document.createElement("div");
  box.className = "glass-panel games-empty-state";

  const icon = document.createElement("i");
  icon.className = iconClass;

  const text = document.createElement("p");
  text.textContent = message;

  box.appendChild(icon);
  box.appendChild(text);
  grid.appendChild(box);
}