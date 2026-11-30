// NAMELESS — Buscador y asistente de juegos.
let searchQuery = "", searchResults = [], searchTimer = null, searchRequest = 0, searchLoading = false, hoveredSearchGameId = null;
let wizardStep = 0, editingGame = null, editingSource = "library", wizardData = {};
const modal = document.getElementById("addModal");
const wizardContent = document.getElementById("wizardContent");
const wizardProgress = document.getElementById("wizardProgress");
const wizardBack = document.getElementById("wizardBack");
const wizardNext = document.getElementById("wizardNext");
const previewSlot = document.getElementById("selectedGamePreview");
const platforms = ["Steam","Epic Games","Xbox app","GOG","PlayStation 5","PlayStation 4","PlayStation 3","Xbox Series X/S","Xbox One","Xbox 360","Nintendo Switch","Nintendo Switch 2","Mobile","Otra"];
const artworkCache = new Map();

function safeImageUrl(value) { try { const u = new URL(value); return ["https:","http:"].includes(u.protocol) ? u.href : ""; } catch { return ""; } }
function normalizeArtworkName(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[™®©]/g, "")
    .replace(/[^a-z0-9]/g, "");
}
async function fetchSteamGridArtwork(game) {
  if (!game?.name) return { covers: [], heroes: [] };
  const cacheKey = game.name.toLowerCase();
  if (artworkCache.has(cacheKey)) return artworkCache.get(cacheKey);

  // Reutilizamos search-games: ya consulta RAWG y SteamGridDB en el servidor.
  // No se llama a un endpoint game-artwork separado.
  const task = (async () => {
    try {
      const response = await fetch(`${SUPABASE_URL.replace(/\/$/, "")}/functions/v1/search-games`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: SUPABASE_PUBLISHABLE_KEY
        },
        body: JSON.stringify({ search: game.name })
      });
      if (!response.ok) return { covers: [], heroes: [] };
      const data = await response.json();
      const expectedName = normalizeArtworkName(game.name);
      const match = (Array.isArray(data.results) ? data.results : []).find(result =>
        normalizeArtworkName(result?.name) === expectedName
      );
      if (!match) return { covers: [], heroes: [] };

      const covers = [
        ...(Array.isArray(match.covers) ? match.covers : []),
        match.cover
      ].map(value => safeImageUrl(typeof value === "string" ? value : value?.url)).filter(Boolean);
      const heroes = [
        ...(Array.isArray(match.backgrounds) ? match.backgrounds : []),
        match.background
      ].map(value => safeImageUrl(typeof value === "string" ? value : value?.url)).filter(Boolean);
      return {
        covers: [...new Set(covers)],
        heroes: [...new Set(heroes)]
      };
    } catch {
      return { covers: [], heroes: [] };
    }
  })();
  artworkCache.set(cacheKey, task);
  return task;
}
async function enrichArtwork(game) {
  let art = { covers: game.artworkCovers || [], heroes: game.artworkHeroes || [] };
  // search-games ya devuelve el arte de SteamGridDB. Si faltan imágenes,
  // repetimos la búsqueda por nombre usando ese mismo endpoint.
  if (!art.covers.length || !art.heroes.length) {
    const fallback = await fetchSteamGridArtwork(game);
    if (!art.covers.length) art.covers = fallback.covers;
    if (!art.heroes.length) art.heroes = fallback.heroes;
  }
  game.artworkCovers = art.covers;
  game.artworkHeroes = art.heroes;
  if (art.covers[0] && !game.customCover) game.cover = art.covers[0];
  if (art.heroes[0] && !game.customBackground) { game.background = art.heroes[0]; game.backgroundProvider = "steamgriddb"; }
  return game;
}
function renderPreview(game = wizardData.game) {
  if (!previewSlot) return;
  if (!game) {
    previewSlot.innerHTML = `<div class="preview-cover is-empty"><span>PORTADA</span></div><div class="preview-name"><small>JUEGO SELECCIONADO</small><strong>Nombre del juego</strong></div>`;
    return;
  }
  const cover = safeImageUrl((game === wizardData.game && wizardData.customCover) || game.customCover || game.cover || "");
  previewSlot.innerHTML = `<div class="preview-cover ${cover ? "" : "is-empty"}">${cover ? `<img src="${escapeHTML(cover)}" alt="">` : "<span>PORTADA</span>"}</div><div class="preview-name"><small>${game === wizardData.game ? "JUEGO SELECCIONADO" : "VISTA PREVIA"}</small><strong>${escapeHTML(game.name || "Nombre del juego")}</strong></div>`;
}
function getWizardFlow() { return ["search","location",...(wizardData.location === "library" ? ["status"] : []),"platform","position","options"]; }
function setPreviewFromHover(game) { renderPreview(game || wizardData.game); }

