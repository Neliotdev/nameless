// ==========================================
// NAMELESS — Buscador y asistente para añadir / editar juegos
// El botón "Añadir juego" existe en todas las páginas.
// ==========================================

// ==========================================
// BUSCADOR DE JUEGOS
// ==========================================

let searchQuery = "";
let searchResults = [];
let searchTimer = null;
let searchRequest = 0;
let searchLoading = false;

async function searchGames(query) {
  const requestNumber = ++searchRequest;
  const cleanQuery = query.trim();

  if (cleanQuery.length < 2) {
    searchResults = [];
    searchLoading = false;
    renderSearchResults();
    return;
  }

  searchLoading = true;
  renderSearchResults();

  try {
    if (
      SUPABASE_URL.includes("PEGAR_PROJECT_URL") ||
      SUPABASE_PUBLISHABLE_KEY.includes("PEGAR_SB_PUBLISHABLE")
    ) {
      throw new Error("Falta configurar la URL o la publishable key de Supabase.");
    }

    const response = await fetch(
      `${SUPABASE_URL.replace(/\/$/, "")}/functions/v1/search-games`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": SUPABASE_PUBLISHABLE_KEY
        },
        body: JSON.stringify({ search: cleanQuery })
      }
    );

    const data = await response.json();

    if (!response.ok || data.error) {
      throw new Error(data.error || `Error HTTP ${response.status}`);
    }

    if (requestNumber !== searchRequest) return;

    searchResults = (data.results || []).map(game => ({
      id: String(game.id),
      rawgId: game.id,
      name: game.name,
      cover: game.cover || "",
      released: game.released || "",
      platforms: Array.isArray(game.platforms) ? game.platforms : [],
      provider: "RAWG"
    }));

    searchLoading = false;
    renderSearchResults();
  } catch (error) {
    if (requestNumber !== searchRequest) return;

    searchResults = [];
    searchLoading = false;

    const element = document.getElementById("searchResults");
    if (element) {
      element.innerHTML = `
        <div class="search-message">
          <strong>No pudimos consultar el catálogo.</strong>
          <p>${escapeHTML(error.message || "Revisá la conexión con Supabase y probá nuevamente.")}</p>
        </div>`;
    }
  }
}

function renderSearchResults() {
  const element = document.getElementById("searchResults");
  if (!element) return;

  if (searchQuery.trim().length < 2) {
    element.innerHTML = `
      <p class="search-message">
        Escribí al menos dos letras para buscar un juego.
      </p>`;
    return;
  }

  if (searchLoading) {
    element.innerHTML = `<p class="search-message">Buscando en RAWG...</p>`;
    return;
  }

  if (!searchResults.length) {
    element.innerHTML = `
      <p class="search-message">
        No encontramos resultados. Probá con otro nombre.
      </p>`;
    return;
  }

  element.innerHTML = searchResults.map(game => {
    const selected = String(wizardData.game?.id) === String(game.id);

    return `
      <button type="button"
        class="search-result ${selected ? "selected" : ""}"
        data-game-id="${escapeHTML(game.id)}">
        <img
          src="${escapeHTML(game.cover)}"
          data-fallback="${escapeHTML(game.fallbackCover)}"
          alt=""
          onerror="
            if(this.dataset.fallback) {
              this.src=this.dataset.fallback;
              this.dataset.fallback='';
            } else {
              this.style.visibility='hidden';
            }
          "
        >
        <span>
          <strong>${escapeHTML(game.name)}</strong>
          <small>RAWG${game.released ? ` · ${escapeHTML(game.released.slice(0, 4))}` : " · Catálogo"}</small>
        </span>
        <span class="result-check">${selected ? "✓" : "＋"}</span>
      </button>`;
  }).join("");

  element.querySelectorAll("[data-game-id]").forEach(button => {
    button.addEventListener("click", () => {
      const selectedGame = searchResults.find(game =>
        String(game.id) === String(button.dataset.gameId)
      );

      if (!selectedGame) return;

      wizardData.game = selectedGame;
      renderSearchResults();
      updateWizardNext();
    });
  });
}

// ==========================================
// ASISTENTE PARA AÑADIR Y EDITAR
// ==========================================

const modal = document.getElementById("addModal");
const wizardContent = document.getElementById("wizardContent");
const wizardProgress = document.getElementById("wizardProgress");
const wizardBack = document.getElementById("wizardBack");
const wizardNext = document.getElementById("wizardNext");

let wizardStep = 0;
let editingGame = null;
let editingSource = "library";

let wizardData = {};

