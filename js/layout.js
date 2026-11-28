// ==========================================
// NAMELESS — Estructura compartida
// Dibuja la barra lateral, la barra superior, el asistente
// para añadir juegos y la pantalla de acceso en TODAS las páginas,
// así se editan en un solo lugar.
//
// Cada HTML indica su página con <body data-page="...">.
// ==========================================

(() => {
  // Para agregar una página nueva: sumala acá y creá su archivo .html
  const PAGES = {
    home:     { name: "Inicio",        url: "?page=home",     icon: "⌂" },
    library:  { name: "Mi biblioteca", url: "?page=library",  icon: "▤" },
    wishlist: { name: "Wishlist",      url: "?page=wishlist", icon: "♡" },
    friends:  { name: "Amigos",        url: "?page=friends",  icon: "♧" },
    profile:  { name: "Mi perfil",     url: "?page=profile",  icon: "◉" },
    settings: { name: "Configuración", url: "?page=settings", icon: "⚙" }
  };

  const requested = new URLSearchParams(location.search).get("page") || document.body.dataset.page;
  const current = PAGES[requested] ? requested : "home";

  function navItem(key) {
    const page = PAGES[key];
    const active = key === current;
    return `<a class="nav-item${active ? " active" : ""}" href="${page.url}" data-route="${key}"${active ? ' aria-current="page"' : ""}>
          <span>${page.icon}</span> ${page.name}
        </a>`;
  }

  const components = {
    sidebar: `
      <a class="brand" href="${PAGES.home.url}" data-route="home">
        <span class="brand-icon">N</span>
        <span>NAMELESS</span>
      </a>

      <div class="side-label">MENÚ PRINCIPAL</div>
      <nav class="nav-menu">
        ${["home", "library", "wishlist", "friends"].map(navItem).join("\n        ")}
      </nav>

      <div class="side-label second-label">PERSONAL</div>
      <nav class="nav-menu">
        ${["profile", "settings"].map(navItem).join("\n        ")}
      </nav>

      <div class="sidebar-bottom">
        <div class="user-mini">
          <div class="avatar" id="sidebarAvatar">N</div>
          <div>
            <strong id="sidebarUser">Mi cuenta</strong>
          </div>
        </div>
      </div>
    `,

    topbar: `
      <button class="mobile-menu" id="mobileMenu" aria-label="Abrir menú">☰</button>
      <div class="breadcrumb" id="breadcrumb">${PAGES[current].name}</div>
      <div class="top-actions">
        <button class="icon-button" title="Notificaciones">♧</button>
        <button class="add-button" id="openAdd">＋ <span>Añadir juego</span></button>
      </div>
    `,

    "add-modal": `
    <div class="wizard-modal">
      <div class="wizard-header">
        <div>
          <h2 id="wizardTitle">Añadir un juego</h2>
        </div>
        <button class="close-button" id="closeAdd" aria-label="Cerrar">×</button>
      </div>
      <div class="wizard-progress" id="wizardProgress"></div>
      <div id="wizardContent"></div>
      <div class="wizard-footer">
        <button class="secondary-button" id="wizardBack">Volver</button>
        <button class="add-button" id="wizardNext">Siguiente →</button>
      </div>
    </div>
    `,

    "auth-screen": `
    <div class="auth-card">
      <div class="auth-brand"><span class="auth-brand-icon">N</span><span>NAMELESS</span></div>
      <div class="auth-heading">
        <h1 id="authHeading">Iniciar sesión</h1>
        <p id="authSubheading">Ingresá a tu cuenta para continuar.</p>
      </div>
      <div class="auth-tabs" id="authTabs" role="tablist" aria-label="Acceso">
        <button class="auth-tab active" id="loginTab" type="button" role="tab" aria-selected="true">Iniciar sesión</button>
        <button class="auth-tab" id="signupTab" type="button" role="tab" aria-selected="false">Crear cuenta</button>
      </div>
      <form id="authForm" class="auth-form">
        <div class="auth-group" id="authUsernameWrap" hidden>
          <label for="authUsername">Nombre de usuario</label>
          <input id="authUsername" type="text" autocomplete="username" placeholder="Tu username" minlength="3" maxlength="20">
        </div>
        <div class="auth-group" id="authEmailWrap">
          <label for="authEmail">Correo electrónico</label>
          <input id="authEmail" type="email" autocomplete="email" placeholder="tu@correo.com" required>
        </div>
        <div class="auth-group" id="authPasswordWrap">
          <label for="authPassword">Contraseña</label>
          <input id="authPassword" type="password" autocomplete="current-password" placeholder="Tu contraseña" minlength="6" required>
        </div>
        <div class="auth-confirm-wrap" id="authConfirmWrap" hidden>
          <label for="authConfirmPassword">Repetir contraseña</label>
          <input id="authConfirmPassword" type="password" autocomplete="new-password" placeholder="Repetí tu contraseña" minlength="6">
        </div>
        <button class="auth-submit" id="authSubmit" type="submit">Entrar</button>
      </form>
      <button class="auth-forgot" id="forgotPassword" type="button">Olvidé mi contraseña</button>
      <button class="auth-forgot" id="authSignOut" type="button" hidden>Usar otra cuenta</button>
      <p class="auth-feedback" id="authFeedback" role="status" aria-live="polite"></p>
      <div class="auth-alt" id="authAlt">
        <div class="auth-alt-label"><span>o</span></div>
        <button class="auth-discord" id="discordButton" type="button">
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path fill="currentColor" d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z"/></svg>
          <span>Continuar con Discord</span>
        </button>
      </div>
      <p class="auth-footnote">Tu cuenta se gestiona de forma segura mediante Supabase.</p>
    </div>
    `
  };

  document.querySelectorAll("[data-component]").forEach(slot => {
    const html = components[slot.dataset.component];
    if (html) slot.innerHTML = html;
  });

  // Menú lateral en pantallas chicas
  document.getElementById("mobileMenu").addEventListener("click", () => {
    document.querySelector(".sidebar").classList.toggle("mobile-open");
  });
})();
