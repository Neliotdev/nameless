// ==========================================
// NAMELESS — Autenticación y cuenta
// Correo + contraseña, Discord como alternativa y username obligatorio.
// El username se guarda en los datos de la cuenta (user_metadata.username).
// ==========================================

(() => {
  // 3 a 20 caracteres: letras, números, punto, guion y guion bajo. Sin espacios.
  const USERNAME_RULE = /^[\p{L}\p{N}_.-]{3,20}$/u;

  const screen = document.getElementById("authScreen");
  const app = document.querySelector(".app");
  const form = document.getElementById("authForm");
  const usernameInput = document.getElementById("authUsername");
  const emailInput = document.getElementById("authEmail");
  const passwordInput = document.getElementById("authPassword");
  const confirmInput = document.getElementById("authConfirmPassword");
  const usernameWrap = document.getElementById("authUsernameWrap");
  const emailWrap = document.getElementById("authEmailWrap");
  const passwordWrap = document.getElementById("authPasswordWrap");
  const confirmWrap = document.getElementById("authConfirmWrap");
  const feedback = document.getElementById("authFeedback");
  const submit = document.getElementById("authSubmit");
  const tabs = document.getElementById("authTabs");
  const loginTab = document.getElementById("loginTab");
  const signupTab = document.getElementById("signupTab");
  const forgotButton = document.getElementById("forgotPassword");
  const switchAccountButton = document.getElementById("authSignOut");
  const altBlock = document.getElementById("authAlt");
  const discordButton = document.getElementById("discordButton");

  // login | signup | recovery | username
  let mode = "login";
  let client = null;
  let currentUser = null;
  const listeners = [];
  let presenceChannel = null;
  let presenceUserId = null;
  const realtimeListeners = new Set();
  let presenceSnapshot = {};

  function notifyRealtime(payload) { realtimeListeners.forEach(callback => { try { callback(payload); } catch (error) { console.warn("Social realtime listener:", error); } }); }

  window.addEventListener("pagehide", () => { try { presenceChannel?.untrack(); } catch {} });
  window.addEventListener("pageshow", event => {
    if (event.persisted && currentUser && presenceChannel) {
      const chosen = localStorage.getItem("cataloguito-presence") || "online";
      presenceChannel.track({ user_id: currentUser.id, presence: chosen, online_at: new Date().toISOString() }).catch(() => {});
    }
  });

  async function startPresence(user) {
    if (!client || !user?.id || presenceUserId === user.id && presenceChannel) return;
    if (presenceChannel) { try { await client.removeChannel(presenceChannel); } catch {} }
    presenceUserId = user.id;
    presenceSnapshot = {};
    presenceChannel = client.channel("cataloguito-presence", { config: { presence: { key: user.id } } });
    presenceChannel.on("presence", { event: "sync" }, () => {
      const state = presenceChannel.presenceState();
      const next = {};
      Object.entries(state).forEach(([key, entries]) => {
        const latest = entries?.[entries.length - 1] || {};
        next[key] = ["online", "offline", "dnd"].includes(latest.presence) ? latest.presence : "online";
      });
      presenceSnapshot = next;
      notifyRealtime({ type: "presence", presence: next });
    });
    ["profiles", "friendships", "activity_events", "conversations", "conversation_members", "chat_messages"].forEach(table => {
      presenceChannel.on("postgres_changes", { event: "*", schema: "public", table }, payload => notifyRealtime({ type: table, payload }));
    });
    presenceChannel.subscribe(async status => {
      if (status === "SUBSCRIBED" && currentUser?.id === user.id) {
        const chosen = localStorage.getItem("cataloguito-presence") || "online";
        await presenceChannel.track({ user_id: user.id, presence: chosen === "dnd" ? "dnd" : chosen === "offline" ? "offline" : "online", online_at: new Date().toISOString() });
      }
    });
  }

  // ---------- utilidades ----------

  function message(text, type = "info") {
    feedback.textContent = text;
    feedback.dataset.type = type;
  }

  function redirectUrl() {
    return `${window.location.origin}${window.location.pathname}`;
  }

  function validateUsername(value) {
    const name = String(value ?? "").trim();
    if (!name) return "Elegí un username.";
    if (name.length < 3 || name.length > 20) return "El username debe tener entre 3 y 20 caracteres.";
    if (!USERNAME_RULE.test(name)) return "Usá solo letras, números, puntos, guiones y guiones bajos (sin espacios).";
    return "";
  }

  function getUsername(user) {
    return String(user?.user_metadata?.username ?? "").trim();
  }

  function initials(name) {
    return ((name || "N").trim()[0] || "N").toUpperCase();
  }

  function providerLabel(user) {
    return user?.app_metadata?.provider === "discord" ? "Discord" : "Correo electrónico";
  }

  // Sugerencia para quien entra con Discord por primera vez (igual tiene que confirmarla).
  function suggestUsername(user) {
    const meta = user?.user_metadata || {};
    const base = meta.user_name || meta.preferred_username || meta.full_name || meta.name || "";
    const clean = String(base).trim().replace(/\s+/g, "_").replace(/[^\p{L}\p{N}_.-]/gu, "").slice(0, 20);
    return clean.length >= 3 ? clean : "";
  }

  function submitLabel() {
    if (mode === "recovery") return "Guardar contraseña";
    if (mode === "username") return "Guardar username";
    return mode === "signup" ? "Crear cuenta" : "Entrar";
  }

  // ---------- modos de la pantalla ----------

  function setMode(nextMode) {
    mode = nextMode;
    const login = mode === "login";
    const signup = mode === "signup";
    const recovery = mode === "recovery";
    const usernameStep = mode === "username";

    loginTab.classList.toggle("active", login);
    signupTab.classList.toggle("active", signup);
    loginTab.setAttribute("aria-selected", String(login));
    signupTab.setAttribute("aria-selected", String(signup));

    document.getElementById("authHeading").textContent =
      usernameStep ? "Elegí tu username" : recovery ? "Nueva contraseña" : signup ? "Crear cuenta" : "Iniciar sesión";
    document.getElementById("authSubheading").textContent =
      usernameStep ? "Es el nombre que se mostrará en tu perfil."
      : recovery ? "Elegí una nueva contraseña para tu cuenta."
      : signup ? "Registrate para tener tu propio perfil."
      : "Ingresá a tu cuenta para continuar.";
    submit.textContent = submitLabel();

    tabs.hidden = usernameStep;
    usernameWrap.hidden = !(signup || usernameStep);
    emailWrap.hidden = recovery || usernameStep;
    passwordWrap.hidden = usernameStep;
    confirmWrap.hidden = !(signup || recovery);
    forgotButton.hidden = signup || recovery || usernameStep;
    switchAccountButton.hidden = !usernameStep;
    altBlock.hidden = recovery || usernameStep;

    usernameInput.required = signup || usernameStep;
    emailInput.required = !(recovery || usernameStep);
    passwordInput.required = !usernameStep;
    confirmInput.required = signup || recovery;
    passwordInput.autocomplete = signup || recovery ? "new-password" : "current-password";

    message("");
  }

  function showAuth() {
    app.style.display = "none";
    screen.classList.remove("is-hidden");
  }

  function notify() {
    listeners.forEach(callback => callback(currentUser));
  }

  function showApp(user) {
    if (mode === "recovery") return; // no tapar la pantalla de nueva contraseña

    currentUser = user;
    const username = getUsername(user);

    // Cuenta sin username (por ejemplo, recién creada con Discord): hay que elegir uno.
    if (!username) {
      showAuth();
      if (mode !== "username") {
        setMode("username");
        usernameInput.value = suggestUsername(user);
        message("Para continuar, elegí tu username.");
      }
      return;
    }

    if (mode === "username") setMode("login");

    app.classList.remove("auth-locked");
    app.style.display = "";
    screen.classList.add("is-hidden");

    const sidebarUser = document.getElementById("sidebarUser");
    sidebarUser.textContent = username;
    sidebarUser.title = username;
    const sidebarAvatar = document.getElementById("sidebarAvatar");
    const avatarUrl = user?.user_metadata?.avatar_url || "";
    if (sidebarAvatar) {
      sidebarAvatar.replaceChildren();
      if (avatarUrl) {
        const image = document.createElement("img");
        image.src = avatarUrl;
        image.alt = "";
        image.onerror = () => { sidebarAvatar.textContent = initials(username); };
        sidebarAvatar.append(image);
      } else sidebarAvatar.textContent = initials(username);
    }

    notify();
    startPresence(user).catch(error => console.warn("No se pudo iniciar presencia en tiempo real", error));
    window.NamelessCatalogSync?.(user);
  }

  // ---------- acciones ----------

  async function updateUsername(raw) {
    const problem = validateUsername(raw);
    if (problem) throw new Error(problem);
    const clean = String(raw).trim();
    if (client && currentUser) {
      const { data: matches, error: lookupError } = await client.from("profiles").select("user_id").ilike("username", clean.replace(/[_%]/g, "\\$&")).neq("user_id", currentUser.id).limit(1);
      if (lookupError) throw lookupError;
      if (matches?.length) throw new Error("Ese username ya está en uso. Elegí otro.");
    }

    const { data, error } = await client.auth.updateUser({ data: { username: clean } });
    if (error) throw error;

    showApp(data.user);
    return data.user;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!client) return;

    const currentMode = mode;
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    const username = usernameInput.value.trim();

    submit.disabled = true;
    submit.textContent =
      currentMode === "signup" ? "Creando cuenta..."
      : currentMode === "login" ? "Ingresando..."
      : "Guardando...";
    message("");

    try {
      if (currentMode === "username") {
        await updateUsername(username);
        return;
      }

      if (currentMode === "signup" || currentMode === "recovery") {
        if (currentMode === "signup") {
          const problem = validateUsername(username);
          if (problem) { message(problem, "error"); return; }
        }

        if (password !== confirmInput.value) {
          message("Las contraseñas no coinciden.", "error");
          return;
        }

        if (currentMode === "recovery") {
          const { error } = await client.auth.updateUser({ password });
          if (error) throw error;
          await client.auth.signOut();
          setMode("login");
          message("Contraseña actualizada. Ya podés ingresar.", "success");
        } else {
          const { data, error } = await client.auth.signUp({
            email,
            password,
            options: {
              data: { username },
              emailRedirectTo: redirectUrl()
            }
          });
          if (error) throw error;
          if (data.session) {
            message("Cuenta creada. Ya podés usar Nameless.", "success");
          } else {
            setMode("login");
            emailInput.value = email;
            message("Cuenta creada. Revisá tu correo para confirmar la dirección antes de iniciar sesión.", "success");
          }
        }
      } else {
        const { error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (error) {
      const detail = String(error?.message || "");
      message(/duplicate key|profiles_username_lower_unique|unique constraint/i.test(detail) ? "Ese username ya está en uso. Elegí otro." : (detail || "No se pudo completar la operación."), "error");
    } finally {
      submit.disabled = false;
      submit.textContent = submitLabel();
    }
  }

  async function signInWithDiscord() {
    if (!client) return;
    discordButton.disabled = true;
    message("");

    try {
      const { error } = await client.auth.signInWithOAuth({
        provider: "discord",
        options: { redirectTo: redirectUrl() }
      });
      if (error) throw error; // si sale bien, el navegador viaja a Discord
    } catch (error) {
      message(error?.message || "No se pudo iniciar sesión con Discord.", "error");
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
      const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: redirectUrl() });
      if (error) throw error;
      message("Si existe una cuenta con ese correo, vas a recibir un enlace para restablecer la contraseña.", "success");
    } catch (error) {
      message(error?.message || "No se pudo enviar el correo.", "error");
    } finally {
      forgotButton.disabled = false;
    }
  }

  function signOut() {
    return client ? client.auth.signOut() : Promise.resolve({ error: new Error("Sin conexión con el servicio de cuentas.") });
  }

  // Lee la sesión guardada en el navegador para no mostrar la pantalla de acceso
  // un instante cada vez que se cambia de página.
  function readCachedUser() {
    try {
      const ref = new URL(SUPABASE_URL).hostname.split(".")[0];
      const raw = localStorage.getItem(`sb-${ref}-auth-token`);
      return raw ? (JSON.parse(raw)?.user || null) : null;
    } catch {
      return null;
    }
  }

  // ---------- inicio ----------

  function init() {
    if (!window.supabase?.createClient) {
      showAuth();
      message("No se pudo cargar el servicio de autenticación. Revisá tu conexión.", "error");
      return;
    }

    client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });

    form.addEventListener("submit", handleSubmit);
    loginTab.addEventListener("click", () => setMode("login"));
    signupTab.addEventListener("click", () => setMode("signup"));
    forgotButton.addEventListener("click", resetPassword);
    discordButton.addEventListener("click", signInWithDiscord);
    switchAccountButton.addEventListener("click", signOut);

    const cached = readCachedUser();
    if (cached) showApp(cached);
    else showAuth();

    client.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        showAuth();
        setMode("recovery");
        message("Ingresaste desde el enlace de recuperación.", "success");
        return;
      }
      if (session?.user) {
        showApp(session.user);
      } else {
        currentUser = null;
        presenceUserId = null; presenceSnapshot = {};
        if (presenceChannel) { client.removeChannel(presenceChannel); presenceChannel = null; }
        if (mode === "username") setMode("login");
        showAuth();
      }
    });

    client.auth.getSession().then(({ data, error }) => {
      if (error) message("No se pudo comprobar la sesión. Intentá recargar la página.", "error");
      if (data?.session?.user) showApp(data.session.user);
      else showAuth();
    });
  }

  // Lo que usan otras páginas (por ejemplo, el perfil).
  window.NamelessAuth = {
    onUser(callback) {
      listeners.push(callback);
      if (currentUser && getUsername(currentUser)) callback(currentUser);
      return () => {
        const index = listeners.indexOf(callback);
        if (index !== -1) listeners.splice(index, 1);
      };
    },
    getUsername,
    providerLabel,
    getCurrentUser() { return currentUser; },
    validateUsername,
    updateUsername,
    async updateAvatar(file) {
      if (!client || !currentUser) throw new Error("Iniciá sesión para cambiar tu foto.");
      if (!(file instanceof File)) throw new Error("Seleccioná una imagen válida.");
      if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error("Usá una imagen JPG, PNG o WebP.");
      if (file.size > 5 * 1024 * 1024) throw new Error("La imagen no puede superar los 5 MB.");
      const path = `${currentUser.id}/avatar`;
      const { error: uploadError } = await client.storage.from("avatars").upload(path, file, {
        upsert: true, contentType: file.type, cacheControl: "3600"
      });
      if (uploadError) throw uploadError;
      const { data } = client.storage.from("avatars").getPublicUrl(path);
      const avatarUrl = `${data.publicUrl}?v=${Date.now()}`;
      const { data: updated, error: updateError } = await client.auth.updateUser({ data: { avatar_url: avatarUrl } });
      if (updateError) throw updateError;
      showApp(updated.user);
      return updated.user;
    },
    signOut,
    async getAccessToken() {
      if (!client) return null;
      const { data } = await client.auth.getSession();
      return data?.session?.access_token || null;
    },
    async loadCatalog() {
      if (!client || !currentUser) throw new Error("Iniciá sesión para cargar tu colección.");
      const { data, error } = await client.from("user_catalogs").select("library,wishlist,activities").eq("user_id", currentUser.id).maybeSingle();
      if (error) throw error;
      return data || null;
    },
    async saveCatalog(catalog) {
      if (!client || !currentUser) throw new Error("Iniciá sesión para guardar tu colección.");
      const nextLibrary = catalog.library || [];
      const { data: previous, error: readError } = await client.from("user_catalogs").select("library").eq("user_id", currentUser.id).maybeSingle();
      if (readError) throw readError;
      const oldGames = new Map((previous?.library || []).map(game => [String(game.id ?? game.name), game]));
      const events = [];
      if (previous) nextLibrary.forEach(game => {
        const old = oldGames.get(String(game.id ?? game.name));
        const gameName = String(game.name || game.title || "Juego");
        if ((!old || old.status !== "completed") && game.status === "completed") events.push({ user_id: currentUser.id, event_type: "completed", game_name: gameName });
        if ((!old || !old.platinumDone) && game.platinumDone) events.push({ user_id: currentUser.id, event_type: "platinum", game_name: gameName });
        const oldRating = !old || old.rating === "" || old.rating == null ? null : Number(old.rating);
        const newRating = game.rating === "" || game.rating == null ? null : Number(game.rating);
        if (newRating !== null && Number.isFinite(newRating) && newRating !== oldRating) events.push({ user_id: currentUser.id, event_type: "rating", game_name: gameName, rating: newRating });
      });
      const { error } = await client.from("user_catalogs").upsert({ user_id: currentUser.id, library: nextLibrary, wishlist: catalog.wishlist || [], activities: catalog.activities || [], updated_at: new Date().toISOString() }, { onConflict: "user_id" });
      if (error) throw error;
      if (events.length) { const { error: activityError } = await client.from("activity_events").insert(events); if (activityError) console.warn("No se pudo publicar la actividad social", activityError); }
    },
    async searchProfiles(username) {
      if (!client || !currentUser) throw new Error("Iniciá sesión para buscar personas.");
      const term = String(username || "").trim().replace(/^@/, "");
      if (term.length < 3) return [];
      const { data, error } = await client.from("profiles").select("user_id,username,avatar_url,presence").ilike("username", term.replace(/[_%]/g, "\\$&")).neq("user_id", currentUser.id).limit(8);
      if (error) throw error; return data || [];
    },
    async listSocial() {
      if (!client || !currentUser) throw new Error("Iniciá sesión para ver tus amigos.");
      const { data, error } = await client.from("friendships").select("id,user_a,user_b,requester_id,status,blocked_by,created_at").or(`user_a.eq.${currentUser.id},user_b.eq.${currentUser.id}`).order("created_at", { ascending: false });
      if (error) throw error; const rows = data || [];
      const ids = [...new Set(rows.flatMap(row => [row.user_a,row.user_b]).filter(id => id !== currentUser.id))];
      let profiles=[]; if(ids.length){const result=await client.from("profiles").select("user_id,username,avatar_url,presence").in("user_id",ids);if(result.error)throw result.error;profiles=result.data||[];}
      const byId=new Map(profiles.map(profile=>[profile.user_id,profile]));
      return rows.map(row=>({...row,profile:byId.get(row.user_a===currentUser.id?row.user_b:row.user_a)})).filter(row=>row.profile);
    },
    async sendFriendRequest(targetId) {
      if (!client || !currentUser) throw new Error("Iniciá sesión para enviar solicitudes.");
      const ids=[currentUser.id,targetId].sort(); const {error}=await client.from("friendships").insert({user_a:ids[0],user_b:ids[1],requester_id:currentUser.id,status:"pending"}); if(error)throw error;
    },
    async acceptFriendRequest(friendshipId) { const {error}=await client.from("friendships").update({status:"accepted"}).eq("id",friendshipId);if(error)throw error; },
    async removeFriend(friendshipId) { const {error}=await client.from("friendships").delete().eq("id",friendshipId);if(error)throw error; },
    async blockFriend(friendshipId) { const {error}=await client.from("friendships").update({status:"blocked",blocked_by:currentUser.id}).eq("id",friendshipId);if(error)throw error; },
    async getFriendCatalog(friendId) { const {data,error}=await client.from("user_catalogs").select("library,wishlist").eq("user_id",friendId).maybeSingle();if(error)throw error;return data||{library:[],wishlist:[]}; },
    async setPresence(value) {
      if (!client || !currentUser) return;
      const allowed = ["online", "offline", "dnd"].includes(value) ? value : "online";
      if (presenceChannel) await presenceChannel.track({ user_id: currentUser.id, presence: allowed, online_at: new Date().toISOString() });
    },
    getPresenceSnapshot() { return { ...presenceSnapshot }; },
    subscribeRealtime(callback) { realtimeListeners.add(callback); return () => realtimeListeners.delete(callback); },
    async listFriendActivity(limit = 60) {
      const { data, error } = await client.from("activity_events").select("id,user_id,event_type,game_name,rating,created_at").order("created_at", { ascending: false }).limit(limit);
      if (error) throw error;
      const rows = data || []; const ids = [...new Set(rows.map(row => row.user_id))];
      let profiles = []; if (ids.length) { const result = await client.from("profiles").select("user_id,username,avatar_url").in("user_id", ids); if (result.error) throw result.error; profiles = result.data || []; }
      const byId = new Map(profiles.map(profile => [profile.user_id, profile]));
      return rows.map(row => ({ ...row, profile: byId.get(row.user_id) })).filter(row => row.profile);
    },
    async listConversations() {
      const { data: memberships, error } = await client.from("conversation_members").select("conversation_id").eq("user_id", currentUser.id);
      if (error) throw error;
      const ids = [...new Set((memberships || []).map(row => row.conversation_id))]; if (!ids.length) return [];
      const { data: conversations, error: convError } = await client.from("conversations").select("id,kind,title,created_by,updated_at").in("id", ids).order("updated_at", { ascending: false });
      if (convError) throw convError;
      const { data: members, error: memberError } = await client.from("conversation_members").select("conversation_id,user_id").in("conversation_id", ids);
      if (memberError) throw memberError;
      const userIds = [...new Set((members || []).map(row => row.user_id))];
      let profiles = []; if (userIds.length) { const result = await client.from("profiles").select("user_id,username,avatar_url").in("user_id", userIds); if (result.error) throw result.error; profiles = result.data || []; }
      const byId = new Map(profiles.map(profile => [profile.user_id, profile]));
      const { data: messages, error: msgError } = await client.from("chat_messages").select("conversation_id,body,sender_id,created_at").in("conversation_id", ids).order("created_at", { ascending: false }).limit(100);
      if (msgError) throw msgError;
      return (conversations || []).map(conversation => ({ ...conversation, members: (members || []).filter(m => m.conversation_id === conversation.id).map(m => byId.get(m.user_id)).filter(Boolean), lastMessage: (messages || []).find(m => m.conversation_id === conversation.id) || null }));
    },
    async createDirectConversation(friendId) {
      const { data: mine, error } = await client.from("conversation_members").select("conversation_id").eq("user_id", currentUser.id); if (error) throw error;
      const ids = (mine || []).map(row => row.conversation_id);
      if (ids.length) {
        const { data: shared, error: sharedError } = await client.from("conversation_members").select("conversation_id").eq("user_id", friendId).in("conversation_id", ids); if (sharedError) throw sharedError;
        const sharedIds = (shared || []).map(row => row.conversation_id);
        if (sharedIds.length) { const { data: existing, error: findError } = await client.from("conversations").select("id").in("id", sharedIds).eq("kind", "direct").limit(1).maybeSingle(); if (findError) throw findError; if (existing) return existing.id; }
      }
      const { data: conversation, error: createError } = await client.from("conversations").insert({ kind: "direct", created_by: currentUser.id }).select("id").single(); if (createError) throw createError;
      const { error: membersError } = await client.from("conversation_members").insert([{ conversation_id: conversation.id, user_id: currentUser.id }, { conversation_id: conversation.id, user_id: friendId }]); if (membersError) throw membersError;
      return conversation.id;
    },
    async createGroupConversation(title, friendIds) {
      const { data: conversation, error } = await client.from("conversations").insert({ kind: "group", title: String(title || "").trim().slice(0, 60) || "Grupo", created_by: currentUser.id }).select("id").single(); if (error) throw error;
      const ids = [...new Set([currentUser.id, ...friendIds])];
      const { error: membersError } = await client.from("conversation_members").insert(ids.map(user_id => ({ conversation_id: conversation.id, user_id }))); if (membersError) throw membersError;
      return conversation.id;
    },
    async listMessages(conversationId, limit = 100) {
      const { data, error } = await client.from("chat_messages").select("id,conversation_id,sender_id,body,created_at").eq("conversation_id", conversationId).order("created_at", { ascending: false }).limit(limit); if (error) throw error;
      const ordered = (data || []).reverse();
      const ids = [...new Set(ordered.map(row => row.sender_id))]; let profiles = []; if (ids.length) { const result = await client.from("profiles").select("user_id,username,avatar_url").in("user_id", ids); if (result.error) throw result.error; profiles = result.data || []; }
      const byId = new Map(profiles.map(profile => [profile.user_id, profile])); return ordered.map(row => ({ ...row, profile: byId.get(row.sender_id) }));
    },
    async sendMessage(conversationId, body) {
      const text = String(body || "").trim(); if (!text) return;
      const { error } = await client.from("chat_messages").insert({ conversation_id: conversationId, sender_id: currentUser.id, body: text.slice(0, 4000) }); if (error) throw error;
      await client.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId);
    }
  };

  setMode("login");
  init();
})();
