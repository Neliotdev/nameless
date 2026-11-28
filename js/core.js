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
