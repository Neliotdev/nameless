// ==========================================
// NAMELESS — SPA Router
// Mantiene el shell cargado y reemplaza solo el contenido de .page-container.
// URL: ?page=library&filter=completed&sort=rating
// ==========================================
(() => {
  const PAGE_NAMES = {
    home: "Inicio", library: "Biblioteca",
    friends: "Amigos", profile: "Mi perfil", settings: "Configuración"
  };
  const VALID = new Set(Object.keys(PAGE_NAMES));
  const container = document.querySelector(".page-container");
  let currentPage = document.body.dataset.page || "home";
  let navigationId = 0;

  function params() { return new URLSearchParams(location.search); }
  function pageFromUrl() {
    const value = params().get("page") || "friends";
    if (value === "home") { const url = new URL(location.href); url.searchParams.set("page", "friends"); url.searchParams.set("social", "feed"); history.replaceState({page:"friends",social:"feed"}, "", url.pathname + url.search); return "friends"; }
    if (value === "wishlist") { const url = new URL(location.href); url.searchParams.set("page", "library"); url.searchParams.set("view", "wishlist"); history.replaceState({page:"library",view:"wishlist"}, "", url.pathname + url.search); return "library"; }
    return VALID.has(value) ? value : "home";
  }
  function pageUrl(page, extra = {}) {
    const url = new URL(location.href);
    const next = new URLSearchParams();
    next.set("page", page);
    Object.entries(extra).forEach(([key, value]) => {
      if (value !== "" && value != null && value !== "all" && value !== "manual") next.set(key, value);
    });
    url.search = next.toString();
    url.hash = "";
    return url.pathname + url.search;
  }
  function updateNavigation(page) {
    document.body.dataset.page = page;
    const socialView = params().get("social") || "feed";
    document.title = `Cataloguito — ${page === "friends" && socialView === "feed" ? "Inicio" : PAGE_NAMES[page]}`;
    document.querySelectorAll(".nav-item[data-route]").forEach(link => {
      const active = link.dataset.route === page && (page !== "friends" || (link.dataset.socialView || "feed") === socialView);
      link.classList.toggle("active", active);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    const crumb = document.getElementById("breadcrumb");
    if (crumb) crumb.textContent = "";
    const addButton = document.getElementById("openAdd");
    if (addButton) addButton.hidden = !["home", "library"].includes(page);
    document.body.classList.remove("mobile-sidebar-open");
  }
  function applyQueryState(page) {
    const p = params();
    if (page === "friends") { window.CataloguitoSocial?.setView?.(p.get("social") || "feed"); return; }
    if (page !== "library") return;
    const view = p.get("view") === "wishlist" ? "wishlist" : "library";
    if (typeof setLibraryView === "function") setLibraryView(view, false);
    if (view === "wishlist") {
      const sort = document.getElementById("wishlistSort");
      const search = document.getElementById("wishlistSearch");
      if (sort) sort.value = p.get("sort") || "manual";
      if (search) search.value = p.get("q") || "";
    } else {
      const filter = document.getElementById("libraryFilter");
      const sort = document.getElementById("librarySort");
      const search = document.getElementById("librarySearch");
      if (filter) filter.value = p.get("filter") || "all";
      if (sort) sort.value = p.get("sort") || "manual";
      if (search) search.value = p.get("q") || "";
    }
  }
  async function mount(page, { push = false, replace = false } = {}) {
    if (!VALID.has(page)) page = "home";
    const id = ++navigationId;
    if (push) history.pushState({ page }, "", pageUrl(page));
    else if (replace) history.replaceState({ page }, "", pageUrl(page));

    if (page !== currentPage || !container.querySelector(`#page-${page}`)) {
      try {
        const response = await fetch(`pages/${page}.html`, { cache: "no-cache" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const markup = await response.text();
        if (id !== navigationId) return;
        const parsed = new DOMParser().parseFromString(markup, "text/html");
        const section = parsed.querySelector(".page");
        if (!section) throw new Error("No se encontró el contenido de la página.");
        const update = () => container.replaceChildren(document.importNode(section, true));
        if (document.startViewTransition) {
          // Esperar a que la nueva vista esté insertada antes de renderizar.
          // Sin esta espera, renderAll() puede ejecutarse sobre el DOM anterior
          // y la sección recién cargada queda vacía (sin juegos ni empty state).
          const transition = document.startViewTransition(update);
          await transition.updateCallbackDone;
        } else {
          update();
        }
        currentPage = page;
      } catch (error) {
        console.error("Nameless router:", error);
        if (id === navigationId) toast("No se pudo cargar esta sección. Revisá tu conexión e intentá de nuevo.");
        return;
      }
    }
    updateNavigation(page);
    applyQueryState(page);
    reloadData();
    renderAll();
    window.dispatchEvent(new CustomEvent("nameless:pagechange", { detail: { page } }));
  }

  // Internal navigation, including sidebar and shortcuts from the home page.
  function closeAccountModal() {
    if (history.state?.page && history.length > 1) history.back();
    else {
      const fallback = new URL(location.href);
      fallback.searchParams.set("page", "friends"); fallback.searchParams.set("social", "feed");
      history.replaceState({page:"friends",social:"feed"}, "", fallback.pathname + fallback.search);
      mount("friends");
    }
  }
  document.addEventListener("keydown", event => {
    if(event.key==="Escape" && document.querySelector(".account-modal-page")) closeAccountModal();
  });
  document.addEventListener("click", event => {
    const accountOverlay=event.target.closest(".account-modal-page");
    if(accountOverlay && event.target===accountOverlay){closeAccountModal();return;}
    const closeModal = event.target.closest("[data-close-modal]");
    if (closeModal) {
      event.preventDefault();
      closeAccountModal();
      return;
    }
    const link = event.target.closest("a[data-route], a[href]");
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const href = link.getAttribute("href");
    if (!href) return;
    const target = new URL(href, location.href);
    if (target.origin !== location.origin) return;
    if (link.dataset.socialView) {
      event.preventDefault();
      const view = link.dataset.socialView;
      const url = new URL(location.href); url.searchParams.set("page", "friends"); url.searchParams.set("social", view);
      history.pushState({ page: "friends", social: view }, "", url.pathname + url.search);
      mount("friends"); return;
    }
    if (link.dataset.libraryView) {
      event.preventDefault();
      const view = link.dataset.libraryView === "wishlist" ? "wishlist" : "library";
      const url = new URL(location.href);
      url.searchParams.set("page", "library");
      ["filter","sort","q"].forEach(k=>url.searchParams.delete(k));
      if (view === "wishlist") url.searchParams.set("view", "wishlist"); else url.searchParams.delete("view");
      history.pushState({page:"library",view}, "", url.pathname + url.search);
      mount("library");
      setLibraryView(view, false);
      return;
    }
    let page = link.dataset.route || target.searchParams.get("page");
    if (!page) {
      const match = target.pathname.match(/\/(index|library|wishlist|friends|profile|settings)\.html$/);
      if (match) page = match[1] === "index" ? "home" : match[1];
    }
    if (!page) return;
    event.preventDefault();
    if (page === "wishlist") { const url = new URL(location.href); url.searchParams.set("page","library"); ["filter","sort","q"].forEach(k=>url.searchParams.delete(k)); url.searchParams.set("view","wishlist"); history.pushState({page:"library",view:"wishlist"},"",url.pathname+url.search); mount("library"); setLibraryView("wishlist",false); return; }
    if (!VALID.has(page)) return;
    mount(page, { push: true });
  });

  window.addEventListener("popstate", () => mount(pageFromUrl()));

  // Filters and sorts are represented in the URL, without a document reload.
  function updateListUrl(usePush = true) {
    const page = currentPage;
    const state = {};
    const view = params().get("view") || "library";
    if (page === "library" && view === "wishlist") {
      state.view = "wishlist";
      state.sort = document.getElementById("wishlistSort")?.value;
      state.q = document.getElementById("wishlistSearch")?.value.trim();
    } else if (page === "library") {
      state.filter = document.getElementById("libraryFilter")?.value;
      state.sort = document.getElementById("librarySort")?.value;
      state.q = document.getElementById("librarySearch")?.value.trim();
    } else return;
    const url = pageUrl(page, state);
    if (usePush) history.pushState({ page, view }, "", url);
    else history.replaceState({ page, view }, "", url);
  }
  document.addEventListener("change", event => {
    if (["libraryFilter", "librarySort", "wishlistSort"].includes(event.target.id)) updateListUrl(true);
  });
  document.addEventListener("input", event => {
    if (["librarySearch", "wishlistSearch"].includes(event.target.id)) updateListUrl(false);
  });

  // Canonicalize initial query and load the correct view on direct visits/reloads.
  const initial = pageFromUrl();
  currentPage = "__boot__";
  mount(initial, { replace: location.search ? false : false });
})();