const platforms = [
  "Steam",
  "Epic Games",
  "Xbox app",
  "GOG",
  "PlayStation 5",
  "PlayStation 4",
  "PlayStation 3",
  "Xbox Series X/S",
  "Xbox One",
  "Xbox 360",
  "Nintendo Switch",
  "Nintendo Switch 2",
  "Mobile",
  "Otra"
];

function getWizardFlow() {
  return [
    "search",
    "location",
    ...(wizardData.location === "library" ? ["status"] : []),
    "platform",
    "position",
    "options"
  ];
}

function selectedGameHeader() {
  const game = wizardData.game;
  if (!game) return "";

  return `
    <div class="selected-game">
      <img src="${escapeHTML(game.cover)}" alt=""
        onerror="this.style.visibility='hidden'">
      <div>
        <strong>${escapeHTML(game.name)}</strong>
        <small>Juego seleccionado</small>
      </div>
    </div>`;
}

function openWizard(game = null, source = "library") {
  editingGame = game;
  editingSource = source;

  searchQuery = "";
  searchResults = [];
  searchLoading = false;
  searchRequest++;

  wizardData = game ? {
    game: {
      id: game.id,
      name: game.name,
      cover: game.cover || "",
      fallbackCover: game.fallbackCover || "",
      provider: game.provider || ""
    },
    location: source,
    status: game.status || "not_started",
    platform: game.platform || "Steam",
    position: game.position,
    rating: game.rating ?? "",
    platinum: Boolean(game.platinum),
    platinumDone: Boolean(game.platinumDone)
  } : {
    game: null,
    location: source,
    status: "not_started",
    platform: "Steam",
    position: 1,
    rating: "",
    platinum: false,
    platinumDone: false
  };

  wizardStep = 0;

  document.getElementById("wizardTitle").textContent =
    game ? "Modificar juego" : "Añadir un juego";

  modal.classList.add("open");
  renderWizard();
}

function closeWizard() {
  modal.classList.remove("open");
  editingGame = null;
  clearTimeout(searchTimer);
  searchLoading = false;
}

function updateWizardNext() {
  const flow = getWizardFlow();
  const currentStep = flow[wizardStep];

  wizardNext.disabled = currentStep === "search" && !wizardData.game;
}

