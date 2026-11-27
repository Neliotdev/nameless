// ==========================================
// NAMELESS — Autenticación y nombre de usuario
// ==========================================

(() => {
  const PROJECT_URL = "https://acttrendpzwvpkmesmcg.supabase.co";
  const PUBLISHABLE_KEY = "sb_publishable_g3hIA0YBcFVv0--RAWCpmw_GgY0KQ9O";
  const screen = document.getElementById("authScreen");
  const app = document.querySelector(".app");
  const form = document.getElementById("authForm");
  const emailInput = document.getElementById("authEmail");
  const passwordInput = document.getElementById("authPassword");
  const usernameInput = document.getElementById("authUsername");
  const usernameWrap = document.getElementById("authUsernameWrap");
  const confirmInput = document.getElementById("authConfirmPassword");
  const confirmWrap = document.getElementById("authConfirmWrap");
  const feedback = document.getElementById("authFeedback");
  const submit = document.getElementById("authSubmit");
  const loginTab = document.getElementById("loginTab");
  const signupTab = document.getElementById("signupTab");
  const forgotButton = document.getElementById("forgotPassword");
  const discordButton = document.getElementById("discordLogin");
  const profileUsername = document.getElementById("profileUsername");
  const saveUsernameButton = document.getElementById("saveUsername");
  const usernameFeedback = document.getElementById("usernameFeedback");
  let mode = "login";
  let client = null;
  let currentUser = null;

  const homeUrl = () => new URL("index.html", window.location.href).toString();
  const usernamePattern = /^[a-zA-Z0-9_.]{3,20}$/;

  function message(text, type = "info") {
    feedback.textContent = text;
    feedback.dataset.type = type;
  }

  function setMode(nextMode) {
    mode = nextMode;
    const signup = mode === "signup";
    const recovery = mode === "recovery";
    loginTab.classList.toggle("active", !signup && !recovery);
    signupTab.classList.toggle("active", signup);
    loginTab.setAttribute("aria-selected", String(!signup && !recovery));
    signupTab.setAttribute("aria-selected", String(signup));
    document.getElementById("authHeading").textContent = recovery ? "Nueva contraseña" : signup ? "Crear cuenta" : "Iniciar sesión";
    document.getElementById("authSubheading").textContent = recovery
      ? "Elegí una nueva contraseña para tu cuenta."
      : signup ? "Elegí tu nombre de usuario y creá tu cuenta." : "Ingresá a tu cuenta para continuar.";
    submit.textContent = recovery ? "Guardar contraseña" : signup ? "Crear cuenta" : "Entrar";
    usernameWrap.hidden = !signup;
    usernameInput.required = signup;
    confirmWrap.hidden = !signup && !recovery;
    confirmInput.required = signup || recovery;
    forgotButton.hidden = signup || recovery;
    discordButton.hidden = recovery;
    passwordInput.autocomplete = signup || recovery ? "new-password" : "current-password";
    message("");
  }

  function cleanUsername(value) {
    return String(value || "").trim().replace(/^@+/, "");
  }

  function getUsername(user) {
    const metadata = user?.user_metadata || {};
    const candidate = metadata.username || metadata.user_name || metadata.preferred_username;
    const cleaned = cleanUsername(candidate);
    return usernamePattern.test(cleaned) ? cleaned : "Jugador";
  }

  function setUsernameFeedback(text, type = "info") {
    usernameFeedback.textContent = text;
    usernameFeedback.dataset.type = type;
  }

  function showApp(user) {
    currentUser = user;
    const username = getUsername(user);
    const initial = (username[0] || "N").toUpperCase();
    app.classList.remove("auth-locked");
    app.style.display = "";
    screen.classList.add("is-hidden");
    document.getElementById("sidebarAvatar").textContent = initial;
    document.getElementById("sidebarUser").textContent = username;
    document.getElementById("accountAvatar").textContent = initial;
    document.getElementById("accountTitle").textContent = username;
    document.getElementById("accountEmail").textContent = user.email || "Cuenta vinculada";
    document.getElementById("accountStatus").textContent = "Conectado";
    document.getElementById("accountProvider").textContent = user.app_metadata?.provider === "discord" ? "Discord" : "Correo electrónico";
    profileUsername.value = username === "Jugador" ? "" : username;
    if (username === "Jugador") setUsernameFeedback("Elegí un nombre de usuario para completar tu perfil.", "info");
    else setUsernameFeedback("Tu nombre de usuario está actualizado.", "success");
  }

  function showAuth() {
    currentUser = null;
    app.style.display = "none";
    screen.classList.remove("is-hidden");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!client) return;
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    const username = cleanUsername(usernameInput.value);
    if (mode === "signup" && !usernamePattern.test(username)) {
      message("El nombre debe tener entre 3 y 20 caracteres y usar solo letras, números, punto o guion bajo.", "error");
      usernameInput.focus();
      return;
    }
    submit.disabled = true;
    submit.textContent = mode === "signup" ? "Creando cuenta..." : mode === "recovery" ? "Guardando..." : "Ingresando...";
    message("");
    try {
      if (mode === "signup" || mode === "recovery") {
        if (password !== confirmInput.value) {
          message("Las contraseñas no coinciden.", "error");
          return;
        }
        if (mode === "recovery") {
          const { error } = await client.auth.updateUser({ password });
          if (error) throw error;
          message("Contraseña actualizada. Ya podés ingresar.", "success");
          await client.auth.signOut();
          setMode("login");
        } else {
          const { data, error } = await client.auth.signUp({
            email, password,
            options: { emailRedirectTo: homeUrl(), data: { username } }
          });
          if (error) throw error;
          if (data.session) {
            message("Cuenta creada. Ya podés usar Nameless.", "success");
          } else {
            message("Cuenta creada. Revisá tu correo para confirmar la dirección antes de iniciar sesión.", "success");
            setMode("login");
            emailInput.value = email;
          }
        }
      } else {
        const { error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (error) {
      message(error?.message || "No se pudo completar la operación.", "error");
    } finally {
      submit.disabled = false;
      submit.textContent = mode === "signup" ? "Crear cuenta" : mode === "recovery" ? "Guardar contraseña" : "Entrar";
    }
  }

  async function signInWithDiscord() {
    if (!client) return;
    discordButton.disabled = true;
    message("Conectando con Discord...");
    try {
      const { error } = await client.auth.signInWithOAuth({
        provider: "discord",
        options: { redirectTo: homeUrl(), scopes: "identify email" }
      });
      if (error) throw error;
    } catch (error) {
      message(error?.message || "No se pudo iniciar sesión con Discord. Revisá que Discord esté habilitado en Supabase.", "error");
      discordButton.disabled = false;
    }
  }

  async function resetPassword() {
    if (!client) return;
    const email = emailInput.value.trim();
    if (!email) {
      message("Escribí tu correo electrónico y volvé a tocar esta opción.", "error");
      emailInput.focus();
      return;
    }
    forgotButton.disabled = true;
    try {
      const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: homeUrl() });
      if (error) throw error;
      message("Si existe una cuenta con ese correo, vas a recibir un enlace para restablecer la contraseña.", "success");
    } catch (error) {
      message(error?.message || "No se pudo enviar el correo.", "error");
    } finally {
      forgotButton.disabled = false;
    }
  }

  async function saveUsername() {
    if (!client || !currentUser) return;
    const username = cleanUsername(profileUsername.value);
    if (!usernamePattern.test(username)) {
      setUsernameFeedback("Usá entre 3 y 20 caracteres: letras, números, punto o guion bajo.", "error");
      profileUsername.focus();
      return;
    }
    saveUsernameButton.disabled = true;
    setUsernameFeedback("Guardando...");
    try {
      const { data, error } = await client.auth.updateUser({ data: { username } });
      if (error) throw error;
      currentUser = data.user || currentUser;
      showApp(currentUser);
      setUsernameFeedback("Nombre de usuario actualizado.", "success");
    } catch (error) {
      setUsernameFeedback(error?.message || "No se pudo guardar el nombre de usuario.", "error");
    } finally {
      saveUsernameButton.disabled = false;
    }
  }

  async function signOut() {
    if (!client) return;
    const button = document.getElementById("profileSignOut");
    button.disabled = true;
    const { error } = await client.auth.signOut();
    if (error) {
      button.disabled = false;
      if (typeof toast === "function") toast("No se pudo cerrar la sesión.");
    }
  }

  function init() {
    if (!window.supabase?.createClient) {
      showAuth();
      message("No se pudo cargar el servicio de autenticación. Revisá tu conexión.", "error");
      return;
    }
    client = window.supabase.createClient(PROJECT_URL, PUBLISHABLE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    app.style.display = "none";
    form.addEventListener("submit", handleSubmit);
    loginTab.addEventListener("click", () => setMode("login"));
    signupTab.addEventListener("click", () => setMode("signup"));
    forgotButton.addEventListener("click", resetPassword);
    discordButton.addEventListener("click", signInWithDiscord);
    saveUsernameButton.addEventListener("click", saveUsername);
    document.getElementById("profileSignOut").addEventListener("click", signOut);

    client.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        showAuth();
        setMode("recovery");
        message("Ingresaste desde el enlace de recuperación.", "success");
        return;
      }
      if (session?.user) showApp(session.user);
      else showAuth();
    });
    client.auth.getSession().then(({ data, error }) => {
      if (error) message("No se pudo comprobar la sesión. Intentá recargar la página.", "error");
      if (data?.session?.user) showApp(data.session.user);
      else showAuth();
    });
  }

  setMode("login");
  init();
})();
