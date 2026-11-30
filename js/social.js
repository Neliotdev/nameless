// CATALOGUITO — Social: amistades, actividad compartida, presencia y chats en tiempo real.
(() => {
  let rows = [];
  let selectedCatalog = { library: [], wishlist: [] };
  let activeFriendView = "library";
  let activeSocialView = "feed";
  let activeRequestsView = "incoming";
  let activeActivityView = "shared";
  let activeCollectionView = "library";
  let activeConversationId = null;
  let conversations = [];
  let realtimeUnsubscribe = null;
  let refreshTimer = null;
  const $ = id => document.getElementById(id);
  const presenceNames = { online: "Conectado", offline: "Desconectado", dnd: "No molestar" };
  const presenceClass = value => ["online", "offline", "dnd"].includes(value) ? value : "offline";
  const currentId = () => window.NamelessAuth?.getCurrentUser()?.id;
  const isSocialPage = () => !!$("page-friends");
  const escape = value => escapeHTML(String(value ?? ""));
  function avatar(profile, size = "") {
    const name = profile?.username || "Usuario";
    const content = profile?.avatar_url ? `<img src="${escape(profile.avatar_url)}" alt="" loading="lazy">` : `<span>${escape(name.slice(0, 1).toUpperCase())}</span>`;
    return `<span class="social-avatar ${size}">${content}<i class="presence-dot ${presenceClass(profile?.presence)}"></i></span>`;
  }
  function empty(message) { return `<div class="empty-panel"><p>${escape(message)}</p></div>`; }
  function relationFor(profileId) { return rows.find(row => row.profile?.user_id === profileId); }
  function withLivePresence(profile) {
    const live = window.NamelessAuth?.getPresenceSnapshot?.() || {};
    return { ...profile, presence: live[profile.user_id] || "offline" };
  }
  function applyLivePresence() { rows = rows.map(row => ({ ...row, profile: withLivePresence(row.profile) })); }
  function renderSearchResults(profiles) {
    const host = $("socialSearchResults"); if (!host) return;
    if (!profiles.length) { host.innerHTML = empty("No encontramos perfiles con ese username."); return; }
    host.innerHTML = profiles.map(raw => {
      const profile = withLivePresence(raw); const relation = relationFor(profile.user_id);
      let action = `<button class="secondary-button" type="button" data-send-request="${profile.user_id}">Enviar solicitud</button>`;
      if (relation?.status === "accepted") action = `<span class="social-state-label">Ya son amigos</span>`;
      else if (relation?.status === "pending") action = `<span class="social-state-label">${relation.requester_id === currentId() ? "Solicitud enviada" : "Te envió una solicitud"}</span>`;
      else if (relation?.status === "blocked") action = `<span class="social-state-label">No disponible</span>`;
      return `<article class="social-result-row">${avatar(profile)}<div class="social-person-copy"><strong>${escape(profile.username)}</strong><small>${presenceNames[presenceClass(profile.presence)]}</small></div>${action}</article>`;
    }).join("");
  }
  function renderRelationshipRow(row, type) {
    const profile = withLivePresence(row.profile);
    const buttons = type === "incoming"
      ? `<button class="add-button" type="button" data-accept-request="${row.id}">Aceptar</button><button class="secondary-button" type="button" data-remove-relation="${row.id}">Rechazar</button>`
      : `<button class="secondary-button" type="button" data-remove-relation="${row.id}">Cancelar</button>`;
    return `<article class="social-result-row">${avatar(profile)}<div class="social-person-copy"><strong>${escape(profile.username)}</strong><small>${type === "incoming" ? "Quiere agregarte" : "Solicitud pendiente"}</small></div><div class="social-row-actions">${buttons}</div></article>`;
  }
  function renderFriendCard(row) {
    const profile = withLivePresence(row.profile);
    return `<button class="social-friend-card" type="button" data-open-friend="${profile.user_id}">${avatar(profile, "large")}<strong>${escape(profile.username)}</strong><small>${presenceNames[presenceClass(profile.presence)]}</small></button>`;
  }
  function renderLists() {
    const userId = currentId();
    const incoming = rows.filter(row => row.status === "pending" && row.requester_id !== userId);
    const outgoing = rows.filter(row => row.status === "pending" && row.requester_id === userId);
    const friends = rows.filter(row => row.status === "accepted");
    const requestRows = activeRequestsView === "incoming" ? incoming : outgoing;
    const requestHost = $("socialRequestsList");
    if (requestHost) requestHost.innerHTML = requestRows.length ? requestRows.map(row => renderRelationshipRow(row, activeRequestsView)).join("") : empty(activeRequestsView === "incoming" ? "No tenés solicitudes recibidas." : "No enviaste solicitudes.");
    document.querySelectorAll("[data-requests-view]").forEach(button => button.classList.toggle("active", button.dataset.requestsView === activeRequestsView));
    if ($("socialIncomingCount")) $("socialIncomingCount").textContent = incoming.length;
    if ($("socialOutgoingCount")) $("socialOutgoingCount").textContent = outgoing.length;
    if ($("socialFriends")) $("socialFriends").innerHTML = friends.length ? friends.map(renderFriendCard).join("") : empty("Todavía no tenés amigos agregados.");
    if ($("socialFriendsCount")) $("socialFriendsCount").textContent = friends.length;
    renderCenterFriends(friends);
    const badge = $("sidebarFriendRequests"); if (badge) { badge.textContent = incoming.length; badge.hidden = !incoming.length; }
  }
  function renderCenterFriends(friends = rows.filter(row => row.status === "accepted")) {
    const host = $("socialCenterFriends"); if (!host) return;
    host.innerHTML = friends.length ? friends.slice(0, 8).map(renderFriendCard).join("") : empty("Todavía no tenés amigos agregados.");
  }
  function renderCenterChats() {
    const host = $("socialCenterChats"); if (!host) return;
    if (!conversations.length) { host.innerHTML = empty("Todavía no tenés conversaciones. Podés iniciar un chat directo o crear un grupo con tus amigos."); return; }
    host.innerHTML = conversations.slice(0, 6).map(conversation => {
      const title = conversationTitle(conversation);
      const last = conversation.lastMessage?.body || "Todavía no hay mensajes";
      const kindLabel = conversation.kind === "group" ? "Mensaje de grupo" : "Mensaje directo";
      const senderId = conversation.lastMessage?.sender_id;
      const sender = conversation.members?.find(member => member.user_id === senderId)?.username;
      const preview = sender ? `${sender}: ${last}` : last;
      const icon = conversation.kind === "group" ? `<span class="social-chat-group-icon">${escape((conversation.title || "G").slice(0,1).toUpperCase())}</span>` : avatar(conversation.members?.find(member => member.user_id !== currentId()) || { username: title, presence: "offline" });
      return `<button class="social-center-chat" type="button" data-open-chat="${conversation.id}">${icon}<span><strong>${escape(title)}</strong><small>${kindLabel}</small><p>${escape(preview)}</p></span></button>`;
    }).join("");
  }
  function renderCenter() { renderCenterFriends(); renderCenterChats(); }
  async function refreshFriends() {
    rows = await window.NamelessAuth.listSocial(); applyLivePresence(); renderLists(); renderCenter();
  }
  function showProfileMenu(userId, anchor) {
    const row = relationFor(userId); if (!row || row.status !== "accepted") return;
    const profile = withLivePresence(row.profile); const menu = $("socialProfileMenu");
    menu.innerHTML = `<div class="social-profile-menu-heading"><div class="social-profile-head">${avatar(profile, "large")}<div><strong>${escape(profile.username)}</strong><small>${presenceNames[presenceClass(profile.presence)]}</small></div></div><button class="social-profile-menu-close" type="button" data-close-social-profile aria-label="Cerrar menú">×</button></div><button type="button" data-view-friend="${userId}">Ver biblioteca y deseados</button><button type="button" data-view-full-profile="${userId}">Ver perfil completo</button><button type="button" data-message-friend="${userId}">Enviar mensaje</button><button type="button" data-remove-friend="${row.id}">Dejar de ser amigos</button><button class="danger" type="button" data-block-friend="${row.id}">Bloquear</button>`;
    menu.hidden = false;
    const rect = anchor.getBoundingClientRect();
    menu.style.left = `${Math.max(12, Math.min(rect.left, innerWidth - 260))}px`;
    menu.style.top = `${Math.min(innerHeight - 240, rect.bottom + 8)}px`;
  }
  function friendGameCard(game, index) {
    const title = game?.name || game?.title || "Juego sin título";
    const cover = game?.customCover || game?.cover || game?.image || "";
    const background = game?.customBackground || ((game?.backgroundProvider === "steamgriddb" || game?.backgroundProvider === "rawg") ? game?.background : "") || "";
    const status = game?.status || "";
    const rating = game?.rating !== undefined && game?.rating !== null && game?.rating !== "" ? Number(game.rating) : null;
    const completed = status === "completed";
    const platinum = !!game?.platinumDone;
    const tone = platinum ? "rank-platinum" : completed ? "rank-completed" : "rank-normal";
    const ratingStyle = rating !== null && Number.isFinite(rating) ? `--rating-color:${ratingColor(rating)}` : "";
    const statusLabel = status === "completed" ? "Completado" : status === "playing" ? "En progreso" : status === "not_started" ? "No iniciado" : "";
    if (localStorage.getItem("cataloguito-library-view")==="list") return `<article class="game-list-row social-shared-game-card ${tone} ${completed ? "is-completed" : ""} ${platinum ? "platinum-achieved" : ""}" data-game-background="${escape(background)}" style="${ratingStyle}"><span class="list-position">${Number(game.position)||index+1}</span><span class="list-cover">${cover?`<img src="${escape(cover)}" alt="" loading="lazy">`:"▧"}</span><strong class="list-name">${escape(title)}</strong><span class="list-rating game-rating">${rating!==null&&Number.isFinite(rating)?`★ ${rating}/10`:"—"}</span><span class="list-platform">${escape(game.platform||"Sin plataforma")}</span><span class="list-status game-status ${escape(status)}">${statusLabel||"—"}</span></article>`;
    return `<article class="game-card social-shared-game-card ${tone} ${completed ? "is-completed" : ""} ${platinum ? "platinum-achieved" : ""} ${rating !== null ? "has-rating" : ""}" data-game-background="${escape(background)}" style="${ratingStyle}">
      <div class="game-cover"><span class="game-position">${Number(game.position) || "–"}</span>${cover ? `<img src="${escape(cover)}" alt="Portada de ${escape(title)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'">` : ""}<div class="cover-placeholder" style="${cover ? "display:none" : "display:grid"}">${escape(title.slice(0, 1).toUpperCase())}</div>${platinum ? `<span class="platinum-mark" title="Platinado">${svgIcon("trophy")}</span>` : ""}</div>
      <div class="game-info"><strong title="${escape(title)}">${escape(title)}</strong><div class="game-meta">${escape(game.platform || "Sin plataforma")}</div>${(statusLabel || (rating !== null && Number.isFinite(rating))) ? `<div class="game-progress-line">${statusLabel ? `<span class="game-status ${escape(status)}">${statusLabel}</span>` : ""}${rating !== null && Number.isFinite(rating) ? `<span class="game-rating" aria-label="Calificación ${rating} de 10"><span>★</span> ${rating}/10</span>` : ""}</div>` : ""}</div>
    </article>`;
  }
  function renderFriendGames() {
    const list = activeFriendView === "wishlist" ? selectedCatalog.wishlist : selectedCatalog.library;
    const host = $("socialFriendGames"); if (!host) return;
    let toggle=host.previousElementSibling;
    if(!toggle?.classList.contains("collection-view-toggle")){toggle=document.createElement("button");toggle.type="button";toggle.className="collection-view-toggle";toggle.dataset.collectionLayoutToggle="";host.insertAdjacentElement("beforebegin",toggle);}
    toggle.textContent=localStorage.getItem("cataloguito-library-view")==="list"?"▦ Vista de tarjetas":"☷ Vista de lista";
    host.classList.toggle("list-view",localStorage.getItem("cataloguito-library-view")==="list");
    host.innerHTML = list?.length ? [...list].sort((a,b)=>(Number(a.position)||999999)-(Number(b.position)||999999)).map(friendGameCard).join("") : empty(activeFriendView === "wishlist" ? "Esta lista de deseados está vacía." : "Esta biblioteca está vacía.");
    let topButton = host.parentElement.querySelector(".social-library-scroll-top");
    if (!topButton) {
      topButton = document.createElement("button"); topButton.type = "button";
      topButton.className = "social-library-scroll-top"; topButton.setAttribute("aria-label", "Volver arriba");
      topButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 14 7-7 7 7M12 7v13"/></svg>';
      topButton.addEventListener("click", () => { const modal = $("socialLibraryModal"); modal?.scrollTo({top:0,behavior:"smooth"}); });
      host.parentElement.appendChild(topButton);
    }
    document.querySelectorAll("[data-friend-view]").forEach(button => button.classList.toggle("active", button.dataset.friendView === activeFriendView));
  }
  async function openFriendLibrary(userId, fullProfile = false) {
    const row = relationFor(userId); if (!row || row.status !== "accepted") return;
    activeFriendView = "library";
    const profile = withLivePresence(row.profile);
    const identity = $("socialLibraryIdentity");
    if (identity) identity.innerHTML = `${avatar(profile, "profile-large")}<div><strong>${escape(profile.username)}</strong><small>${presenceNames[presenceClass(profile.presence)]}</small></div>`;
    $("socialLibraryTitle").textContent = fullProfile ? "Perfil completo" : "Biblioteca y deseados";
    $("socialProfileStats").hidden = !fullProfile;
    $("socialFriendGames").innerHTML = empty("Cargando colección…");
    $("socialLibraryModal").hidden = false;
    $("socialLibraryModal").classList.remove("has-hover-background");
    $("socialLibraryModal").style.removeProperty("--social-hover-image");
    try {
      selectedCatalog = await window.NamelessAuth.getFriendCatalog(userId);
      if (fullProfile) renderFriendStats(selectedCatalog);
      renderFriendGames();
    } catch (error) { console.error(error); $("socialFriendGames").innerHTML = empty("No se pudo cargar esta colección."); }
  }
  function renderFriendStats(catalog) {
    const library = catalog.library || [], wishlist = catalog.wishlist || [];
    const completed = library.filter(game => game.status === "completed").length;
    const platinum = library.filter(game => game.platinumDone).length;
        const host = $("socialProfileStats"); if (!host) return;
    host.innerHTML = `<article><strong>${library.length}</strong><small>Biblioteca</small></article><article><strong>${completed}</strong><small>Completados</small></article><article><strong>${platinum}</strong><small>Platinos</small></article><article><strong>${wishlist.length}</strong><small>Deseados</small></article>`;
  }
  function renderActivity(events) {
    const host = $("socialActivityFeed"); if (!host) return;
    const cutoff=Number(localStorage.getItem("cataloguito-shared-activity-cleared")||0);
    events=events.filter(event=>new Date(event.created_at).getTime()>cutoff);
    if (!events.length) { host.innerHTML = empty("Todavía no hay novedades de tus amigos."); return; }
    host.innerHTML = events.map(event => {
      const profile = withLivePresence(event.profile);
      const game = `<strong class="activity-game-name">${escape(event.game_name)}</strong>`;
      const copy = event.event_type === "completed" ? `completó ${game}` : event.event_type === "platinum" ? `consiguió el platino de ${game}` : `calificó ${game} con <b>${Number(event.rating).toLocaleString("es-AR")}/10</b>`;
      const date = new Date(event.created_at).toLocaleString("es-AR", { dateStyle: "medium", timeStyle: "short" });
      return `<article class="social-activity-item">${avatar(profile)}<div class="social-activity-copy"><p><strong>${escape(profile.username)}</strong> ${copy}</p><small>${escape(date)}</small></div><span class="social-activity-kind ${escape(event.event_type)}">${event.event_type === "completed" ? "✓" : event.event_type === "platinum" ? "♛" : "★"}</span></article>`;
    }).join("");
  }
  async function refreshActivity() {
    const events = await window.NamelessAuth.listFriendActivity(60); renderActivity(events);
  }
  function renderOwnActivity() {
    const host = $("socialActivityFeed"); if (!host) return;
    const items = (typeof activities !== "undefined" && Array.isArray(activities) ? activities : []).filter(item => item.type !== "added" && !/^Agregaste\s+/i.test(String(item.title||"")));
    if (!items.length) { host.innerHTML = empty("Todavía no tenés actividad propia."); return; }
    host.innerHTML = items.slice(0, 30).map(item => {
      const title = String(item.title || "Actividad").replace(/^Agregaste\s+/i,"");
      const rawDate=item.createdAt||item.date;
      const parsed=rawDate?new Date(rawDate):null;
      const date=parsed&&Number.isFinite(parsed.getTime())?parsed.toLocaleString("es-AR",{dateStyle:"medium",timeStyle:"short"}):"Fecha no disponible";
      const gameName=String(item.gameName||"");
      const safeTitle=gameName?escape(title).replace(escape(gameName),`<strong class="activity-game-name">${escape(gameName)}</strong>`):escape(title);
      return `<article class="social-activity-item"><span class="social-activity-own-icon">✧</span><div class="social-activity-copy"><p>${safeTitle}</p><small>${escape(date)}</small></div></article>`;
    }).join("");
  }
  function renderOwnCollection() {
    const host = $("socialOwnCollection"); if (!host) return;
    const list = activeCollectionView === "wishlist" ? (typeof wishlist !== "undefined" ? wishlist : []) : (typeof library !== "undefined" ? library : []);
    const description = $("socialCollectionDescription"); if (description) description.textContent = activeCollectionView === "wishlist" ? "Juegos que querés conseguir." : "Tus juegos guardados.";
    host.innerHTML = "";
    if (!list.length) { host.innerHTML = empty(activeCollectionView === "wishlist" ? "Todavía no tenés juegos deseados." : "Todavía no agregaste juegos a tu biblioteca."); return; }
    renderGrid("socialOwnCollection", list.slice(0, 4), activeCollectionView);
  }
  function setActivityView(view) {
    activeActivityView = view === "own" ? "own" : "shared";
    document.querySelectorAll("[data-activity-view]").forEach(button => button.classList.toggle("active", button.dataset.activityView === activeActivityView));
    const description = $("socialActivityDescription"); if (description) description.textContent = activeActivityView === "own" ? "Tus novedades en Cataloguito." : "Lo que pasa con tus amigos y sus colecciones.";
    if (activeActivityView === "own") renderOwnActivity(); else refreshActivity().catch(error => console.warn("Social activity:", error));
  }
  function setCollectionView(view) {
    activeCollectionView = view === "wishlist" ? "wishlist" : "library";
    document.querySelectorAll("[data-collection-view]").forEach(button => button.classList.toggle("active", button.dataset.collectionView === activeCollectionView));
    const heading = $("socialOwnCollection")?.closest(".social-center-section")?.querySelector("h2");
    if (heading) heading.textContent = activeCollectionView === "wishlist" ? "Deseados" : "Biblioteca";
    renderOwnCollection();
  }
  function conversationTitle(conversation) {
    if (conversation.title) return conversation.title;
    const others = (conversation.members || []).filter(member => member.user_id !== currentId());
    return others.map(member => member.username).join(", ") || "Chat";
  }
  function renderConversations() {
    const host = $("socialChatList"); if (!host) return;
    if (!conversations.length) { host.innerHTML = empty("Todavía no tenés chats. Iniciá una conversación con un amigo."); return; }
    host.innerHTML = conversations.map(conversation => {
      const title = conversationTitle(conversation); const last = conversation.lastMessage?.body || (conversation.kind === "group" ? "Grupo creado" : "Empezá la conversación");
      const peerRaw = conversation.members?.find(member => member.user_id !== currentId());
      const peer = peerRaw ? withLivePresence(peerRaw) : null;
      const icon = conversation.kind === "group" ? `<span class="social-chat-group-icon">${escape((conversation.title || "G").slice(0,1).toUpperCase())}</span>` : avatar(peer || { username: title, presence: "offline" });
      return `<button class="social-chat-row ${activeConversationId === conversation.id ? "active" : ""}" type="button" data-open-chat="${conversation.id}">${icon}<span><strong>${escape(title)}</strong><small>${escape(last)}</small></span></button>`;
    }).join("");
  }
  async function openConversation(id) {
    activeConversationId = id; renderConversations();
    const conversation = conversations.find(item => item.id === id); const host = $("socialChatWindow"); if (!host) return;
    host.classList.add("has-active-chat"); host.closest(".social-chat-layout")?.classList.add("has-active-chat"); host.innerHTML = `<div class="social-chat-messages" id="socialChatMessages">${empty("Cargando mensajes…")}</div><form class="social-chat-compose" id="socialChatMessageForm"><input id="socialChatMessageInput" maxlength="4000" placeholder="Escribí un mensaje…" autocomplete="off" required><button class="add-button" type="submit" aria-label="Enviar mensaje">Enviar</button></form>`;
    const messages = await window.NamelessAuth.listMessages(id);
    if (activeConversationId !== id) return;
    renderMessages(messages, conversation);
    $("socialChatMessageForm")?.addEventListener("submit", async event => {
      event.preventDefault(); const input = $("socialChatMessageInput"); const body = input.value.trim(); if (!body) return;
      input.disabled = true;
      try { await window.NamelessAuth.sendMessage(id, body); input.value = ""; await refreshMessages(id); }
      catch (error) { console.error(error); toast("No se pudo enviar el mensaje."); }
      finally { input.disabled = false; input.focus(); }
    });
  }
  function renderMessages(messages, conversation) {
    const host = $("socialChatMessages"); if (!host) return;
    const title = conversation ? conversationTitle(conversation) : "Conversación";
    host.innerHTML = `<div class="social-chat-heading"><button class="social-chat-back" type="button" data-chat-back aria-label="Volver a conversaciones">‹</button><div><strong>${escape(title)}</strong><small>${conversation?.kind === "group" ? `${conversation.members?.length || 0} integrantes` : "Chat privado"}</small></div></div>` + (messages.length ? messages.map(message => {
      const own = message.sender_id === currentId(); const profile = message.profile || { username: own ? "Vos" : "Usuario" };
      const time = new Date(message.created_at).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" });
      return `<article class="social-message ${own ? "own" : ""}">${!own ? avatar(profile, "tiny") : ""}<div class="social-message-bubble">${!own ? `<small>${escape(profile.username)}</small>` : ""}<p>${escape(message.body).replace(/\n/g,"<br>")}</p><time>${time}</time></div></article>`;
    }).join("") : `<div class="social-chat-placeholder"><span>✉</span><strong>Este chat está vacío</strong><p>Mandá el primer mensaje.</p></div>`);
    host.scrollTop = host.scrollHeight;
  }
  async function refreshMessages(id = activeConversationId) {
    if (!id || id !== activeConversationId) return;
    const messages = await window.NamelessAuth.listMessages(id);
    if (id === activeConversationId) renderMessages(messages, conversations.find(item => item.id === id));
  }
  async function refreshChats() {
    conversations = await window.NamelessAuth.listConversations(); renderConversations(); renderCenterChats();
    if (activeConversationId && conversations.some(item => item.id === activeConversationId)) await refreshMessages(activeConversationId);
    else if (activeConversationId) { activeConversationId = null; $("socialChatWindow")?.classList.remove("has-active-chat"); $("socialChatWindow")?.closest(".social-chat-layout")?.classList.remove("has-active-chat"); $("socialChatWindow").innerHTML = `<div class="social-chat-placeholder"><span>✉</span><strong>Elegí una conversación</strong></div>`; }
  }
  function setView(view) {
    activeSocialView = view === "center" || view === "home" ? "feed" : (["feed", "friends", "chats"].includes(view) ? view : "feed");
    const pageTitle=document.querySelector("#page-friends > .page-title-banner h1");
    const pageKicker=document.querySelector("#page-friends > .page-title-banner .page-kicker");
    const pageSubtitle=document.querySelector("#page-friends > .page-title-banner p");
    if(pageTitle) pageTitle.textContent=activeSocialView==="friends"?"Amigos":activeSocialView==="chats"?"Mensajes":"Inicio";
    if(pageKicker) pageKicker.textContent=activeSocialView==="friends"?"AMISTADES":activeSocialView==="chats"?"CONVERSACIONES":"TU ESPACIO";
    if(pageSubtitle) pageSubtitle.textContent=activeSocialView==="friends"?"Buscá perfiles y gestioná tus solicitudes.":activeSocialView==="chats"?"Tus conversaciones privadas y grupales.":"Tu actividad, amigos y colección en un mismo lugar.";
    document.querySelectorAll("[data-social-panel]").forEach(panel => { panel.hidden = panel.dataset.socialPanel !== activeSocialView; });
    document.querySelectorAll(".social-nav-menu [data-social-view]").forEach(link => { const active = link.dataset.socialView === activeSocialView; link.classList.toggle("active", active); if (active) link.setAttribute("aria-current", "page"); else link.removeAttribute("aria-current"); });
    if (isSocialPage()) {
      refreshFriends().catch(error => { console.warn("Social friends:", error); if (activeSocialView !== "feed") toast("No se pudo cargar la lista de amigos."); });
      if (activeSocialView === "feed") {
        if (activeActivityView === "shared") refreshActivity().catch(error => { console.warn("Social activity:", error); toast("No se pudo cargar la actividad. Revisá la migración Social v2 de Supabase."); });
        else renderOwnActivity();
        renderOwnCollection();
        refreshChats().catch(error => console.warn("Inicio social chats:", error));
      }
      if (activeSocialView === "chats") refreshChats().catch(error => { console.warn("Social chats:", error); toast("No se pudieron cargar los chats. Revisá la migración Social v2 de Supabase."); });
    }
  }
  function openCompose(mode) {
    const host = $("socialComposeFields"); const title = $("socialComposeTitle"); const friends = rows.filter(row => row.status === "accepted").map(row => row.profile);
    if (!friends.length) { toast("Primero agregá amigos para iniciar un chat."); return; }
    title.textContent = mode === "group" ? "Crear grupo" : "Nuevo chat";
    if (mode === "direct") host.innerHTML = `<label class="social-compose-label" for="socialDirectFriend">Elegí un amigo</label><select id="socialDirectFriend" required>${friends.map(friend => `<option value="${friend.user_id}">${escape(friend.username)}</option>`).join("")}</select>`;
    else host.innerHTML = `<label class="social-compose-label" for="socialGroupName">Nombre del grupo</label><input id="socialGroupName" maxlength="60" placeholder="Ej. Noches de coop"><span class="social-compose-label">Invitar amigos</span><div class="social-group-friends">${friends.map(friend => `<label><input type="checkbox" value="${friend.user_id}" name="groupFriend"><span>${avatar(withLivePresence(friend))}<b>${escape(friend.username)}</b></span></label>`).join("")}</div>`;
    $("socialComposeForm").dataset.mode = mode; $("socialComposeModal").hidden = false;
  }
  function init() {
    const page = $("page-friends"); if (!page || page.dataset.initialized === "true") return;
    page.dataset.initialized = "true";
    const libraryModal = $("socialLibraryModal"); if (libraryModal && libraryModal.parentElement !== document.body) document.body.appendChild(libraryModal);
    const composeModal = $("socialComposeModal"); if (composeModal && composeModal.parentElement !== document.body) document.body.appendChild(composeModal);
    $("socialSearchForm")?.addEventListener("submit", async event => {
      event.preventDefault(); const value = $("socialUsername").value.trim();
      if (value.replace(/^@/, "").length < 3) { toast("Escribí al menos 3 caracteres."); return; }
      $("socialSearchResults").innerHTML = empty("Buscando perfiles…");
      try { renderSearchResults(await window.NamelessAuth.searchProfiles(value)); }
      catch (error) { console.error(error); $("socialSearchResults").innerHTML = empty("No se pudo buscar. Revisá la configuración social de Supabase."); }
    });
    page.addEventListener("click", async event => {
      const send = event.target.closest("[data-send-request]"); const accept = event.target.closest("[data-accept-request]"); const remove = event.target.closest("[data-remove-relation]");
      const open = event.target.closest("[data-open-friend]"); const view = event.target.closest("[data-view-friend]"); const message = event.target.closest("[data-message-friend]");
      const fullProfile = event.target.closest("[data-view-full-profile]"); const unfriend = event.target.closest("[data-remove-friend]"); const block = event.target.closest("[data-block-friend]"); const chat = event.target.closest("[data-open-chat]");
      const requestsTab = event.target.closest("[data-requests-view]"); const chatBack = event.target.closest("[data-chat-back]");
      const activityTab = event.target.closest("[data-activity-view]"); const collectionTab = event.target.closest("[data-collection-view]");
      const clearActivity = event.target.closest("#clearSocialActivity");
      const closeProfile = event.target.closest("[data-close-social-profile]");
      if (closeProfile) { $("socialProfileMenu").hidden = true; return; }
      if (clearActivity) {
        if(activeActivityView==="own"){
          if(!Array.isArray(activities)||!activities.length)return;
          if(!confirm("¿Querés limpiar tu actividad propia?"))return;
          activities=[]; saveData(); renderOwnActivity();
        } else {
          if(!confirm("¿Querés ocultar la actividad compartida actual? Las novedades nuevas seguirán apareciendo."))return;
          localStorage.setItem("cataloguito-shared-activity-cleared",String(Date.now()));
          refreshActivity().catch(console.warn);
        }
        toast("Actividad limpiada."); return;
      }
      if (activityTab) { setActivityView(activityTab.dataset.activityView); return; }
      if (collectionTab) { setCollectionView(collectionTab.dataset.collectionView); return; }
      if (chatBack) { activeConversationId = null; $("socialChatWindow")?.classList.remove("has-active-chat"); $("socialChatWindow")?.closest(".social-chat-layout")?.classList.remove("has-active-chat"); renderConversations(); return; }
      if (requestsTab) { activeRequestsView = requestsTab.dataset.requestsView; renderLists(); return; }
      try {
        if (send) { send.disabled = true; await window.NamelessAuth.sendFriendRequest(send.dataset.sendRequest); toast("Solicitud enviada."); await refreshFriends(); const searchInput=$("socialUsername"); if(searchInput) searchInput.value=""; const results=$("socialSearchResults"); if(results) results.innerHTML=""; }
        else if (accept) { await window.NamelessAuth.acceptFriendRequest(accept.dataset.acceptRequest); toast("Ahora son amigos."); await refreshFriends(); }
        else if (remove) { await window.NamelessAuth.removeFriend(remove.dataset.removeRelation); toast("Solicitud cancelada."); await refreshFriends(); }
        else if (open) showProfileMenu(open.dataset.openFriend, open);
        else if (view) { $("socialProfileMenu").hidden = true; await openFriendLibrary(view.dataset.viewFriend, false); }
        else if (fullProfile) { $("socialProfileMenu").hidden = true; await openFriendLibrary(fullProfile.dataset.viewFullProfile, true); }
        else if (message) { $("socialProfileMenu").hidden = true; const id = await window.NamelessAuth.createDirectConversation(message.dataset.messageFriend); history.pushState({ page: "friends", social: "chats" }, "", `?page=friends&social=chats`); setView("chats"); await refreshChats(); await openConversation(id); }
        else if (unfriend) { if (!confirm("¿Querés dejar de ser amigo de este perfil?")) return; await window.NamelessAuth.removeFriend(unfriend.dataset.removeFriend); $("socialProfileMenu").hidden = true; toast("Amistad eliminada."); await refreshFriends(); }
        else if (block) { if (!confirm("¿Querés bloquear este perfil? Ya no podrá enviarte solicitudes ni ver tu colección.")) return; await window.NamelessAuth.blockFriend(block.dataset.blockFriend); $("socialProfileMenu").hidden = true; toast("Perfil bloqueado."); await refreshFriends(); }
        else if (chat) { if (activeSocialView !== "chats") { history.pushState({ page: "friends", social: "chats" }, "", `?page=friends&social=chats`); setView("chats"); await refreshChats(); } await openConversation(chat.dataset.openChat); }
      } catch (error) { console.error(error); toast(error?.message || "No se pudo completar la acción."); }
    });
    document.addEventListener("pointerdown", event => {
      const searchSection = document.querySelector(".social-search-section");
      const searchResults = $("socialSearchResults");
      if (searchResults?.childElementCount && searchSection && !searchSection.contains(event.target)) searchResults.innerHTML = "";
    }, true);
    document.addEventListener("scroll", event => {
      const searchSection = document.querySelector(".social-search-section");
      const searchResults = $("socialSearchResults");
      if (searchResults?.childElementCount && searchSection && !searchSection.contains(event.target)) searchResults.innerHTML = "";
    }, true);
    document.addEventListener("pointerdown", event => {
      const menu = $("socialProfileMenu");
      if (!menu || menu.hidden) return;
      if (menu.contains(event.target) || event.target.closest("[data-open-friend]")) return;
      menu.hidden = true;
    }, true);
    document.addEventListener("scroll", () => { const menu = $("socialProfileMenu"); if (menu && !menu.hidden) menu.hidden = true; }, true);
    document.addEventListener("keydown", event => { if (event.key === "Escape" && $("socialProfileMenu") && !$("socialProfileMenu").hidden) $("socialProfileMenu").hidden = true; });
    $("socialLibraryModal")?.addEventListener("click", event => {
      if (event.target === $("socialLibraryModal") || event.target.closest("#socialLibraryClose")) { $("socialLibraryModal").hidden = true; $("socialLibraryModal").classList.remove("has-hover-background"); $("socialLibraryModal").style.removeProperty("--social-hover-image"); return; }
      const tab = event.target.closest("[data-friend-view]"); if (tab) { activeFriendView = tab.dataset.friendView; renderFriendGames(); }
    });
    $("socialComposeModal")?.addEventListener("click", event => { if (event.target === $("socialComposeModal")) $("socialComposeModal").hidden = true; });
    $("socialComposeClose")?.addEventListener("click", () => { $("socialComposeModal").hidden = true; });
    $("socialComposeCancel")?.addEventListener("click", () => { $("socialComposeModal").hidden = true; });
    $("newDirectChat")?.addEventListener("click", () => openCompose("direct"));
    $("newGroupChat")?.addEventListener("click", () => openCompose("group"));
    $("socialComposeForm")?.addEventListener("submit", async event => {
      event.preventDefault(); const form = event.currentTarget; const mode = form.dataset.mode;
      try {
        let id;
        if (mode === "direct") id = await window.NamelessAuth.createDirectConversation($("socialDirectFriend").value);
        else {
          const selected = [...form.querySelectorAll('input[name="groupFriend"]:checked')].map(input => input.value);
          if (!selected.length) { toast("Elegí al menos un amigo para el grupo."); return; }
          id = await window.NamelessAuth.createGroupConversation($("socialGroupName").value, selected);
        }
        $("socialComposeModal").hidden = true; await refreshChats(); await openConversation(id);
      } catch (error) { console.error(error); toast(error?.message || "No se pudo crear la conversación."); }
    });
    $("socialFriendGames")?.addEventListener("pointerdown", event => {
      const card = event.target.closest(".social-shared-game-card"); if (!card) return;
      const bg = card.dataset.gameBackground;
      if (bg && /^https:\/\//i.test(bg)) {
        const modal = $("socialLibraryModal");
        modal?.style.setProperty("--social-hover-image", `url("${bg.replace(/["\\]/g, "\\$&")}")`);
        modal?.classList.add("has-hover-background");
      }
    });
    $("socialFriendGames")?.addEventListener("pointerover", event => {
      const card = event.target.closest(".social-shared-game-card"); if (!card || (event.relatedTarget && card.contains(event.relatedTarget))) return;
      const bg = card.dataset.gameBackground;
      if (bg && /^https:\/\//i.test(bg)) {
        const modal = $("socialLibraryModal");
        modal?.style.setProperty("--social-hover-image", `url("${bg.replace(/["\\]/g, "\\$&")}")`);
        modal?.classList.add("has-hover-background");
      }
    });
    $("socialFriendGames")?.addEventListener("pointerleave", () => {
      const modal = $("socialLibraryModal");
      modal?.classList.remove("has-hover-background");
      modal?.style.removeProperty("--social-hover-image");
    });
    if (!realtimeUnsubscribe && window.NamelessAuth?.subscribeRealtime) {
      realtimeUnsubscribe = window.NamelessAuth.subscribeRealtime(payload => {
        if (!isSocialPage()) return;
        if (payload.type === "presence") { applyLivePresence(); renderLists(); if (activeSocialView === "chats") renderConversations(); }
        if (payload.type === "profiles") { clearTimeout(refreshTimer); refreshTimer = setTimeout(() => { refreshFriends().catch(console.warn); if (activeSocialView === "feed") { refreshActivity().catch(console.warn); refreshChats().catch(console.warn); } if (activeSocialView === "chats") refreshChats().catch(console.warn); }, 180); }
        if (payload.type === "friendships") { clearTimeout(refreshTimer); refreshTimer = setTimeout(() => { refreshFriends().catch(console.warn); if (activeSocialView === "feed") refreshChats().catch(console.warn); }, 180); }
        if (payload.type === "activity_events" && activeSocialView === "feed" && activeActivityView === "shared") { clearTimeout(refreshTimer); refreshTimer = setTimeout(() => refreshActivity().catch(console.warn), 180); }
        if (["chat_messages", "conversations", "conversation_members"].includes(payload.type) && ["chats", "feed"].includes(activeSocialView)) {
          clearTimeout(refreshTimer); refreshTimer = setTimeout(() => {
            if (payload.type === "chat_messages" && payload.payload?.new?.conversation_id === activeConversationId) refreshMessages(activeConversationId).catch(console.warn);
            refreshChats().catch(console.warn);
          }, 180);
        }
      });
    }
    setView(new URLSearchParams(location.search).get("social") || "feed");
  }
  window.CataloguitoSocial = { setView, refresh: () => { if (isSocialPage()) setView(activeSocialView); }, refreshFriendGames: renderFriendGames, refreshOwnCollection: renderOwnCollection };
  window.addEventListener("nameless:pagechange", event => {
    const page = document.getElementById("page-friends");
    if (event.detail?.page !== "friends") {
      document.querySelectorAll("#socialLibraryModal, #socialComposeModal").forEach(node => { if (node.parentElement === document.body) node.remove(); });
      return;
    }
    if (page?.dataset.initialized !== "true") {
      // Si se vuelve a entrar a Social, elimina portales de la vista anterior.
      document.querySelectorAll("#socialLibraryModal, #socialComposeModal").forEach(node => { if (node.parentElement === document.body && !page.contains(node)) node.remove(); });
      init();
    }
  });
  init();
})();