function renderWizard() {
  const flow = getWizardFlow();
  const currentStep = flow[wizardStep];

  wizardProgress.innerHTML = flow.map((step, index) => `
    <div class="progress-part ${index <= wizardStep ? "done" : ""}"></div>
  `).join("");

  wizardBack.disabled = wizardStep === 0;
  wizardNext.textContent = wizardStep === flow.length - 1
    ? (editingGame ? "Guardar cambios ✓" : "Completar ✓")
    : "Siguiente →";

  if (currentStep === "search") {
    wizardContent.innerHTML = `
      <div class="wizard-step">
        <h3>¿Qué juego estás buscando?</h3>
        <p>Escribí el nombre y seleccioná el resultado correcto.</p>
        <div class="wizard-field">
          <label>Buscar videojuego</label>
          <input class="wizard-input" id="gameSearchInput"
            placeholder="Ej. cele..."
            autocomplete="off"
            value="${escapeHTML(searchQuery)}">
        </div>
        <div class="search-results" id="searchResults"></div>
        <p class="catalog-credit">Catálogo de videojuegos: RAWG.</p>
      </div>
    `;

    const input = document.getElementById("gameSearchInput");

    input.addEventListener("input", () => {
      searchQuery = input.value;
      searchRequest++; // Invalida cualquier respuesta de una búsqueda anterior.
      wizardData.game = null;
      searchResults = [];
      searchLoading = searchQuery.trim().length >= 2;
      updateWizardNext();

      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => searchGames(searchQuery), 350);
      renderSearchResults();
    });

    renderSearchResults();
  }

  if (currentStep === "location") {
    wizardContent.innerHTML = `
      ${selectedGameHeader()}
      <div class="wizard-step">
        <h3>¿Dónde querés añadirlo?</h3>
        <p>Elegí la lista donde querés guardar este juego.</p>
        <div class="choice-list">
          ${choice("library", "▤", "Mi biblioteca", "Juegos que forman parte de tu colección.")}
          ${choice("wishlist", "♡", "Mi wishlist", "Juegos que querés conseguir.")}
        </div>
      </div>`;
  }

  if (currentStep === "status") {
    wizardContent.innerHTML = `
      ${selectedGameHeader()}
      <div class="wizard-step">
        <h3>¿Cuál es tu progreso?</h3>
        <p>Podés cambiar este estado cuando quieras.</p>
        <div class="choice-list">
          ${choice("not_started", "○", "No iniciado", "Todavía no empezaste a jugarlo.")}
          ${choice("playing", "◷", "En progreso", "Actualmente estás jugándolo.")}
          ${choice("completed", "✓", "Completado", "Ya terminaste el juego.")}
        </div>
      </div>`;
  }

  if (currentStep === "platform") {
    wizardContent.innerHTML = `
      ${selectedGameHeader()}
      <div class="wizard-step">
        <h3>¿En qué plataforma lo jugás?</h3>
        <p>Elegí dónde jugás o dónde pensás jugarlo.</p>
        <div class="wizard-field">
          <label>Plataforma</label>
          <select class="wizard-select" id="platformInput">
            ${platforms.map(platform => `
              <option value="${escapeHTML(platform)}"
                ${wizardData.platform === platform ? "selected" : ""}>
                ${escapeHTML(platform)}
              </option>
            `).join("")}
          </select>
        </div>
      </div>`;
  }

  if (currentStep === "position") {
    const target = wizardData.location === "library" ? library : wishlist;
    const existingCount = target.filter(game =>
      !editingGame || game.id !== editingGame.id
    ).length;
    const maxPosition = existingCount + 1;

    wizardData.position = Math.min(wizardData.position, maxPosition);

    wizardContent.innerHTML = `
      ${selectedGameHeader()}
      <div class="wizard-step">
        <h3>Elegí su posición</h3>
        <p>Cuanto más arriba esté, mayor será su prioridad. Los demás juegos se acomodarán automáticamente.</p>
        <div class="wizard-field">
          <label>Posición en la lista</label>
          <input class="wizard-input" id="positionInput"
            type="number" min="1" max="${maxPosition}"
            value="${wizardData.position}">
        </div>
        <p>Tu lista tendrá ${maxPosition} juegos después de esta operación.</p>
      </div>`;
  }

  if (currentStep === "options") {
    const wishlistMode = wizardData.location === "wishlist";

    wizardContent.innerHTML = `
      ${selectedGameHeader()}
      <div class="wizard-step">
        <h3>Opciones adicionales</h3>
        <p>Podés cambiar estas opciones más adelante.</p>

        ${wishlistMode ? "" : `
          <div class="wizard-field">
            <label>Calificación (1 a 10)</label>
            <select class="wizard-select" id="ratingInput">
              <option value="">Sin calificar</option>
              ${Array.from({length: 10}, (_, index) => index + 1).map(number => `
                <option value="${number}"
                  ${Number(wizardData.rating) === number ? "selected" : ""}>
                  ${number}/10
                </option>
              `).join("")}
            </select>
          </div>
        `}

        <div class="choice-list">
          <label class="choice-option">
            <input type="checkbox" id="platinumInput"
              ${wizardData.platinum ? "checked" : ""}>
            <span>♛ Quiero platinar este juego</span>
          </label>

          ${wishlistMode ? "" : `
            <label class="choice-option">
              <input type="checkbox" id="platinumDoneInput"
                ${wizardData.platinumDone ? "checked" : ""}>
              <span>🏆 Ya conseguí el platino</span>
            </label>
          `}
        </div>
      </div>`;
  }

  wizardContent.querySelectorAll("[data-choice]").forEach(button => {
    button.addEventListener("click", () => {
      wizardData[button.dataset.key] = button.dataset.choice;
      renderWizard();
    });
  });

  updateWizardNext();
}

function choice(value, icon, title, description) {
  const key = wizardData.location === "library" &&
    wizardStep === 2 ? "status" : "location";

  return `
    <button type="button"
      class="choice-option ${wizardData[key] === value ? "selected" : ""}"
      data-choice="${value}" data-key="${key}">
      <span>${icon}</span>
      <span>
        <strong>${title}</strong><br>
        <small class="muted">${description}</small>
      </span>
    </button>`;
}

function captureWizardInputs() {
  const currentStep = getWizardFlow()[wizardStep];

  if (currentStep === "platform") {
    wizardData.platform = document.getElementById("platformInput").value;
  }

  if (currentStep === "position") {
    const input = document.getElementById("positionInput");
    const position = Number(input.value);
    const max = Number(input.max);

    if (!Number.isInteger(position) || position < 1 || position > max) {
      toast(`Elegí una posición entre 1 y ${max}.`);
      return false;
    }

    wizardData.position = position;
  }

  if (currentStep === "options") {
    if (wizardData.location === "library") {
      const rating = document.getElementById("ratingInput").value;
      wizardData.rating = rating === "" ? null : Number(rating);
      wizardData.platinumDone = document.getElementById("platinumDoneInput").checked;
    } else {
      wizardData.rating = null;
      wizardData.status = null;
      wizardData.platinumDone = false;
    }

    wizardData.platinum = document.getElementById("platinumInput").checked;

    if (wizardData.platinumDone) {
      wizardData.platinum = true;
    }
  }

  return true;
}

