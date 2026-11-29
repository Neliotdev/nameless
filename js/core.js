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

let cloudSyncReady = false;
let cloudSyncUserId = null;
let cloudSyncTimer = null;
let cloudSyncBusy = false;
let cloudSyncPending = false;

function persistLocalData() {
  localStorage.setItem("nameless-library", JSON.stringify(library));
  localStorage.setItem("nameless-wishlist", JSON.stringify(wishlist));
  localStorage.setItem("nameless-activities", JSON.stringify(activities));
}

function saveData() {
  persistLocalData();
  if (!cloudSyncReady || !cloudSyncUserId) return;
  clearTimeout(cloudSyncTimer);
  cloudSyncTimer = setTimeout(syncCatalogToCloud, 450);
}

async function syncCatalogToCloud() {
  const auth = window.NamelessAuth;
  if (!cloudSyncReady || !cloudSyncUserId || !auth?.saveCatalog) return;
  if (cloudSyncBusy) { cloudSyncPending = true; return; }
  cloudSyncBusy = true;
  try {
    await auth.saveCatalog({ library, wishlist, activities });
    return true;
  } catch (error) {
    console.error("Cataloguito: no se pudo sincronizar la colección", error);
    toast("No se pudo sincronizar. Revisá tu conexión e intentá de nuevo.");
    return false;
  } finally {
    cloudSyncBusy = false;
    if (cloudSyncPending) { cloudSyncPending = false; syncCatalogToCloud(); }
  }
}

// Primera sesión en un dispositivo: si ya existe una copia en la nube, se descarga.
// Si todavía no existe, se migra la colección local de ese primer dispositivo.
window.NamelessCatalogSync = async function (user) {
  if (!user?.id || cloudSyncUserId === user.id) return;
  cloudSyncReady = false;
  cloudSyncUserId = user.id;
  try {
    const remote = await window.NamelessAuth?.loadCatalog?.();
    const markerKey = `nameless-cloud-synced-${user.id}`;
    const alreadySyncedOnThisDevice = localStorage.getItem(markerKey) === "true";
    if (remote) {
      const remoteLibrary = Array.isArray(remote.library) ? remote.library : [];
      const remoteWishlist = Array.isArray(remote.wishlist) ? remote.wishlist : [];
      const remoteActivities = Array.isArray(remote.activities) ? remote.activities : [];
      if (alreadySyncedOnThisDevice) {
        library = remoteLibrary;
        wishlist = remoteWishlist;
        activities = remoteActivities;
      } else {
        // En el primer enlace de cada dispositivo, combinar por ID para no pisar
        // una biblioteca local si otro dispositivo creó primero la fila remota.
        const mergeById = (cloud, local) => {
          const result = [...cloud];
          const ids = new Set(cloud.map(item => String(item.id)));
          local.forEach(item => { if (!ids.has(String(item.id))) result.push(item); });
          return result;
        };
        library = mergeById(remoteLibrary, loadData("nameless-library", []));
        wishlist = mergeById(remoteWishlist, loadData("nameless-wishlist", []));
        const activityKeys = new Set(remoteActivities.map(item => `${item.title}|${item.date}|${item.description}`));
        activities = [...remoteActivities, ...loadData("nameless-activities", []).filter(item => !activityKeys.has(`${item.title}|${item.date}|${item.description}`))];
      }
      persistLocalData();
      cloudSyncReady = true;
      if (!alreadySyncedOnThisDevice) {
        const synced = await syncCatalogToCloud();
        if (synced) localStorage.setItem(markerKey, "true");
      }
    } else {
      // No hay fila todavía: esta colección local es la fuente inicial.
      persistLocalData();
      cloudSyncReady = true;
      const synced = await syncCatalogToCloud();
      if (synced) localStorage.setItem(markerKey, "true");
      renderAll?.();
      window.dispatchEvent(new CustomEvent("nameless:catalogready"));
      return;
    }
    cloudSyncReady = true;
    renderAll?.();
    window.dispatchEvent(new CustomEvent("nameless:catalogready"));
  } catch (error) {
    cloudSyncReady = false;
    cloudSyncUserId = null;
    console.error("Cataloguito: error al cargar la colección sincronizada", error);
    toast("No se pudo cargar tu colección en la nube. Tus datos locales siguen intactos.");
  }
};

window.addEventListener("storage", event => {
  if (["nameless-library", "nameless-wishlist", "nameless-activities"].includes(event.key)) {
    reloadData();
    renderAll?.();
  }
});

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
  activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  chat: '<path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z"/>',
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