async function searchGames(query) {
  const request = ++searchRequest, clean = query.trim();
  if (clean.length < 2) { searchResults=[]; searchLoading=false; renderSearchResults(); return; }
  searchLoading=true; renderSearchResults();
  try {
    const response = await fetch(`${SUPABASE_URL.replace(/\/$/, "")}/functions/v1/search-games`, {
      method:"POST", headers:{"Content-Type":"application/json", apikey:SUPABASE_PUBLISHABLE_KEY}, body:JSON.stringify({search:clean})
    });
    const data=await response.json();
    if(!response.ok || data.error) throw new Error(data.error || `Error HTTP ${response.status}`);
    if(request!==searchRequest)return;
    searchResults=(data.results||[]).map(g=>({
      id:String(g.id),name:g.name,
      cover:safeImageUrl(g.cover||(Array.isArray(g.covers)?g.covers[0]:"")||g.cover_url||""),
      background:safeImageUrl(g.background||(Array.isArray(g.backgrounds)?g.backgrounds[0]:"")||""),
      artworkCovers:Array.isArray(g.covers)?g.covers.map(safeImageUrl).filter(Boolean):[],
      artworkHeroes:Array.isArray(g.backgrounds)?g.backgrounds.map(safeImageUrl).filter(Boolean):[],
      backgroundProvider:Array.isArray(g.backgrounds)&&g.backgrounds.length?"steamgriddb":(g.background?"rawg":""),
      released:g.released||"",platforms:Array.isArray(g.platforms)?g.platforms:[]
    }));
    searchLoading=false; renderSearchResults();
    // Obtener las carátulas verticales de SteamGridDB para los resultados visibles.
    const batchSize=4;
    for(let i=0;i<searchResults.length;i+=batchSize){
      if(request!==searchRequest)break;
      const batch=searchResults.slice(i,i+batchSize).filter(game=>!game.artworkCovers.length||!game.artworkHeroes.length);
      if(!batch.length)continue;
      await Promise.all(batch.map(async game=>{
        const enriched=await enrichArtwork(game);
        if(request!==searchRequest)return;
        game.cover=enriched.cover||game.cover;game.background=enriched.background||game.background;
        const resultEl=document.querySelector(`[data-game-id="${CSS.escape(game.id)}"] .search-result-cover`);
        if(resultEl&&game.cover)resultEl.innerHTML=`<img src="${escapeHTML(game.cover)}" alt="" loading="lazy">`;
        if(hoveredSearchGameId===game.id)setPreviewFromHover(game);
      }));
    }
  } catch(error) {
    if(request!==searchRequest)return;
    searchResults=[];searchLoading=false;
    const el=document.getElementById("searchResults");
    if(el)el.innerHTML=`<div class="search-message"><strong>No se pudo buscar el juego.</strong><p>${escapeHTML(error.message||"Revisá la conexión e intentá de nuevo.")}</p></div>`;
  }
}
function renderSearchResults() {
  const el=document.getElementById("searchResults"); if(!el)return;
  if(searchQuery.trim().length<2){el.innerHTML="";return;}
  if(searchLoading){el.innerHTML=`<p class="search-message">Buscando juegos…</p>`;return;}
  if(!searchResults.length){el.innerHTML=`<p class="search-message">No encontramos resultados.</p>`;return;}
  el.innerHTML=searchResults.map(g=>`<button type="button" class="search-result ${String(wizardData.game?.id)===String(g.id)?"selected":""}" data-game-id="${escapeHTML(g.id)}"><span class="search-result-cover">${g.cover?`<img src="${escapeHTML(g.cover)}" alt="" loading="lazy" onerror="this.parentElement.classList.add('is-empty');this.innerHTML='▧'">`:`<span class="cover-loading">▧</span>`}</span><span class="search-result-copy"><strong class="search-result-title">${escapeHTML(g.name)}</strong><small class="search-result-year">${escapeHTML((g.released||"").slice(0,4))}</small></span><span class="result-check">${String(wizardData.game?.id)===String(g.id)?"✓":"＋"}</span></button>`).join("");
}
function resetWizardState(game, source) {
  hoveredSearchGameId=null;
  editingGame=game; editingSource=source; searchQuery="";searchResults=[];searchLoading=false;searchRequest++;
  wizardData=game?{
    game:{...game,cover:game.customCover||game.cover||"",background:game.customBackground||game.background||game.hero||""},
    location:source,status:game.status||"not_started",platform:game.platform||"Steam",position:Number(game.position)||1,
    rating:game.rating??null,platinumDone:Boolean(game.platinumDone),customCover:game.customCover||"",customBackground:game.customBackground||""
  }:{game:null,location:source,status:"not_started",platform:"Steam",position:1,rating:null,platinumDone:false,customCover:"",customBackground:""};
}
function openWizard(game=null,source="library") {
  resetWizardState(game,source);wizardStep=0;
  document.getElementById("wizardTitle").textContent=game?"Modificar juego":"Añadir un juego";
  modal.classList.add("open");renderWizard();
  if(game){const target=wizardData.game;enrichArtwork(target).then(()=>{if(modal.classList.contains("open")&&wizardData.game&&String(wizardData.game.id)===String(target.id)){wizardData.game={...target};renderPreview();if(getWizardFlow()[wizardStep]==="options")renderWizard();}});}
}
function closeWizard(){modal.classList.remove("open");editingGame=null;clearTimeout(searchTimer);searchLoading=false;}
function updateWizardNext(){const step=getWizardFlow()[wizardStep];wizardNext.disabled=step==="search"&&!wizardData.game;}
function selectedGameHeader(){return "";}
function iconChoice(name, fallback){
  const icons={library:"library",wishlist:"wishlist","status-not-started":"notStarted","status-playing":"playing","status-completed":"completed",platinum:"trophy"};
  return `<span class="wizard-icon">${svgIcon(icons[name]||"library")}</span>`;
}
function choice(value,iconName,fallback,title,description,key){return `<button type="button" class="choice-option ${wizardData[key]===value?"selected":""}" data-choice="${value}" data-key="${key}">${iconChoice(iconName,fallback)}<span><strong>${title}</strong><small>${description}</small></span></button>`;}
function positionTone(position){return position===1?"rank-gold":position===2?"rank-bronze":position===3?"rank-silver":"";}
function renderArtworkOptions(){
  const covers=wizardData.game?.artworkCovers||[],heroes=wizardData.game?.artworkHeroes||[];
  const gallery=(items,type,selected)=>items.length?`<div class="artwork-options">${items.map((url,i)=>`<button type="button" class="artwork-option ${selected===url?"selected":""}" data-artwork-type="${type}" data-artwork-url="${escapeHTML(url)}"><img src="${escapeHTML(url)}" alt=""><span>${i+1}</span></button>`).join("")}</div>`:`<p class="artwork-empty">No hay alternativas disponibles todavía.</p>`;
  return `<details class="extras-details"><summary>Personalizar carátula y fondo</summary><div class="artwork-picker"><h4>Carátula</h4>${gallery(covers,"cover",wizardData.customCover||wizardData.game?.cover)}<h4>Fondo</h4>${gallery(heroes,"background",wizardData.customBackground||wizardData.game?.background)}<div class="artwork-url-fields"><label>URL de carátula<input class="wizard-input" id="customCoverUrl" type="url" value="${escapeHTML(wizardData.customCover||"")}" placeholder="https://..."></label><label>URL de fondo<input class="wizard-input" id="customBackgroundUrl" type="url" value="${escapeHTML(wizardData.customBackground||"")}" placeholder="https://..."></label><button class="secondary-button" type="button" id="applyArtworkUrls">Aplicar imágenes</button></div></div></details>`;
}
function renderWizard(){
  wizardContent.classList.remove("wizard-step-enter");
  const flow=getWizardFlow(),step=flow[wizardStep];
  const stepNames={search:"Juego",location:"Lista",status:"Progreso",platform:"Plataforma",position:"Posición",options:"Extras"};
  wizardProgress.innerHTML=flow.map((name,i)=>`<button type="button" class="progress-part ${i<=wizardStep?"done":""} ${i===wizardStep?"current":""}" data-wizard-jump="${i}" aria-label="Ir a ${stepNames[name]||name}" title="${stepNames[name]||name}"><span>${stepNames[name]||name}</span></button>`).join("");
  wizardBack.disabled=wizardStep===0;wizardNext.textContent=wizardStep===flow.length-1?(editingGame?"Guardar cambios ✓":"Añadir juego ✓"):"Siguiente →";
  renderPreview();
  if(step==="search"){
    wizardContent.innerHTML=`<div class="wizard-step"><h3>Buscar juego</h3><div class="wizard-field"><input class="wizard-input" id="gameSearchInput" placeholder="Buscar por nombre…" autocomplete="off" value="${escapeHTML(searchQuery)}"></div><div class="search-results" id="searchResults"></div></div>`;
    const input=document.getElementById("gameSearchInput");input.addEventListener("input",()=>{searchQuery=input.value;searchRequest++;hoveredSearchGameId=null;wizardData.game=null;renderPreview();searchResults=[];searchLoading=searchQuery.trim().length>=2;updateWizardNext();clearTimeout(searchTimer);searchTimer=setTimeout(()=>searchGames(searchQuery),320);renderSearchResults();});renderSearchResults();
  }
  if(step==="location"){
    wizardContent.innerHTML=`<div class="wizard-step"><h3>¿En qué lista va?</h3><div class="choice-list">${choice("library","library","▤","Biblioteca","Juegos que tenés.","location")}${choice("wishlist","wishlist","♡","Deseados","Juegos que querés conseguir.","location")}</div></div>`;
  }
  if(step==="status"){
    wizardContent.innerHTML=`<div class="wizard-step"><h3>Progreso</h3><div class="choice-list">${choice("not_started","status-not-started","○","No iniciado","Todavía no lo empezaste.","status")}${choice("playing","status-playing","◷","En progreso","Lo estás jugando.","status")}${choice("completed","status-completed","✓","Completado","Ya lo terminaste.","status")}</div></div>`;
  }
  if(step==="platform"){
    wizardContent.innerHTML=`<div class="wizard-step"><h3>Plataforma</h3><details class="platform-dropdown"><summary>${escapeHTML(wizardData.platform||"Elegir plataforma")}</summary><div class="platform-button-grid">${platforms.map(x=>`<button type="button" class="platform-choice-button ${wizardData.platform===x?"selected":""}" data-platform="${escapeHTML(x)}">${escapeHTML(x)}</button>`).join("")}</div></details></div>`;
  }
  if(step==="position"){
    const target=wizardData.location==="library"?library:wishlist;const existing=target.filter(g=>!editingGame||String(g.id)!==String(editingGame.id)).length;const max=Math.max(1,existing+1);wizardData.position=Math.max(1,Math.min(Number(wizardData.position)||1,max));
    wizardContent.innerHTML=`<div class="wizard-step"><h3>Posición en la lista</h3><div class="position-panel ${positionTone(wizardData.position)}" id="positionPanel"><div class="position-value" id="positionValue">${wizardData.position}</div><input id="positionRange" type="range" min="1" max="${max}" value="${wizardData.position}" class="position-range"><label class="position-number-label">Posición<input class="wizard-input" id="positionInput" type="number" min="1" max="${max}" value="${wizardData.position}"></label><small>Los números más bajos aparecen primero.</small></div></div>`;
    const updatePosition=(value,fromNumber=false)=>{const n=Math.max(1,Math.min(max,Math.floor(Number(value)||1)));wizardData.position=n;const r=document.getElementById("positionRange"),i=document.getElementById("positionInput"),v=document.getElementById("positionValue"),panel=document.getElementById("positionPanel");if(r)r.value=n;if(i&&!fromNumber)i.value=n;if(v)v.textContent=n;if(panel)panel.className=`position-panel ${positionTone(n)}`;};
    document.getElementById("positionRange").addEventListener("input",e=>updatePosition(e.target.value));document.getElementById("positionInput").addEventListener("input",e=>updatePosition(e.target.value,true));document.getElementById("positionInput").addEventListener("change",e=>updatePosition(e.target.value));
  }
  if(step==="options"){
    const hasRating=wizardData.rating!==null&&wizardData.rating!==undefined&&wizardData.rating!=="";
    wizardContent.innerHTML=`<div class="wizard-step"><h3>Extras</h3>${wizardData.location==="library"?`<div class="extra-control"><label class="toggle-line"><input type="checkbox" id="ratingEnabled" ${hasRating?"checked":""}><span>Calificar juego</span></label><div class="rating-control ${hasRating?"enabled":""}" id="ratingControl"><div class="rating-value" id="ratingValue">${hasRating?Number(wizardData.rating):5}<small>/10</small></div><div class="rating-slider-wrap"><input type="range" id="ratingRange" min="0" max="10" step="1" value="${hasRating?Number(wizardData.rating):5}" ${hasRating?"":"disabled"}><div class="range-labels"><span>0 · Muy baja</span><span>10 · Excelente</span></div></div></div></div><label class="choice-option platinum-toggle"><input type="checkbox" id="platinumDoneInput" ${wizardData.platinumDone?"checked":""}><span class="wizard-icon">${svgIcon("trophy")}</span><span><strong>Platinado</strong><small>Ya conseguiste todos los logros.</small></span></label>`:""}${renderArtworkOptions()}</div>`;
    const platinumInput=document.getElementById("platinumDoneInput");if(platinumInput)platinumInput.addEventListener("change",()=>{wizardData.platinumDone=platinumInput.checked;});
    const enabled=document.getElementById("ratingEnabled");if(enabled)enabled.addEventListener("change",()=>{document.getElementById("ratingRange").disabled=!enabled.checked;document.getElementById("ratingControl").classList.toggle("enabled",enabled.checked);if(!enabled.checked)wizardData.rating=null;else wizardData.rating=Number(document.getElementById("ratingRange").value);});
    const range=document.getElementById("ratingRange");if(range){document.getElementById("ratingControl").style.setProperty("--rating-color",ratingColor(range.value));range.addEventListener("input",()=>{wizardData.rating=Number(range.value);const out=document.getElementById("ratingValue");out.innerHTML=`${range.value}<small>/10</small>`;out.style.color=ratingColor(range.value);document.getElementById("ratingControl").style.setProperty("--rating-color",ratingColor(range.value));});}
  }
  wizardContent.querySelectorAll("[data-choice]").forEach(b=>b.addEventListener("click",()=>{wizardData[b.dataset.key]=b.dataset.choice;if(b.dataset.key==="location"&&b.dataset.choice==="wishlist"){wizardData.rating=null;wizardData.platinumDone=false;}renderWizard();}));
  wizardContent.querySelectorAll("[data-platform]").forEach(b=>b.addEventListener("click",()=>{wizardData.platform=b.dataset.platform;renderWizard();}));
  wizardContent.querySelectorAll("[data-artwork-type]").forEach(button=>button.addEventListener("click",event=>{
    event.preventDefault(); event.stopPropagation();
    const type=button.dataset.artworkType, url=safeImageUrl(button.dataset.artworkUrl);
    if(!url)return;
    if(type==="cover")wizardData.customCover=url;else wizardData.customBackground=url;
    wizardContent.querySelectorAll(`[data-artwork-type="${type}"]`).forEach(option=>option.classList.toggle("selected",option===button));
    const field=document.getElementById(type==="cover"?"customCoverUrl":"customBackgroundUrl");if(field)field.value=url;
    if(type==="cover")renderPreview();
  }));
  document.getElementById("applyArtworkUrls")?.addEventListener("click",event=>{
    event.preventDefault();event.stopPropagation();
    wizardData.customCover=safeImageUrl(document.getElementById("customCoverUrl").value);
    wizardData.customBackground=safeImageUrl(document.getElementById("customBackgroundUrl").value);
    wizardContent.querySelectorAll('[data-artwork-type="cover"]').forEach(option=>option.classList.toggle("selected",option.dataset.artworkUrl===wizardData.customCover));
    wizardContent.querySelectorAll('[data-artwork-type="background"]').forEach(option=>option.classList.toggle("selected",option.dataset.artworkUrl===wizardData.customBackground));
    renderPreview();
  });
  updateWizardNext();
  requestAnimationFrame(() => wizardContent.classList.add("wizard-step-enter"));
}
function captureWizardInputs(){const step=getWizardFlow()[wizardStep];if(step==="position"){const input=document.getElementById("positionInput");const max=Number(input.max)||1;wizardData.position=Math.max(1,Math.min(max,Math.floor(Number(input.value)||1)));input.value=wizardData.position;}if(step==="options"){if(wizardData.location==="library"){const ratingOn=document.getElementById("ratingEnabled")?.checked;wizardData.rating=ratingOn?Number(document.getElementById("ratingRange").value):null;wizardData.platinumDone=Boolean(document.getElementById("platinumDoneInput")?.checked);}else{wizardData.rating=null;wizardData.platinumDone=false;}}return true;}
function reorderAndInsert(list,item,position){list.sort((a,b)=>(Number(a.position)||999999)-(Number(b.position)||999999));list.forEach((g,i)=>{if(!Number.isInteger(Number(g.position))||Number(g.position)<1)g.position=i+1;});const max=list.length+1;const pos=Math.max(1,Math.min(Math.floor(Number(position)||1),max));list.forEach(g=>{if(g.position>=pos)g.position++;});item.position=pos;list.push(item);list.sort((a,b)=>a.position-b.position);list.forEach((g,i)=>g.position=i+1);}
function finishWizard(){
  const wasEditing=Boolean(editingGame);
  const target=wizardData.location==="library"?library:wishlist;
  const duplicate=target.find(g=>String(g.id)!==String(editingGame?.id)&&(String(g.id)===String(wizardData.game.id)||String(g.name).toLowerCase()===String(wizardData.game.name).toLowerCase()));
  if(duplicate){toast("Ese juego ya está en esta lista.");return;}
  if(editingGame){const oldList=editingSource==="library"?library:wishlist;const i=oldList.findIndex(g=>String(g.id)===String(editingGame.id));if(i!==-1){const old=oldList.splice(i,1)[0];oldList.forEach(g=>{if(g.position>old.position)g.position--;});}}
  const item={...(editingGame||{}),id:wizardData.game.id,name:wizardData.game.name,cover:wizardData.game.cover||"",background:wizardData.game.background||"",backgroundProvider:wizardData.customBackground?"custom":(wizardData.game.backgroundProvider==="steamgriddb"?"steamgriddb":(wizardData.game.backgroundProvider==="rawg"?"rawg":"")),released:wizardData.game.released||"",platforms:wizardData.game.platforms||[],artworkCovers:wizardData.game.artworkCovers||[],artworkHeroes:wizardData.game.artworkHeroes||[],platform:wizardData.platform,position:1,platinumDone:wizardData.location==="library"?Boolean(wizardData.platinumDone):false};
  if(wizardData.customCover)item.customCover=wizardData.customCover;else delete item.customCover;
  if(wizardData.customBackground)item.customBackground=wizardData.customBackground;else delete item.customBackground;
  delete item.platinum; delete item.provider;
  if(wizardData.location==="library"){item.status=wizardData.status;item.rating=wizardData.rating;}else{delete item.status;delete item.rating;delete item.platinumDone;}
  reorderAndInsert(target,item,wizardData.position);
  if(editingGame || (item.status==="completed" && wizardData.location==="library")) {
    activities.unshift({type:item.status==="completed"?"completed":"updated",gameName:item.name,title:editingGame?`Actualizaste ${item.name}`:`Completaste ${item.name}`,description:"",date:new Date().toISOString(),createdAt:new Date().toISOString()});
  }
  saveData();
  if(document.body.dataset.page==="library"){const view=wizardData.location==="wishlist"?"wishlist":"library";setLibraryView(view,false);const url=new URL(location.href);url.searchParams.set("page","library");if(view==="wishlist")url.searchParams.set("view","wishlist");else url.searchParams.delete("view");history.replaceState({page:"library",view},"",url.pathname+url.search);}
  renderAll();closeWizard();toast(wasEditing?"Cambios guardados.":"Juego añadido.");
}

