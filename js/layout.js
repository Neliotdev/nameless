// NAMELESS — Shell persistente, barra lateral y modales.
(() => {
  const PAGES = {
    library: { name: "Biblioteca", url: "?page=library", icon: "library" },
    friends: { name: "Social", url: "?page=friends", icon: "friends" },
    profile: { name: "Perfil", url: "?page=profile", icon: "profile" },
    settings: { name: "Configuración", url: "?page=settings", icon: "settings" }
  };
  const requested = new URLSearchParams(location.search).get("page") || document.body.dataset.page || "home";
  const current = requested === "wishlist" ? "library" : (PAGES[requested] ? requested : "friends");
  function navItem(key) {
    const page = PAGES[key], active = key === current || (key === "library" && requested === "wishlist");
    return `<a class="nav-item${active ? " active" : ""}" href="${page.url}" data-route="${key}" data-tooltip="${page.name}"${active ? ' aria-current="page"' : ""}>
      <span class="nav-icon">${svgIcon(page.icon)}</span><span class="nav-label">${page.name}</span></a>`;
  }
  const components = {
    sidebar: `
      <div class="sidebar-top"><a class="brand" href="?page=friends&social=feed" data-route="friends" data-social-view="feed"><span class="brand-icon"><svg viewBox="0 0 24 24" aria-hidden="true" shape-rendering="crispEdges"><rect x="6" y="5" width="3" height="3"/><rect x="15" y="5" width="3" height="3"/><rect x="3" y="12" width="3" height="3"/><rect x="6" y="15" width="3" height="3"/><rect x="9" y="17" width="6" height="3"/><rect x="15" y="15" width="3" height="3"/><rect x="18" y="12" width="3" height="3"/></svg></span><span class="brand-word">cataloguito</span></a><button class="menu-toggle" id="sidebarToggle" type="button" aria-label="Plegar barra lateral" aria-expanded="true">${svgIcon("menu")}</button></div>
      <nav class="nav-menu">
        <a class="nav-item${(requested === "home" || (requested === "friends" && (new URLSearchParams(location.search).get("social") || "feed") === "feed")) ? " active" : ""}" href="?page=friends&social=feed" data-route="friends" data-social-view="feed" data-tooltip="Inicio"><span class="nav-icon">${svgIcon("home")}</span><span class="nav-label">Inicio</span></a>
        ${navItem("library")}</nav>
      <nav class="nav-menu social-nav-menu">
        <a class="nav-item" href="?page=friends&social=friends" data-route="friends" data-social-view="friends" data-tooltip="Amigos"><span class="nav-icon">${svgIcon("friends")}</span><span class="nav-label">Amigos</span><span class="social-nav-badge" id="sidebarFriendRequests" hidden>0</span></a>
        <a class="nav-item" href="?page=friends&social=chats" data-route="friends" data-social-view="chats" data-tooltip="Mensajes"><span class="nav-icon">${svgIcon("chat")}</span><span class="nav-label">Mensajes</span></a>
      </nav>
      <div class="sidebar-bottom"><div class="profile-menu-wrap"><button class="user-mini profile-menu-trigger" id="profileMenuTrigger" type="button" aria-expanded="false" aria-haspopup="true" aria-controls="profileDropdown" data-presence="online"><div class="avatar" id="sidebarAvatar">N</div><div><strong id="sidebarUser">Mi cuenta</strong><small id="sidebarPresence">Conectado</small></div><span class="profile-menu-chevron">⌄</span></button><div class="profile-dropdown" id="profileDropdown" hidden><a href="?page=profile" data-route="profile">${svgIcon("profile")} Mi perfil</a><a href="?page=settings" data-route="settings">${svgIcon("settings")} Configuración</a><div class="presence-options"><small>ESTADO</small><button type="button" data-presence="online"><i class="presence-dot online"></i> Conectado</button><button type="button" data-presence="offline"><i class="presence-dot offline"></i> Desconectado</button><button type="button" data-presence="dnd"><i class="presence-dot dnd"></i> No molestar</button></div></div></div></div>`,
    topbar: `<div class="topbar-left"><button class="mobile-menu-open" id="mobileSidebarOpen" type="button" aria-label="Abrir menú">${svgIcon("menu")}</button><div class="breadcrumb" id="breadcrumb" aria-hidden="true"></div></div><div class="top-actions"></div>`,
    "add-modal": `<div class="wizard-modal"><div class="selected-game-preview" id="selectedGamePreview"><div class="preview-cover is-empty"><span>PORTADA</span></div><div class="preview-name"><small>JUEGO SELECCIONADO</small><strong>Nombre del juego</strong></div></div><div class="wizard-header"><h2 id="wizardTitle">Añadir un juego</h2><button class="close-button" id="closeAdd" aria-label="Cerrar">×</button></div><div class="wizard-progress" id="wizardProgress"></div><div id="wizardContent"></div><div class="wizard-footer"><button class="secondary-button" id="wizardBack">Volver</button><button class="add-button" id="wizardNext">Siguiente →</button></div></div>`,
    "auth-screen": `<div class="auth-card"><div class="auth-brand"><span class="auth-brand-icon"><svg viewBox="0 0 24 24" aria-hidden="true" shape-rendering="crispEdges"><rect x="6" y="5" width="3" height="3"/><rect x="15" y="5" width="3" height="3"/><rect x="3" y="12" width="3" height="3"/><rect x="6" y="15" width="3" height="3"/><rect x="9" y="17" width="6" height="3"/><rect x="15" y="15" width="3" height="3"/><rect x="18" y="12" width="3" height="3"/></svg></span><span>cataloguito</span></div><div class="auth-heading"><h1 id="authHeading">Iniciar sesión</h1><p id="authSubheading">Ingresá a tu cuenta para continuar.</p></div><div class="auth-tabs" id="authTabs" role="tablist" aria-label="Acceso"><button class="auth-tab active" id="loginTab" type="button" role="tab" aria-selected="true">Iniciar sesión</button><button class="auth-tab" id="signupTab" type="button" role="tab" aria-selected="false">Crear cuenta</button></div><form id="authForm" class="auth-form"><div class="auth-group" id="authUsernameWrap" hidden><label for="authUsername">Nombre de usuario</label><input id="authUsername" type="text" autocomplete="username" placeholder="Tu username" minlength="3" maxlength="20"></div><div class="auth-group" id="authEmailWrap"><label for="authEmail">Correo electrónico</label><input id="authEmail" type="email" autocomplete="email" required></div><div class="auth-group" id="authPasswordWrap"><label for="authPassword">Contraseña</label><input id="authPassword" type="password" autocomplete="current-password" minlength="6" required></div><div class="auth-confirm-wrap" id="authConfirmWrap" hidden><label for="authConfirmPassword">Repetir contraseña</label><input id="authConfirmPassword" type="password" autocomplete="new-password" minlength="6"></div><button class="auth-submit" id="authSubmit" type="submit">Entrar</button></form><button class="auth-forgot" id="forgotPassword" type="button">Olvidé mi contraseña</button><button class="auth-forgot" id="authSignOut" type="button" hidden>Usar otra cuenta</button><p class="auth-feedback" id="authFeedback" role="status" aria-live="polite"></p><div class="auth-alt" id="authAlt"><div class="auth-alt-label"><span>o</span></div><button class="auth-discord" id="discordButton" type="button"><span>Continuar con Discord</span></button></div><p class="auth-footnote">Tu cuenta se gestiona de forma segura mediante Supabase.</p></div>`
  };
  document.querySelectorAll("[data-component]").forEach(slot => { const html = components[slot.dataset.component]; if (html) slot.innerHTML = html; });
  const sidebar = document.querySelector(".sidebar");
  const toggle = document.getElementById("sidebarToggle");
  const mobileOpen = document.getElementById("mobileSidebarOpen");
  const mobile = () => window.matchMedia("(max-width: 760px)").matches;
  const profileTrigger = document.getElementById("profileMenuTrigger");
  const profileDropdown = document.getElementById("profileDropdown");
  // Portal del menú: evita que overflow-x de la barra lateral lo recorte.
  if (profileDropdown && profileDropdown.parentElement !== document.body) document.body.appendChild(profileDropdown);
  const presenceLabel = document.getElementById("sidebarPresence");
  const presenceNames = { online: "Conectado", offline: "Desconectado", dnd: "No molestar" };
  let presence = localStorage.getItem("cataloguito-presence") || "online";
  function paintPresence() {
    if (presenceLabel) presenceLabel.textContent = presenceNames[presence] || presenceNames.online;
    profileTrigger?.setAttribute("data-presence", presence);
    profileDropdown?.querySelectorAll("[data-presence]").forEach(button => button.classList.toggle("selected", button.dataset.presence === presence));
  }
  paintPresence();
  function positionProfileDropdown() {
    if (!profileTrigger || !profileDropdown || profileDropdown.hidden) return;
    const rect = profileTrigger.getBoundingClientRect(); const width = 236;
    const collapsed = document.body.classList.contains("sidebar-collapsed");
    const left = mobile()
      ? Math.max(12, Math.min((window.innerWidth - width) / 2, window.innerWidth - width - 12))
      : (collapsed ? Math.max(8, Math.min(rect.right + 10, window.innerWidth - width - 8)) : 12);
    profileDropdown.style.position = "fixed"; profileDropdown.style.left = `${left}px`;
    profileDropdown.style.right = "auto"; profileDropdown.style.transform = mobile() ? "none" : ""; profileDropdown.style.bottom = `${Math.max(8, window.innerHeight - rect.top + 10)}px`; profileDropdown.style.top = "auto"; profileDropdown.style.zIndex = "1200";
  }
  profileTrigger?.addEventListener("click", () => {
    const open = profileDropdown.hidden; profileDropdown.hidden = !open;
    profileTrigger.setAttribute("aria-expanded", String(open)); if (open) positionProfileDropdown();
  });
  window.addEventListener("resize", positionProfileDropdown); window.addEventListener("scroll", positionProfileDropdown, true);
  profileDropdown?.addEventListener("click", event => {
    const button = event.target.closest("[data-presence]");
    if (!button) return;
    presence = button.dataset.presence;
    localStorage.setItem("cataloguito-presence", presence); paintPresence();
    window.NamelessAuth?.setPresence?.(presence).catch(error => console.warn("No se pudo actualizar el estado social", error));
  });
  profileDropdown?.querySelectorAll("a").forEach(link=>link.addEventListener("click",()=>{profileDropdown.hidden=true;profileTrigger?.setAttribute("aria-expanded","false");}));
  document.addEventListener("keydown",event=>{if(event.key==="Escape"&&profileDropdown&&!profileDropdown.hidden){profileDropdown.hidden=true;profileTrigger?.setAttribute("aria-expanded","false");profileTrigger?.focus();}});
  document.addEventListener("click", event => {
    if (profileDropdown && !profileDropdown.contains(event.target) && !profileTrigger?.contains(event.target)) {
      profileDropdown.hidden = true;
      profileTrigger?.setAttribute("aria-expanded", "false");
    }
  });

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
      positionProfileDropdown();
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

  // Gesto horizontal cómodo desde cualquier zona libre para abrir la navegación.
  // Los carruseles, sliders y contenedores con desplazamiento horizontal conservan prioridad.
  let swipeStart = null;
  const isHorizontalInteraction = target => {
    if (!target || !(target instanceof Element)) return false;
    if (target.closest('input[type="range"], .carousel, [data-horizontal-scroll], .horizontal-scroll, .swiper, .embla, .game-artwork-strip, .wizard-progress')) return true;
    let node = target;
    while (node && node !== document.body) {
      const style = getComputedStyle(node);
      if (/(auto|scroll)/.test(style.overflowX) && node.scrollWidth > node.clientWidth + 4) return true;
      node = node.parentElement;
    }
    return false;
  };
  document.addEventListener("touchstart", event => {
    if (!mobile() || event.touches.length !== 1 || document.body.classList.contains("mobile-sidebar-open")) { swipeStart = null; return; }
    const touch = event.touches[0];
    swipeStart = isHorizontalInteraction(event.target) ? null : { x: touch.clientX, y: touch.clientY, target: event.target, horizontal: false, cancelled: false };
  }, { passive: true });
  document.addEventListener("touchmove", event => {
    if (!mobile() || !swipeStart || event.touches.length !== 1) return;
    const touch = event.touches[0];
    const dx = touch.clientX - swipeStart.x, dy = touch.clientY - swipeStart.y;
    if (Math.abs(dy) > 18 && Math.abs(dy) > Math.abs(dx) * 0.85) swipeStart.cancelled = true;
    if (Math.abs(dx) > 18 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      if (isHorizontalInteraction(swipeStart.target)) swipeStart.cancelled = true;
      else swipeStart.horizontal = true;
    }
  }, { passive: true });
  document.addEventListener("touchend", event => {
    if (!mobile() || !swipeStart || !event.changedTouches.length) { swipeStart = null; return; }
    const touch = event.changedTouches[0];
    const dx = touch.clientX - swipeStart.x, dy = touch.clientY - swipeStart.y;
    if (!swipeStart.cancelled && swipeStart.horizontal && dx > 64 && dx > Math.abs(dy) * 1.25 && !document.body.classList.contains("mobile-sidebar-open")) {
      document.body.classList.add("mobile-sidebar-open");
      toggle?.setAttribute("aria-expanded", "true");
    }
    swipeStart = null;
  }, { passive: true });
  document.addEventListener("touchcancel", () => { swipeStart = null; }, { passive: true });
  window.addEventListener("resize", setSidebarState);
})();