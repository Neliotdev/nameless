// ==========================================
// NAMELESS — Núcleo compartido
// Datos guardados, utilidades, avisos y tema.
// Se carga en TODAS las páginas.
// ==========================================

// Los datos de prueba anteriores se reemplazan por listas vacías.
// Si ya agregaste juegos, se conservarán en el navegador.

function loadData(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
}

// No filtrar ni descartar registros: se preservan todos los juegos existentes.
let library = loadData("nameless-library", []);
let wishlist = loadData("nameless-wishlist", []);

let activities = loadData("nameless-activities", []);

function saveData() {
  localStorage.setItem("nameless-library", JSON.stringify(library));
  localStorage.setItem("nameless-wishlist", JSON.stringify(wishlist));
  localStorage.setItem("nameless-activities", JSON.stringify(activities));
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}


// Iconos SVG integrados: no requieren PNGs ni archivos externos.
const ICON_PATHS = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  library: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h8M8 15h5"/>',
  friends: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  profile: '<circle cx="12" cy="8" r="4"/><path d="M5 21a7 7 0 0 1 14 0"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.5.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.5-.9l-1.7.6-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.5-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.5.9l1.7-.6 1.4 2.4-1.4 1.1a7 7 0 0 1 0 1.8Z"/>',
  completed: '<circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16.5 9"/>',
  notStarted: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8"/>',
  playing: '<path d="m8 5 11 7-11 7z"/>',
  platinum: '<path d="m8 3 4 3 4-3 4 6-8 12L4 9z"/><path d="m4 9 8 3 8-3M12 12v9"/>',
  wishlist: '<path d="M20.8 8.7c0 5.2-8.8 10.3-8.8 10.3S3.2 13.9 3.2 8.7A4.2 4.2 0 0 1 12 6.4a4.2 4.2 0 0 1 8.8 2.3Z"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  close: '<path d="m18 6-12 12M6 6l12 12"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a4 4 0 0 0 4 4M17 6h3v2a4 4 0 0 1-4 4"/>'
};
function svgIcon(name, className = '') {
  const paths = ICON_PATHS[name] || ICON_PATHS.library;
  return `<svg class="ui-icon ${escapeHTML(className)}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

// Vuelve a leer los datos guardados (se usa al volver con los botones atrás/adelante).
function reloadData() {
  library = loadData("nameless-library", []);
  wishlist = loadData("nameless-wishlist", []);
  activities = loadData("nameless-activities", []);
}

// ==========================================
// MENSAJES
// ==========================================

function toast(message) {
  const element = document.getElementById("toast");
  if (!element) return;
  element.textContent = message;
  element.classList.add("show");

  clearTimeout(toast.timeout);
  toast.timeout = setTimeout(() => element.classList.remove("show"), 2600);
}

// ==========================================
// TEMA (se aplica en todas las páginas)
// ==========================================

const savedTheme = localStorage.getItem("nameless-theme") || "blue";
document.body.dataset.theme = savedTheme;
