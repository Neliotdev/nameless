// ==========================================
// NAMELESS — Catálogo (tarjetas, listas, estadísticas)
// Se carga en todas las páginas: cada función solo actúa si
// los elementos de su página existen.
// ==========================================

// ==========================================
// CATÁLOGO
// ==========================================

const statusNames = {
  not_started: "No iniciado",
  playing: "En progreso",
  completed: "Completado"
};

function gameCard(game, source) {
  const status = game.status
    ? `<span class="game-status ${game.status}">${statusNames[game.status]}</span>`
    : "";

  const rating = game.rating != null
    ? `<div class="game-meta">★ ${escapeHTML(game.rating)}/10</div>`
    : "";

  return `
    <article class="game-card ${game.platinum ? "wants-platinum" : ""}">
      <div class="game-cover">
        <img
          src="${escapeHTML(game.cover || "")}"
          alt="Portada de ${escapeHTML(game.name)}"
          loading="lazy"
          onerror="this.style.display='none'; this.nextElementSibling.style.display='grid';"
        >
        <div class="cover-placeholder" style="display:none">
          ${escapeHTML(game.name)}
        </div>
        ${game.platinumDone ? '<span class="platinum-mark" title="Platinado">♛</span>' : ""}
      </div>
      <div class="game-info">
        <strong title="${escapeHTML(game.name)}">${escapeHTML(game.name)}</strong>
        <div class="game-meta">${escapeHTML(game.platform || "Sin plataforma")}</div>
        ${status}
        ${rating}
      </div>
      <div class="game-card-actions">
        <button class="small-action" data-edit="${escapeHTML(game.id)}" data-source="${source}">Editar</button>
        <button class="small-action" data-remove="${escapeHTML(game.id)}" data-source="${source}">Quitar</button>
      </div>
    </article>
  `;
}

function renderGrid(elementId, games, source) {
  const element = document.getElementById(elementId);
  if (!element) return;

  const sorted = [...games].sort((a, b) => a.position - b.position);

  if (!sorted.length) {
    element.innerHTML = `
      <div class="empty-panel">
        <span class="large-symbol">＋</span>
        <h3>Esta lista está vacía</h3>
        <p>Agregá tu primer juego para empezar.</p>
      </div>`;
    return;
  }

  element.innerHTML = sorted.map(game => gameCard(game, source)).join("");
}

function updateStats() {
  document.getElementById("statLibrary").textContent = library.length;
  document.getElementById("statCompleted").textContent =
    library.filter(game => game.status === "completed").length;
  document.getElementById("statPlatinum").textContent =
    library.filter(game => game.platinumDone).length;
  document.getElementById("statWishlist").textContent = wishlist.length;
}

function renderActivities() {
  const element = document.getElementById("activityList");

  if (!activities.length) {
    element.innerHTML = `
      <div class="activity-item">
        <div class="activity-symbol completed">✓</div>
        <div>
          <strong>Tu aventura comienza</strong>
          <p>Tu actividad aparecerá acá cuando empieces a utilizar Nameless.</p>
          <small>Ahora mismo</small>
        </div>
      </div>`;
    return;
  }

  element.innerHTML = activities.slice(0, 6).map(activity => `
    <div class="activity-item">
      <div class="activity-symbol ${activity.type === "completed" ? "completed" : ""}">
        ${activity.type === "completed" ? "✓" : "✧"}
      </div>
      <div>
        <strong>${escapeHTML(activity.title)}</strong>
        <p>${escapeHTML(activity.description)}</p>
        <small>${escapeHTML(activity.date)}</small>
      </div>
    </div>
  `).join("");
}

function renderHome() {
  if (!document.getElementById("page-home")) return;

  updateStats();
  renderActivities();
  renderGrid("homeLibrary", library.slice(0, 4), "library");
  renderGrid("homeWishlist", wishlist.slice(0, 4), "wishlist");
}

function renderLibrary() {
  if (!document.getElementById("librarySearch")) return;

  const search = document.getElementById("librarySearch").value.toLowerCase();
  const filter = document.getElementById("libraryFilter").value;
  const sort = document.getElementById("librarySort").value;

  let games = library.filter(game =>
    game.name.toLowerCase().includes(search)
  );

  if (filter !== "all") {
    games = games.filter(game => game.status === filter);
  }

  if (sort === "rating") {
    games.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));
  } else if (sort === "name") {
    games.sort((a, b) => a.name.localeCompare(b.name));
  } else {
    games.sort((a, b) => a.position - b.position);
  }

  renderGrid("libraryGrid", games, "library");
}

function renderWishlist() {
  if (!document.getElementById("wishlistSearch")) return;

  const search = document.getElementById("wishlistSearch").value.toLowerCase();
  const sort = document.getElementById("wishlistSort").value;

  let games = wishlist.filter(game =>
    game.name.toLowerCase().includes(search)
  );

  if (sort === "name") {
    games.sort((a, b) => a.name.localeCompare(b.name));
  } else {
    games.sort((a, b) => a.position - b.position);
  }

  renderGrid("wishlistGrid", games, "wishlist");
}

// Los controles viven dentro de vistas que el router reemplaza; por eso se delegan.
document.addEventListener("input", event => {
  if (event.target.id === "librarySearch") renderLibrary();
  if (event.target.id === "wishlistSearch") renderWishlist();
});
document.addEventListener("change", event => {
  if (["libraryFilter", "librarySort"].includes(event.target.id)) renderLibrary();
  if (event.target.id === "wishlistSort") renderWishlist();
});

window.addEventListener("nameless:pagechange", () => {
  renderAll();
});

// ==========================================
// INICIALIZACIÓN
// ==========================================

function renderAll() {
  renderHome();
  renderLibrary();
  renderWishlist();
}

renderAll();

// Al volver con atrás/adelante el navegador puede mostrar la página tal como estaba
// (caché de ida y vuelta). Releemos los datos para no mostrar listas desactualizadas.
window.addEventListener("pageshow", event => {
  if (!event.persisted) return;
  reloadData();
  renderAll();
});
