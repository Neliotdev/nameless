// NAMELESS — Shell persistente, barra lateral y modales.
(() => {
  const PAGES = {
    home: { name: "Inicio", url: "?page=home", icon: "home" },
    library: { name: "Biblioteca", url: "?page=library", icon: "library" },
    friends: { name: "Social", url: "?page=friends", icon: "friends" },
    profile: { name: "Perfil", url: "?page=profile", icon: "profile" },
    settings: { name: "Configuración", url: "?page=settings", icon: "settings" }
  };
  const requested = new URLSearchParams(location.search).get("page") || document.body.dataset.page || "home";
  const current = requested === "wishlist" ? "library" : (PAGES[requested] ? requested : "home");
  function navItem(key) {
    const page = PAGES[key], active = key === current || (key === "library" && requested === "wishlist");
    return `<a class="nav-item${active ? " active" : ""}" href="${page.url}" data-route="${key}" data-tooltip="${page.name}"${active ? ' aria-current="page"' : ""}>
      <span class="nav-icon">${svgIcon(page.icon)}</span><span class="nav-label">${page.name}</span></a>`;
  }
  const components = {
    sidebar: `
      <div class="sidebar-top"><a class="brand" href="?page=home" data-route="home"><span class="brand-icon"><svg viewBox="0 0 24 24" aria-hidden="true" shape-rendering="crispEdges"><rect x="6" y="5" width="3" height="3"/><rect x="15" y="5" width="3" height="3"/><rect x="3" y="12" width="3" height="3"/><rect x="6" y="15" width="3" height="3"/><rect x="9" y="17" width="6" height="3"/><rect x="15" y="15" width="3" height="3"/><rect x="18" y="12" width="3" height="3"/></svg></span><span class="brand-word">cataloguito</span></a><button class="menu-toggle" id="sidebarToggle" type="button" aria-label="Plegar barra lateral" aria-expanded="true">${svgIcon("menu")}</button></div>
      <div class="side-label">PRINCIPAL</div><nav class="nav-menu">${["home","library","friends"].map(navItem).join("")}</nav>
      <div class="sidebar-advanced"><div class="side-label second-label">PERSONAL</div><nav class="nav-menu">${["profile","settings"].map(navItem).join("")}</nav></div>
      <div class="sidebar-bottom"><div class="user-mini"><div class="avatar" id="sidebarAvatar">N</div><div><strong id="sidebarUser">Mi cuenta</strong></div></div></div>`,
    topbar: `<div class="topbar-left"><button class="mobile-menu-open" id="mobileSidebarOpen" type="button" aria-label="Abrir menú">${svgIcon("menu")}</button><div class="breadcrumb" id="breadcrumb">${PAGES[current].name}</div></div><div class="top-actions"><button class="add-button" id="openAdd" type="button">＋ <span>Añadir juego</span></button></div>`,
    "add-modal": `<div class="wizard-modal"><div class="selected-game-preview" id="selectedGamePreview"><div class="preview-cover is-empty"><span>PORTADA</span></div><div class="preview-name"><small>JUEGO SELECCIONADO</small><strong>Nombre del juego</strong></div></div><div class="wizard-header"><h2 id="wizardTitle">Añadir un juego</h2><button class="close-button" id="closeAdd" aria-label="Cerrar">×</button></div><div class="wizard-progress" id="wizardProgress"></div><div id="wizardContent"></div><div class="wizard-footer"><button class="secondary-button" id="wizardBack">Volver</button><button class="add-button" id="wizardNext">Siguiente →</button></div></div>`,
    "auth-screen": `<div class="auth-card"><div class="auth-brand"><span class="auth-brand-icon"><svg viewBox="0 0 24 24" aria-hidden="true" shape-rendering="crispEdges"><rect x="6" y="5" width="3" height="3"/><rect x="15" y="5" width="3" height="3"/><rect x="3" y="12" width="3" height="3"/><rect x="6" y="15" width="3" height="3"/><rect x="9" y="17" width="6" height="3"/><rect x="15" y="15" width="3" height="3"/><rect x="18" y="12" width="3" height="3"/></svg></span><span>cataloguito</span></div><div class="auth-heading"><h1 id="authHeading">Iniciar sesión</h1><p id="authSubheading">Ingresá a tu cuenta para continuar.</p></div><div class="auth-tabs" id="authTabs" role="tablist" aria-label="Acceso"><button class="auth-tab active" id="loginTab" type="button" role="tab" aria-selected="true">Iniciar sesión</button><button class="auth-tab" id="signupTab" type="button" role="tab" aria-selected="false">Crear cuenta</button></div><form id="authForm" class="auth-form"><div class="auth-group" id="authUsernameWrap" hidden><label for="authUsername">Nombre de usuario</label><input id="authUsername" type="text" autocomplete="username" placeholder="Tu username" minlength="3" maxlength="20"></div><div class="auth-group" id="authEmailWrap"><label for="authEmail">Correo electrónico</label><input id="authEmail" type="email" autocomplete="email" required></div><div class="auth-group" id="authPasswordWrap"><label for="authPassword">Contraseña</label><input id="authPassword" type="password" autocomplete="current-password" minlength="6" required></div><div class="auth-confirm-wrap" id="authConfirmWrap" hidden><label for="authConfirmPassword">Repetir contraseña</label><input id="authConfirmPassword" type="password" autocomplete="new-password" minlength="6"></div><button class="auth-submit" id="authSubmit" type="submit">Entrar</button></form><button class="auth-forgot" id="forgotPassword" type="button">Olvidé mi contraseña</button><button class="auth-forgot" id="authSignOut" type="button" hidden>Usar otra cuenta</button><p class="auth-feedback" id="authFeedback" role="status" aria-live="polite"></p><div class="auth-alt" id="authAlt"><div class="auth-alt-label"><span>o</span></div><button class="auth-discord" id="discordButton" type="button"><span>Continuar con Discord</span></button></div><p class="auth-footnote">Tu cuenta se gestiona de forma segura mediante Supabase.</p></div>`
  };
  document.querySelectorAll("[data-component]").forEach(slot => { const html = components[slot.dataset.component]; if (html) slot.innerHTML = html; });
  const sidebar = document.querySelector(".sidebar");
  const toggle = document.getElementById("sidebarToggle");
  const mobileOpen = document.getElementById("mobileSidebarOpen");
  const mobile = () => window.matchMedia("(max-width: 760px)").matches;
  function setSidebarState() {
    const collapsed = localStorage.getItem("nameless-sidebar-collapsed") === "true";
    document.body.classList.toggle("sidebar-collapsed", collapsed && !mobile());
    toggle?.setAttribute("aria-expanded", String(mobile() ? document.body.classList.contains("mobile-sidebar-open") : !collapsed));
    toggle?.setAttribute("aria-label", mobile() ? "Cerrar menú" : (collapsed ? "Expandir barra lateral" : "Plegar barra lateral"));
  }
  setSidebarState();
  toggle?.addEventListener("click", () => {
    if (mobile()) { document.body.classList.remove("mobile-sidebar-open"); toggle.setAttribute("aria-expanded", "false"); toggle.setAttribute("aria-label", "Abrir menú"); }
    else {
      const collapsed = !document.body.classList.contains("sidebar-collapsed");
      document.body.classList.toggle("sidebar-collapsed", collapsed);
      localStorage.setItem("nameless-sidebar-collapsed", String(collapsed));
      toggle.setAttribute("aria-expanded", String(!collapsed));
      toggle.setAttribute("aria-label", collapsed ? "Expandir barra lateral" : "Plegar barra lateral");
    }
  });
  mobileOpen?.addEventListener("click", () => { document.body.classList.add("mobile-sidebar-open"); toggle?.setAttribute("aria-expanded", "true"); });
  document.addEventListener("click", event => {
    const link = event.target.closest(".sidebar a");
    if (link && mobile()) { document.body.classList.remove("mobile-sidebar-open"); toggle?.setAttribute("aria-expanded", "false"); }
    if (mobile() && document.body.classList.contains("mobile-sidebar-open") && !event.target.closest(".sidebar") && !event.target.closest("#sidebarToggle") && !event.target.closest("#mobileSidebarOpen")) { document.body.classList.remove("mobile-sidebar-open"); toggle?.setAttribute("aria-expanded", "false"); }
  });
  window.addEventListener("resize", setSidebarState);
})();