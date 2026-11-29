// NAMELESS — Renderizado del catálogo y ambiente visual persistente.
const statusNames = { not_started: "No iniciado", playing: "En progreso", completed: "Completado" };
function ratingColor(value) {
  const n = Math.max(0, Math.min(10, Number(value) || 0));
  const hue = 22 + n * 2.5;
  const sat = 48 + n * 5;
  const light = 15 + n * 4.5;
  return `hsl(${hue} ${Math.min(98,sat)}% ${Math.min(62,light)}%)`;
}
function catalogListMode(){ try{return localStorage.getItem("cataloguito-library-view")==="list";}catch{return false;} }
function ensureCatalogViewToggle(element){
  if(!element)return;
  let button=element.previousElementSibling;
  if(!button?.classList.contains("collection-view-toggle")){
    button=document.createElement("button");
    button.type="button"; button.className="collection-view-toggle"; button.dataset.collectionLayoutToggle="";
    element.insertAdjacentElement("beforebegin",button);
  }
  button.textContent=catalogListMode()?"▦ Vista de tarjetas":"☷ Vista de lista";
}
function gameCard(game, source) {
  const isLibrary = source === "library";
  const rating = isLibrary && game.rating !== undefined && game.rating !== null && game.rating !== "" ? Number(game.rating) : null;
  const status = isLibrary && game.status ? `<span class="game-status ${game.status}">${statusNames[game.status] || ""}</span>` : "";
  const bg = game.customBackground || (game.backgroundProvider === "steamgriddb" || game.backgroundProvider === "rawg" ? game.background : "") || "";
  const classes = ["game-card", isLibrary && game.platinumDone ? "platinum-achieved" : "", isLibrary && game.status === "completed" ? "is-completed" : "", rating !== null ? "has-rating" : ""].filter(Boolean).join(" ");
  const rankTone = isLibrary && game.platinumDone ? "rank-platinum" : isLibrary && game.status === "completed" ? "rank-completed" : "rank-normal";
  if(catalogListMode()){
    return `<article class="game-list-row ${rankTone} ${isLibrary && game.platinumDone ? "platinum-achieved" : ""} ${isLibrary && game.status === "completed" ? "is-completed" : ""}" data-position="${Number(game.position)||""}" data-game-background="${escapeHTML(bg)}" data-background-provider="${escapeHTML(game.customBackground ? "custom" : (game.backgroundProvider || ""))}" style="${rating !== null ? `--rating-color:${ratingColor(rating)}` : ""}">
      <span class="list-position">${Number(game.position)||"–"}</span>
      <span class="list-cover">${game.customCover||game.cover?`<img src="${escapeHTML(game.customCover||game.cover)}" alt="" loading="lazy">`:"▧"}</span>
      <strong class="list-name" title="${escapeHTML(game.name)}">${escapeHTML(game.name)}</strong>
      <span class="list-rating game-rating">${rating !== null ? `★ ${rating}/10` : "—"}</span>
      <span class="list-platform">${escapeHTML(game.platform||"Sin plataforma")}</span>
      <span class="list-status game-status ${isLibrary && game.status ? game.status : ""}">${status ? statusNames[game.status] : (source==="wishlist"?"Deseado":"—")}</span>
      <span class="list-actions"><button class="small-action" data-edit="${escapeHTML(game.id)}" data-source="${source}">Editar</button><button class="small-action" data-remove="${escapeHTML(game.id)}" data-source="${source}">Quitar</button></span>
    </article>`;
  }
  return `<article class="${classes} ${rankTone}" data-position="${Number(game.position)||""}" data-game-background="${escapeHTML(bg)}" data-background-provider="${escapeHTML(game.customBackground ? "custom" : (game.backgroundProvider || ""))}" style="${rating !== null ? `--rating-color:${ratingColor(rating)}` : ""}">
    <div class="game-cover"><span class="game-position">${Number(game.position)||"–"}</span><img src="${escapeHTML(game.customCover || game.cover || "")}" alt="Portada de ${escapeHTML(game.name)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'"><div class="cover-placeholder" style="display:none">${escapeHTML(game.name)}</div>${isLibrary && game.platinumDone ? '<span class="platinum-mark" title="Platinado">' + svgIcon('trophy') + '</span>' : ""}</div>
    <div class="game-info"><strong title="${escapeHTML(game.name)}">${escapeHTML(game.name)}</strong><div class="game-meta">${escapeHTML(game.platform || "Sin plataforma")}</div>${(status || rating !== null) ? `<div class="game-progress-line">${status}${rating !== null ? `<span class="game-rating" aria-label="Calificación ${rating} de 10"><span>★</span> ${rating}/10</span>` : ""}</div>` : ""}</div>
    <div class="game-card-actions"><button class="small-action" data-edit="${escapeHTML(game.id)}" data-source="${source}">Editar</button><button class="small-action" data-remove="${escapeHTML(game.id)}" data-source="${source}">Quitar</button></div>
  </article>`;
}
function renderGrid(elementId, games, source) {
  const element = document.getElementById(elementId); if (!element) return;
  ensureCatalogViewToggle(element);
  element.classList.toggle("list-view",catalogListMode());
  const sorted = [...games].sort((a,b) => (Number(a.position)||999999) - (Number(b.position)||999999));
  if (!sorted.length) { element.innerHTML = `<div class="empty-panel"><span class="large-symbol">＋</span><h3>Esta lista está vacía</h3><p>Agregá tu primer juego para empezar.</p></div>`; return; }
  element.innerHTML = sorted.map(game => gameCard(game, source)).join("");
}
function updateStats() {
  const set=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=value;};
  set("statLibrary",library.length); set("statCompleted",library.filter(g=>g.status==="completed").length); set("statPlatinum",library.filter(g=>g.platinumDone).length); set("statWishlist",wishlist.length);
  set("libraryTabCount",library.length); set("wishlistTabCount",wishlist.length);
}
function renderActivities(){
  const el=document.getElementById("activityList"); if(!el)return;
  if(!activities.length){el.innerHTML=`<div class="activity-item"><div class="activity-symbol completed">✓</div><div><strong>Sin actividad</strong><p>Las novedades de tu colección aparecerán acá.</p></div></div>`;return;}
  el.innerHTML=activities.slice(0,6).map(a=>{const title=String(a.title||"");const gameName=a.gameName || library.concat(wishlist).map(g=>g.name).filter(Boolean).sort((x,y)=>y.length-x.length).find(name=>title.includes(name));const safeTitle=gameName?escapeHTML(title).replace(escapeHTML(gameName),`<span class="activity-game-name">${escapeHTML(gameName)}</span>`):escapeHTML(title);return `<article class="activity-item"><div class="activity-symbol ${a.type==="completed"?"completed":""}">${a.type==="completed"?"✓":"✧"}</div><div class="activity-copy"><strong>${safeTitle}</strong><p>${escapeHTML(a.description)}</p><small>${escapeHTML(a.date)}</small></div></article>`;}).join("");
}
function renderHome(){if(!document.getElementById("page-home"))return;updateStats();renderActivities();renderGrid("homeLibrary",library.slice(0,4),"library");renderGrid("homeWishlist",wishlist.slice(0,4),"wishlist");}
function renderLibrary(){const el=document.getElementById("librarySearch");if(!el)return;const q=el.value.toLowerCase();const filter=document.getElementById("libraryFilter")?.value||"all";const sort=document.getElementById("librarySort")?.value||"manual";let games=library.filter(g=>String(g.name||"").toLowerCase().includes(q));if(filter!=="all")games=games.filter(g=>g.status===filter);if(sort==="rating")games.sort((a,b)=>(b.rating??-1)-(a.rating??-1));else if(sort==="name")games.sort((a,b)=>a.name.localeCompare(b.name));else games.sort((a,b)=>(a.position||999999)-(b.position||999999));renderGrid("libraryGrid",games,"library");}
function renderWishlist(){const el=document.getElementById("wishlistSearch");if(!el)return;const q=el.value.toLowerCase();const sort=document.getElementById("wishlistSort")?.value||"manual";let games=wishlist.filter(g=>String(g.name||"").toLowerCase().includes(q));if(sort==="name")games.sort((a,b)=>a.name.localeCompare(b.name));else games.sort((a,b)=>(a.position||999999)-(b.position||999999));renderGrid("wishlistGrid",games,"wishlist");}
function setLibraryView(view, updateUrl=false){const chosen=view==="wishlist"?"wishlist":"library";document.querySelectorAll("[data-library-view]").forEach(el=>{const active=el.dataset.libraryView===chosen;el.classList.toggle("active",active);if(el.hasAttribute("role"))el.setAttribute("aria-selected",String(active));});document.querySelectorAll("[data-library-panel]").forEach(el=>{const active=el.dataset.libraryPanel===chosen;el.hidden=!active;el.classList.toggle("active",active);});if(updateUrl){const url=new URL(location.href);url.searchParams.set("page","library");["filter","sort","q"].forEach(k=>url.searchParams.delete(k));if(chosen==="wishlist")url.searchParams.set("view","wishlist");else url.searchParams.delete("view");history.pushState({page:"library",view:chosen},"",url.pathname+url.search);} }
function setupLibraryFloatingActions(){
  const actions=document.getElementById("libraryFloatingActions");
  const add=document.getElementById("libraryAdd");
  if(!actions||!add)return;
  const sync=()=>{
    const mobile=window.matchMedia("(max-width:760px)").matches;
    const rect=add.getBoundingClientRect();
    const addVisible=rect.bottom>0&&rect.top<window.innerHeight;
    actions.hidden=!(mobile&&document.body.dataset.page==="library"&&!addVisible);
  };
  if(!actions.dataset.bound){
    actions.dataset.bound="true";
    window.addEventListener("scroll",sync,{passive:true});
    window.addEventListener("resize",sync);
    document.getElementById("libraryFloatTop")?.addEventListener("click",()=>window.scrollTo({top:0,behavior:"smooth"}));
  }
  sync();
}
function renderAll(){renderHome();renderLibrary();renderWishlist();updateStats();}
document.addEventListener("input",e=>{if(e.target.id==="librarySearch")renderLibrary();if(e.target.id==="wishlistSearch")renderWishlist();});
document.addEventListener("change",e=>{if(["libraryFilter","librarySort"].includes(e.target.id))renderLibrary();if(e.target.id==="wishlistSort")renderWishlist();});
document.addEventListener("click",e=>{const layoutToggle=e.target.closest("[data-collection-layout-toggle]");if(layoutToggle){try{localStorage.setItem("cataloguito-library-view",catalogListMode()?"grid":"list");}catch{};document.querySelectorAll(".game-grid").forEach(grid=>{if(grid.id==="libraryGrid")renderLibrary();else if(grid.id==="wishlistGrid")renderWishlist();else if(grid.id==="socialOwnCollection"&&typeof window.CataloguitoSocial?.refreshOwnCollection==="function")window.CataloguitoSocial.refreshOwnCollection();});document.querySelectorAll(".social-friend-games").forEach(()=>window.CataloguitoSocial?.refreshFriendGames?.());return;}if(e.target.closest("#clearActivity")){if(!activities.length)return;if(!confirm("¿Querés limpiar la actividad reciente? Esto no modifica tu biblioteca ni tus juegos deseados."))return;activities=[];saveData();renderActivities();toast("Actividad limpiada.");return;}const tab=e.target.closest("button[data-library-view]");if(tab){const view=tab.dataset.libraryView;setLibraryView(view,true);}});
let ambientHoverSeq = 0;
document.addEventListener("pointerover",e=>{
  const card=e.target.closest(".game-card[data-game-background], .game-list-row[data-game-background]");if(!card)return;
  if(e.relatedTarget && card.contains(e.relatedTarget))return;
  const hoverSeq=++ambientHoverSeq;
  const url=card.dataset.gameBackground;
  if(url&&/^https:\/\//i.test(url))setAmbientBackground(url);
  if(card.dataset.backgroundProvider==="steamgriddb"||card.dataset.backgroundProvider==="custom")return;
  if(card.dataset.artRequested==="true")return;card.dataset.artRequested="true";
  const id=card.querySelector("[data-edit]")?.dataset.edit;
  const source=card.querySelector("[data-edit]")?.dataset.source;
  const list=source==="wishlist"?wishlist:library;const game=list.find(g=>String(g.id)===String(id));
  if(!game||typeof fetchSteamGridArtwork!=="function")return;
  fetchSteamGridArtwork(game).then(art=>{if(art.heroes?.[0]){game.background=art.heroes[0];game.backgroundProvider="steamgriddb";card.dataset.gameBackground=game.background;card.dataset.backgroundProvider="steamgriddb";saveData();if(hoverSeq===ambientHoverSeq)setAmbientBackground(game.background);}});
});
let ambientSwapId = 0;
function setAmbientBackground(url){const layer=document.getElementById("ambientBackground");if(!layer||!url||!/^https:\/\//i.test(url)||layer.dataset.currentUrl===url)return;const id=++ambientSwapId;layer.classList.remove("has-image");setTimeout(()=>{if(id!==ambientSwapId)return;layer.style.backgroundImage=`url("${url.replace(/["\\]/g,"\\$&")}")`;layer.dataset.currentUrl=url;layer.classList.add("has-image");},130);try{localStorage.setItem("nameless-last-ambient",url);}catch{}}
function chooseRandomAmbientBackground(){
  const games=library.concat(wishlist).filter(game=>game && (game.name || game.title));
  if(!games.length)return false;
  const chosen=games[Math.floor(Math.random()*games.length)];
  const known=chosen.customBackground || ((chosen.backgroundProvider==="steamgriddb" || chosen.backgroundProvider==="rawg") ? chosen.background : "");
  if(typeof known==="string" && /^https:\/\//i.test(known)){setAmbientBackground(known);return true;}
  if(typeof fetchSteamGridArtwork==="function"){
    fetchSteamGridArtwork(chosen).then(art=>{
      if(art.heroes?.[0]){
        chosen.background=art.heroes[0]; chosen.backgroundProvider="steamgriddb";
        if(typeof saveData==="function")saveData();
        setAmbientBackground(art.heroes[0]);
      }
    }).catch(()=>{});
  }
  return false;
}
function restoreAmbientBackground(){
  const layer=document.getElementById("ambientBackground"); if(!layer)return;
  if(chooseRandomAmbientBackground())return;
  try{const url=localStorage.getItem("nameless-last-ambient");if(url&&/^https:\/\//i.test(url)){layer.style.backgroundImage=`url("${url.replace(/["\\]/g,"\\$&")}")`;layer.dataset.currentUrl=url;layer.classList.add("has-image");}}catch{}
}

window.addEventListener("nameless:pagechange",()=>{renderAll();if(document.body.dataset.page==="library")setLibraryView(new URLSearchParams(location.search).get("view")||"library",false);requestAnimationFrame(setupLibraryFloatingActions);});
renderAll();restoreAmbientBackground();requestAnimationFrame(setupLibraryFloatingActions);
window.addEventListener("nameless:catalogready", () => { chooseRandomAmbientBackground(); });
window.addEventListener("pageshow",e=>{if(e.persisted){reloadData();renderAll();}});