function reorderAndInsert(list, item, position) {
  list.forEach(game => {
    if (game.position >= position) game.position++;
  });

  item.position = position;
  list.push(item);
  list.sort((a, b) => a.position - b.position);
}

function finishWizard() {
  const target = wizardData.location === "library" ? library : wishlist;

  // Comprobar duplicados ANTES de quitar el juego original.
  const duplicate = target.find(game =>
    String(game.id) !== String(editingGame?.id) &&
    (String(game.id) === String(wizardData.game.id) ||
      game.name.toLowerCase() === wizardData.game.name.toLowerCase())
  );

  if (duplicate) {
    toast("Ese juego ya está en esta lista.");
    return;
  }

  // Si se está editando, quitarlo de su lista anterior y cerrar el hueco.
  if (editingGame) {
    const oldList = editingSource === "library" ? library : wishlist;
    const oldIndex = oldList.findIndex(game =>
      String(game.id) === String(editingGame.id)
    );

    if (oldIndex !== -1) {
      const removed = oldList.splice(oldIndex, 1)[0];
      oldList.forEach(game => {
        if (game.position > removed.position) game.position--;
      });
    }
  }

  const item = {
    ...(editingGame || {}),
    id: wizardData.game.id,
    name: wizardData.game.name,
    cover: wizardData.game.cover || "",
    released: wizardData.game.released || "",
    platforms: wizardData.game.platforms || [],
    provider: "RAWG",
    platform: wizardData.platform,
    position: wizardData.position,
    platinum: Boolean(wizardData.platinum),
    platinumDone: wizardData.location === "library"
      ? Boolean(wizardData.platinumDone)
      : false
  };

  if (wizardData.location === "library") {
    item.status = wizardData.status;
    item.rating = wizardData.rating;
  } else {
    // Wishlist no guarda estado ni calificación.
    delete item.status;
    delete item.rating;
  }

  const position = Math.max(
    1,
    Math.min(Number(wizardData.position) || 1, target.length + 1)
  );

  reorderAndInsert(target, item, position);

  activities.unshift({
    type: item.status === "completed" ? "completed" : "added",
    title: editingGame
      ? `Modificaste ${item.name}`
      : item.status === "completed"
        ? `Completaste ${item.name}`
        : `Agregaste ${item.name}`,
    description: editingGame
      ? "Actualizaste la información de tu juego."
      : `Se añadió a ${wizardData.location === "library" ? "tu biblioteca" : "tu wishlist"}.`,
    date: "Ahora"
  });

  saveData();
  renderAll();
  closeWizard();

  toast(editingGame ? "Cambios guardados." : "¡Juego añadido!");
}

// ==========================================
// CONTROLES DEL ASISTENTE
// ==========================================

wizardBack.addEventListener("click", () => {
  if (wizardStep > 0) {
    wizardStep--;
    renderWizard();
  }
});

wizardNext.addEventListener("click", () => {
  if (!captureWizardInputs()) return;

  const flow = getWizardFlow();

  if (wizardStep < flow.length - 1) {
    wizardStep++;
    renderWizard();
  } else {
    finishWizard();
  }
});

document.getElementById("openAdd")?.addEventListener("click", () => openWizard());
document.getElementById("libraryAdd")?.addEventListener("click", () => openWizard());

document.getElementById("wishlistAdd")?.addEventListener("click", () => {
  openWizard();
  wizardData.location = "wishlist";
  renderWizard();
});

document.getElementById("closeAdd")?.addEventListener("click", closeWizard);

modal.addEventListener("click", event => {
  if (event.target === modal) closeWizard();
});

// ==========================================
// EDITAR Y QUITAR JUEGOS
// ==========================================

document.addEventListener("click", event => {
  const editButton = event.target.closest("[data-edit]");
  const removeButton = event.target.closest("[data-remove]");

  if (editButton) {
    const source = editButton.dataset.source;
    const list = source === "library" ? library : wishlist;
    const game = list.find(item => String(item.id) === editButton.dataset.edit);

    if (game) openWizard(game, source);
  }

  if (removeButton) {
    const source = removeButton.dataset.source;
    const list = source === "library" ? library : wishlist;
    const index = list.findIndex(item =>
      String(item.id) === removeButton.dataset.remove
    );

    if (index === -1) return;

    const removed = list[index];

    if (!confirm(`¿Querés quitar ${removed.name} de esta lista?`)) return;

    list.splice(index, 1);

    list.forEach(game => {
      if (game.position > removed.position) game.position--;
    });

    saveData();
    renderAll();
    toast("Juego quitado de la lista.");
  }
});
