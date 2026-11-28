// CATALOGUITO — Solicitudes, amistades y colecciones compartidas.
(() => {
  let rows = [];
  let selectedFriend = null;
  let selectedCatalog = { library: [], wishlist: [] };
  let activeFriendView = "library";
  let initialized = false;

  const $ = id => document.getElementById(id);
  const presenceNames = { online: "Conectado", offline: "Desconectado", dnd: "No molestar" };
  const presenceClass = value => ["online", "offline", "dnd"].includes(value) ? value : "offline";
  function avatar(profile, size = "") {
    const name = profile?.username || "Usuario";
    const content = profile?.avatar_url
      ? `<img src="${escapeHTML(profile.avatar_url)}" alt="" loading="lazy">`
      : `<span>${escapeHTML(name.slice(0, 1).toUpperCase())}</span>`;
    return `<span class="social-avatar ${size}">${content}<i class="presence-dot ${presenceClass(profile?.presence)}"></i></span>`;
  }
  function empty(message) { return `<div class="empty-panel"><p>${escapeHTML(message)}</p></div>`; }
  function relationFor(profileId) { return rows.find(row => row.profile.user_id === profileId); }
  function renderSearchResults(profiles) {
    const host = $("socialSearchResults"); if (!host) return;
    if (!profiles.length) { host.innerHTML = empty("No encontramos perfiles con ese username."); return; }
    host.innerHTML = profiles.map(profile => {
      const relation = relationFor(profile.user_id);
      let action = `<button class="secondary-button" type="button" data-send-request="${profile.user_id}">Enviar solicitud</button>`;
      if (relation?.status === "accepted") action = `<span class="social-state-label">Ya son amigos</span>`;
      else if (relation?.status === "pending") action = `<span class="social-state-label">${relation.requester_id === window.NamelessAuth.getCurrentUser()?.id ? "Solicitud enviada" : "Te envió una solicitud"}</span>`;
      else if (relation?.status === "blocked") action = `<span class="social-state-label">No disponible</span>`;
      return `<article class="social-result-row">${avatar(profile)}<div class="social-person-copy"><strong>${escapeHTML(profile.username)}</strong><small><i class="presence-dot ${presenceClass(profile.presence)}"></i>${presenceNames[presenceClass(profile.presence)]}</small></div>${action}</article>`;
    }).join("");
  }
  function renderRelationshipRow(row, type) {
    const profile = row.profile;
    const buttons = type === "incoming"
      ? `<button class="add-button" type="button" data-accept-request="${row.id}">Aceptar</button><button class="secondary-button" type="button" data-remove-relation="${row.id}">Rechazar</button>`
      : `<button class="secondary-button" type="button" data-remove-relation="${row.id}">Cancelar</button>`;
    return `<article class="social-result-row">${avatar(profile)}<div class="social-person-copy"><strong>${escapeHTML(profile.username)}</strong><small>${type === "incoming" ? "Quiere agregarte" : "Solicitud pendiente"}</small></div><div class="social-row-actions">${buttons}</div></article>`;
  }
  function renderFriendCard(row) {
    const profile = row.profile;
    return `<button class="social-friend-card" type="button" data-open-friend="${profile.user_id}">${avatar(profile, "large")}<strong>${escapeHTML(profile.username)}</strong><small><i class="presence-dot ${presenceClass(profile.presence)}"></i>${presenceNames[presenceClass(profile.presence)]}</small></button>`;
  }
  function renderLists() {
    const userId = window.NamelessAuth.getCurrentUser()?.id;
    const incoming = rows.filter(row => row.status === "pending" && row.requester_id !== userId);
    const outgoing = rows.filter(row => row.status === "pending" && row.requester_id === userId);
    const friends = rows.filter(row => row.status === "accepted");
    $("socialIncoming").innerHTML = incoming.length ? incoming.map(row => renderRelationshipRow(row, "incoming")).join("") : empty("No tenés solicitudes pendientes.");
    $("socialOutgoing").innerHTML = outgoing.length ? outgoing.map(row => renderRelationshipRow(row, "outgoing")).join("") : empty("No enviaste solicitudes.");
    $("socialFriends").innerHTML = friends.length ? friends.map(renderFriendCard).join("") : empty("Todavía no tenés amigos agregados.");
    $("socialIncomingCount").textContent = incoming.length;
    $("socialFriendsCount").textContent = friends.length;
  }
  async function refresh() {
    try { rows = await window.NamelessAuth.listSocial(); renderLists(); }
    catch (error) { console.error("Social:", error); toast("No se pudo cargar Social. Revisá que hayas ejecutado la configuración SQL."); }
  }
  function showProfileMenu(userId, anchor) {
    const row = relationFor(userId); if (!row || row.status !== "accepted") return;
    const profile = row.profile; const menu = $("socialProfileMenu");
    menu.innerHTML = `<div class="social-profile-head">${avatar(profile, "large")}<div><strong>${escapeHTML(profile.username)}</strong><small><i class="presence-dot ${presenceClass(profile.presence)}"></i>${presenceNames[presenceClass(profile.presence)]}</small></div></div><button type="button" data-view-friend="${userId}">Ver biblioteca y wishlist</button><button type="button" data-remove-friend="${row.id}">Dejar de ser amigos</button><button class="danger" type="button" data-block-friend="${row.id}">Bloquear</button>`;
    menu.hidden = false;
    const rect = anchor.getBoundingClientRect();
    menu.style.left = `${Math.max(12, Math.min(rect.left, innerWidth - 260))}px`;
    menu.style.top = `${Math.min(innerHeight - 220, rect.bottom + 8)}px`;
  }
  function gameCard(game) {
    const title = game?.title || game?.name || "Juego sin título";
    const cover = game?.customCover || game?.cover || game?.image || "";
    const status = game?.status || "";
    const platform = game?.platform || "";
    const rating = game?.rating !== undefined && game?.rating !== null && game?.rating !== "" ? ` · ★ ${escapeHTML(game.rating)}/10` : "";
    return `<article class="social-game-card">${cover ? `<img src="${escapeHTML(cover)}" alt="Portada de ${escapeHTML(title)}" loading="lazy">` : `<div class="social-game-placeholder">${escapeHTML(title.slice(0, 1).toUpperCase())}</div>`}<div><strong>${escapeHTML(title)}</strong><small>${escapeHTML(platform)}${rating}</small>${status ? `<small>${escapeHTML(status === "completed" ? "Completado" : status === "playing" ? "En progreso" : "Sin empezar")}${game?.platinumDone ? " · Platinado" : ""}</small>` : ""}</div></article>`;
  }
  function renderFriendGames() {
    const list = activeFriendView === "wishlist" ? selectedCatalog.wishlist : selectedCatalog.library;
    const host = $("socialFriendGames");
    host.innerHTML = list?.length ? list.map(gameCard).join("") : empty(activeFriendView === "wishlist" ? "Esta wishlist está vacía." : "Esta biblioteca está vacía.");
    document.querySelectorAll("[data-friend-view]").forEach(button => button.classList.toggle("active", button.dataset.friendView === activeFriendView));
  }
  async function openFriendLibrary(userId) {
    const row = relationFor(userId); if (!row || row.status !== "accepted") return;
    selectedFriend = row.profile; activeFriendView = "library";
    $("socialLibraryTitle").textContent = `Colección de ${selectedFriend.username}`;
    $("socialFriendGames").innerHTML = empty("Cargando colección…");
    $("socialLibraryModal").hidden = false;
    try { selectedCatalog = await window.NamelessAuth.getFriendCatalog(userId); renderFriendGames(); }
    catch (error) { console.error(error); $("socialFriendGames").innerHTML = empty("No se pudo cargar esta colección."); }
  }
  function init() {
    const page = $("page-friends"); if (!page || page.dataset.initialized === "true") return;
    page.dataset.initialized = "true"; initialized = true;
    // El modal se monta en body para quedar por encima de la barra lateral y centrarse en el área visible.
    const libraryModal = $("socialLibraryModal");
    if (libraryModal && libraryModal.parentElement !== document.body) document.body.appendChild(libraryModal);
    $("socialSearchForm").addEventListener("submit", async event => {
      event.preventDefault(); const value = $("socialUsername").value.trim();
      if (value.replace(/^@/, "").length < 3) { toast("Escribí al menos 3 caracteres."); return; }
      $("socialSearchResults").innerHTML = empty("Buscando perfiles…");
      try { renderSearchResults(await window.NamelessAuth.searchProfiles(value)); }
      catch (error) { console.error(error); $("socialSearchResults").innerHTML = empty("No se pudo buscar. Revisá la configuración social de Supabase."); }
    });
    page.addEventListener("click", async event => {
      const send = event.target.closest("[data-send-request]");
      const accept = event.target.closest("[data-accept-request]");
      const remove = event.target.closest("[data-remove-relation]");
      const open = event.target.closest("[data-open-friend]");
      const view = event.target.closest("[data-view-friend]");
      const unfriend = event.target.closest("[data-remove-friend]");
      const block = event.target.closest("[data-block-friend]");
      try {
        if (send) { send.disabled = true; await window.NamelessAuth.sendFriendRequest(send.dataset.sendRequest); toast("Solicitud enviada."); await refresh(); $("socialSearchForm").requestSubmit(); }
        else if (accept) { await window.NamelessAuth.acceptFriendRequest(accept.dataset.acceptRequest); toast("Ahora son amigos."); await refresh(); }
        else if (remove) { await window.NamelessAuth.removeFriend(remove.dataset.removeRelation); toast("Solicitud cancelada."); await refresh(); }
        else if (open) showProfileMenu(open.dataset.openFriend, open);
        else if (view) { $("socialProfileMenu").hidden = true; await openFriendLibrary(view.dataset.viewFriend); }
        else if (unfriend) { if (!confirm("¿Querés dejar de ser amigo de este perfil?")) return; await window.NamelessAuth.removeFriend(unfriend.dataset.removeFriend); $("socialProfileMenu").hidden = true; toast("Amistad eliminada."); await refresh(); }
        else if (block) { if (!confirm("¿Querés bloquear este perfil? No podrán enviarse solicitudes ni ver sus colecciones.")) return; await window.NamelessAuth.blockFriend(block.dataset.blockFriend); $("socialProfileMenu").hidden = true; toast("Perfil bloqueado."); await refresh(); }
      } catch (error) { console.error("Social action:", error); toast(error?.message || "No se pudo completar la acción."); if (send) send.disabled = false; }
    });
    $("socialLibraryClose").addEventListener("click", () => { $("socialLibraryModal").hidden = true; });
    $("socialLibraryModal").addEventListener("click", event => { if (event.target.id === "socialLibraryModal") event.currentTarget.hidden = true; });
    document.querySelectorAll("[data-friend-view]").forEach(button => button.addEventListener("click", () => { activeFriendView = button.dataset.friendView; renderFriendGames(); }));
    document.addEventListener("click", event => { if (!event.target.closest(".social-profile-popover") && !event.target.closest("[data-open-friend]")) { const menu = $("socialProfileMenu"); if (menu) menu.hidden = true; } });
    refresh();
  }
  window.addEventListener("nameless:pagechange", event => { if (event.detail?.page === "friends") init(); });
  if (document.body.dataset.page === "friends") init();
})();