wizardProgress.addEventListener("click",event=>{
  const button=event.target.closest("[data-wizard-jump]"); if(!button)return;
  const target=Number(button.dataset.wizardJump); if(!Number.isInteger(target)||target<0||target>=getWizardFlow().length)return;
  if(target>0&&!wizardData.game){toast("Primero elegí un juego.");return;}
  if(!captureWizardInputs())return;
  wizardStep=target; renderWizard();
});
wizardBack.addEventListener("click",()=>{if(wizardStep>0){wizardStep--;renderWizard();}});
wizardNext.addEventListener("click",()=>{if(!captureWizardInputs())return;const flow=getWizardFlow();if(wizardStep<flow.length-1){wizardStep++;renderWizard();}else finishWizard();});

document.addEventListener("click",e=>{if(e.target.closest("#libraryAdd"))openWizard(null,new URLSearchParams(location.search).get("view")==="wishlist"?"wishlist":"library");});
document.getElementById("closeAdd")?.addEventListener("click",closeWizard);
modal.addEventListener("click",e=>{if(e.target===modal)closeWizard();});
document.addEventListener("click",e=>{const edit=e.target.closest("[data-edit]"),remove=e.target.closest("[data-remove]");if(edit){const source=edit.dataset.source,list=source==="library"?library:wishlist,game=list.find(g=>String(g.id)===edit.dataset.edit);if(game)openWizard(game,source);}if(remove){const source=remove.dataset.source,list=source==="library"?library:wishlist,index=list.findIndex(g=>String(g.id)===remove.dataset.remove);if(index<0)return;const removed=list[index];if(!confirm(`¿Querés quitar ${removed.name} de esta lista?`))return;list.splice(index,1);list.forEach(g=>{if(g.position>removed.position)g.position--;});saveData();renderAll();toast("Juego quitado de la lista.");}});
document.addEventListener("pointerover",e=>{const result=e.target.closest("[data-game-id]");if(!result||result.contains(e.relatedTarget))return;const game=searchResults.find(g=>g.id===result.dataset.gameId);if(!game)return;hoveredSearchGameId=game.id;setPreviewFromHover(game);});
document.addEventListener("pointerout",e=>{const result=e.target.closest("[data-game-id]");if(result&&(!e.relatedTarget||!result.contains(e.relatedTarget))){if(hoveredSearchGameId===result.dataset.gameId)hoveredSearchGameId=null;setPreviewFromHover(wizardData.game);}});
document.addEventListener("click",async e=>{const result=e.target.closest("[data-game-id]");if(!result)return;const game=searchResults.find(g=>g.id===result.dataset.gameId);if(!game)return;wizardData.game={...game};renderPreview();wizardNext.disabled=true;const enriched=await enrichArtwork(wizardData.game);if(wizardData.game?.id===enriched.id){wizardData.game={...enriched};renderPreview();renderSearchResults();wizardNext.disabled=false;}});
