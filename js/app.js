/**
 * Explora Mall – PWA Vanilla JS (primer mall: Westland)
 * Estructura base · Diciembre 2026
 */

// ===== State =====
let allStores = [];
let filteredStores = [];
let currentStore = null;
let deferredPrompt = null;
let zonasCatalogo = [];     // de tiendas.json → zonas_mapa
let mapReady = null;        // Promise del SVG cargado
let pisoActual = "PB";
const SVG_NS = "http://www.w3.org/2000/svg";
// Westland: cada sector de color tiene su entrada del mismo número
const SECTOR_POR_ENTRADA = { 1: "amarillo", 2: "turquesa", 3: "rojo", 4: "limon", 5: "celeste", 6: "violeta", 7: "azul" };
const NOMBRE_SECTOR = { amarillo: "Amarillo", turquesa: "Turquesa", rojo: "Rojo", limon: "Limón", celeste: "Celeste", violeta: "Violeta", azul: "Azul" };

// ===== DOM =====
const $ = (sel) => document.querySelector(sel);
const searchInput = $("#search-input");
const btnClear = $("#btn-clear");
const filterPlanta = $("#filter-planta");
const filterCategoria = $("#filter-categoria");
const resultsCount = $("#results-count");
const storeList = $("#store-list");
const detailPanel = $("#detail-panel");
const detailContent = $("#detail-content");
const btnCloseDetail = $("#btn-close-detail");
const btnMap = $("#btn-map");
const mapPanel = $("#map-panel");
const btnCloseMap = $("#btn-close-map");
const offlineBanner = $("#offline-banner");
const btnInstall = $("#btn-install");
const mapHost = $("#map-svg-host");
const mapSheet = $("#map-sheet");
const mapTitle = $("#map-title");
const mapTabs = document.querySelectorAll(".map-tab");

// ===== Init =====
async function init() {
  setupNetworkStatus();
  setupInstallPrompt();
  await loadData();
  setupEventListeners();
  renderCategories();
  applyFilters();
  registerServiceWorker();
}

// ===== Data =====
async function loadData() {
  try {
    const res = await fetch("data/tiendas.json");
    if (!res.ok) throw new Error("No se pudo cargar el JSON");
    const data = await res.json();
    allStores = (data.tiendas || data.tiendas_ejemplo || []).filter((t) => t.activo !== false);
    zonasCatalogo = data.zonas_mapa || [];
    // Ordenar alfabéticamente
    allStores.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  } catch (err) {
    console.error("Error cargando datos:", err);
    storeList.innerHTML = `
      <div class="empty-state">
        <p>No se pudieron cargar las tiendas.</p>
        <p>Revisa que el archivo data/tiendas.json exista.</p>
      </div>`;
  }
}

// ===== Filters & Search =====
function applyFilters() {
  const query = sinAcentos(searchInput.value.trim());
  const planta = filterPlanta.value;
  const categoria = filterCategoria.value;

  filteredStores = allStores.filter((store) => {
    // Texto
    const matchText =
      !query ||
      [store.nombre, store.nombre_alternativo, store.categoria, store.subcategoria, store.referencia, store.codigo_local]
        .filter(Boolean)
        .some((campo) => sinAcentos(campo).includes(query));

    // Planta
    const matchPlanta = !planta || store.planta === planta;

    // Categoría
    const matchCategoria = !categoria || store.categoria === categoria;

    return matchText && matchPlanta && matchCategoria;
  });

  renderList();
  updateResultsCount();
}

function renderCategories() {
  const cats = [...new Set(allStores.map((s) => s.categoria).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "es")
  );

  cats.forEach((cat) => {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    filterCategoria.appendChild(opt);
  });
}

function updateResultsCount() {
  const total = filteredStores.length;
  resultsCount.textContent =
    total === 0
      ? "No se encontraron tiendas"
      : total === 1
      ? "1 tienda encontrada"
      : `${total} tiendas encontradas`;
}

// ===== Render list =====
function renderList() {
  if (filteredStores.length === 0) {
    storeList.innerHTML = `
      <div class="empty-state">
        <p>No hay resultados</p>
        <p>Prueba con otro término o quita los filtros</p>
      </div>`;
    return;
  }

  storeList.innerHTML = filteredStores
    .map(
      (store) => `
    <article class="store-card" data-id="${store.id}" role="button" tabindex="0">
      <h3>${escapeHtml(store.nombre)}</h3>
      <div class="store-meta">
        ${store.planta ? `<span class="badge badge-${store.planta.toLowerCase()}">${store.planta}</span>` : ""}
        ${
          store.sector
            ? `<span class="badge badge-sector sector-${escapeHtml(store.sector)}">${escapeHtml(NOMBRE_SECTOR[store.sector] || store.sector)}</span>`
            : store.pasillo
            ? `<span class="badge badge-pasillo">${escapeHtml(store.pasillo)}</span>`
            : ""
        }
        <span>${escapeHtml(store.categoria || "")}</span>
      </div>
    </article>`
    )
    .join("");
}

// ===== Detail =====
function showDetail(id) {
  const store = allStores.find((s) => s.id === id);
  if (!store) return;

  currentStore = store;

  detailContent.innerHTML = `
    <h2>${escapeHtml(store.nombre)}</h2>
    <p class="categoria">${escapeHtml(store.categoria || "")}${store.subcategoria ? " · " + escapeHtml(store.subcategoria) : ""}</p>

    ${
      store.referencia
        ? `<div class="referencia-box">
            <strong>Cómo llegar</strong>
            ${escapeHtml(store.referencia)}
          </div>`
        : ""
    }

    <div class="detail-grid">
      ${
        store.planta
          ? `<div class="detail-item">
              <label>Planta</label>
              <span>${store.planta === "PB" ? "Planta Baja" : "Planta Alta"}</span>
            </div>`
          : ""
      }
      ${
        store.sector
          ? `<div class="detail-item">
              <label>Sector</label>
              <span><i class="punto-sector sector-${escapeHtml(store.sector)}"></i>${escapeHtml(etiquetaSector(store.sector))}</span>
            </div>`
          : ""
      }
      ${
        store.pasillo && !store.sector
          ? `<div class="detail-item">
              <label>Pasillo</label>
              <span>${escapeHtml(store.pasillo)}${store.color_pasillo ? ` (${escapeHtml(store.color_pasillo)})` : ""}</span>
            </div>`
          : ""
      }
      ${
        store.entrada_cercana
          ? `<div class="detail-item">
              <label>Entrada más cercana</label>
              <span>${escapeHtml(String(store.entrada_cercana))}</span>
            </div>`
          : ""
      }
      ${
        store.codigo_local
          ? `<div class="detail-item">
              <label>Código de local</label>
              <span>${escapeHtml(store.codigo_local)}</span>
            </div>`
          : ""
      }
      ${
        store.horario
          ? `<div class="detail-item">
              <label>Horario</label>
              <span>
                Lun–Vie: ${escapeHtml(store.horario.lunes_viernes || "—")}<br>
                Sábado: ${escapeHtml(store.horario.sabado || "—")}<br>
                Domingo: ${escapeHtml(store.horario.domingo || "—")}
              </span>
            </div>`
          : ""
      }
      ${
        store.telefono || store.whatsapp
          ? `<div class="detail-item">
              <label>Contacto</label>
              <span>
                ${store.telefono ? `Tel: ${escapeHtml(store.telefono)}<br>` : ""}
                ${store.whatsapp ? `WhatsApp: ${escapeHtml(store.whatsapp)}` : ""}
              </span>
            </div>`
          : ""
      }
    </div>

    <button class="btn-ver-mapa" id="btn-ver-mapa" type="button">📍 Ver en el mapa</button>

    ${
      store.verificado === false
        ? `<p class="aviso-sin-verificar">Ubicación sin confirmar en el mall. Puede haber cambiado.</p>`
        : ""
    }

    ${store.notas ? `<p style="font-size:0.9rem;color:var(--text-muted)">${escapeHtml(store.notas)}</p>` : ""}
  `;

  $("#btn-ver-mapa").addEventListener("click", () => openMap(store));

  detailPanel.classList.remove("hidden");
}

function closeDetail() {
  detailPanel.classList.add("hidden");
  currentStore = null;
}

// ===== Map =====
// Carga el SVG una sola vez y lo inserta inline para poder manipularlo.
function loadMap() {
  if (!mapReady) {
    mapReady = fetch("data/mapa.svg")
      .then((res) => {
        if (!res.ok) throw new Error("No se pudo cargar el mapa");
        return res.text();
      })
      .then((svgText) => {
        mapHost.innerHTML = svgText;
        const svg = mapHost.querySelector("svg");
        svg.setAttribute("role", "img");
        svg.removeAttribute("width");
        svg.removeAttribute("height");
        svg.querySelectorAll(".zona").forEach((z) => {
          z.setAttribute("tabindex", "0");
          z.setAttribute("role", "button");
          z.setAttribute("aria-label", nombreZona(z.dataset.zona));
        });
        svg.addEventListener("click", onZonaClick);
        svg.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onZonaClick(e);
          }
        });
        return svg;
      })
      .catch((err) => {
        console.error(err);
        mapHost.innerHTML = `<p class="map-loading">No se pudo cargar el mapa.</p>`;
        mapReady = null;
        throw err;
      });
  }
  return mapReady;
}

async function openMap(store = currentStore) {
  mapPanel.classList.remove("hidden");
  try {
    await loadMap();
  } catch {
    return;
  }
  if (store) highlightStore(store);
  else clearHighlight();
}

function closeMap() {
  mapPanel.classList.add("hidden");
}

function getSvg() {
  return mapHost.querySelector("svg");
}

function getZonaEl(id) {
  const svg = getSvg();
  return svg ? svg.querySelector(`.zona[data-zona="${CSS.escape(id)}"]`) : null;
}

function pisoDeZona(id) {
  const el = getZonaEl(id);
  const piso = el && el.closest(".piso");
  return piso ? piso.dataset.piso : null;
}

function nombreZona(id) {
  const z = zonasCatalogo.find((z) => z.id === id);
  return z ? z.nombre : id;
}

function setPiso(piso) {
  const svg = getSvg();
  if (!svg) return;
  pisoActual = piso;
  svg.querySelectorAll(".piso").forEach((g) => {
    g.style.display = g.dataset.piso === piso ? "" : "none";
  });
  mapTabs.forEach((t) => {
    const on = t.dataset.piso === piso;
    t.classList.toggle("activa", on);
    t.setAttribute("aria-selected", String(on));
  });
}

/**
 * Zonas del mapa de una tienda.
 * 1) Usa "zona_mapa" del JSON si existe.
 * 2) Si no, la deduce de sector / pasillo / entrada_cercana (así las tiendas
 *    nuevas funcionan aunque nadie haya llenado zona_mapa todavía).
 */
function zonasDeTienda(store) {
  let ids = Array.isArray(store.zona_mapa) ? store.zona_mapa.slice() : [];
  if (ids.length === 0) {
    const sector = sectorDeTienda(store);
    if (sector) ids.push(`sector-${sector}`);
    if (store.entrada_cercana != null) {
      const e = normalizar(String(store.entrada_cercana));
      ids.push(e === "principal" ? "entrada-1" : `entrada-${e}`);
    }
  }
  return [...new Set(ids)].filter((id) => getZonaEl(id));
}

// Sector de color: campo "sector", o deducido del pasillo ("Rojo", "1"…) o de la entrada
function sectorDeTienda(store) {
  if (store.sector) return store.sector;
  if (store.pasillo) {
    const p = normalizar(store.pasillo).replace(/^pasillo-/, "");
    if (NOMBRE_SECTOR[p]) return p;
    const n = parseInt(p, 10);
    if (SECTOR_POR_ENTRADA[n]) return SECTOR_POR_ENTRADA[n];
  }
  const e = parseInt(store.entrada_cercana, 10);
  return SECTOR_POR_ENTRADA[e] || null;
}

function etiquetaSector(sector) {
  if (!sector) return "";
  const entrada = Object.keys(SECTOR_POR_ENTRADA).find((k) => SECTOR_POR_ENTRADA[k] === sector);
  return `Sector ${NOMBRE_SECTOR[sector]}${entrada ? ` · Entrada ${entrada}` : ""}`;
}

function clearHighlight() {
  const svg = getSvg();
  if (!svg) return;
  svg.classList.remove("con-seleccion");
  svg.querySelectorAll(".zona.activa, .zona.principal").forEach((z) =>
    z.classList.remove("activa", "principal")
  );
  svg.querySelector("#capa-pin").innerHTML = "";
  mapTitle.textContent = "Mapa esquemático";
  mapSheet.innerHTML = `<p class="map-sheet-hint">Toca una zona del mapa para ver qué tiendas hay ahí.</p>`;
}

function highlightStore(store) {
  clearHighlight();
  const svg = getSvg();
  const zonas = zonasDeTienda(store);
  mapTitle.textContent = store.nombre;

  if (zonas.length === 0) {
    setPiso(store.planta || pisoActual);
    mapSheet.innerHTML = `
      <p class="map-sheet-hint">Todavía no tenemos la ubicación de <strong>${escapeHtml(store.nombre)}</strong> en el mapa.</p>
      ${store.referencia ? `<p class="map-sheet-ref">${escapeHtml(store.referencia)}</p>` : ""}`;
    return;
  }

  // El piso lo manda la zona principal (la primera)
  setPiso(pisoDeZona(zonas[0]) || store.planta || "PB");
  svg.classList.add("con-seleccion");
  zonas.forEach((id, i) => {
    const el = getZonaEl(id);
    el.classList.add("activa");
    if (i === 0) el.classList.add("principal");
  });
  placePin(zonas[0]);

  const otrasEnOtroPiso = zonas.filter((id) => pisoDeZona(id) !== pisoActual);
  mapSheet.innerHTML = `
    <p class="map-sheet-ref"><strong>${escapeHtml(store.nombre)}</strong> · ${escapeHtml(
      store.referencia || nombreZona(zonas[0])
    )}</p>
    ${
      otrasEnOtroPiso.length
        ? `<p class="map-sheet-hint">También relacionado: ${otrasEnOtroPiso.map(nombreZona).map(escapeHtml).join(", ")} (otra planta)</p>`
        : ""
    }`;

  const el = getZonaEl(zonas[0]);
  requestAnimationFrame(() => el.scrollIntoView?.({ block: "center", inline: "center", behavior: "smooth" }));
}

function placePin(zonaId) {
  const el = getZonaEl(zonaId);
  const capa = getSvg().querySelector("#capa-pin");
  const forma = el.querySelector("rect") || el;
  const b = forma.getBBox();
  const x = b.x + b.width / 2;
  const y = b.y + b.height / 2;

  const g = document.createElementNS(SVG_NS, "g");
  g.setAttribute("class", "pin");
  g.setAttribute("transform", `translate(${x} ${y})`);
  g.innerHTML = `
    <circle class="pin-onda" r="14" />
    <path d="M0 0 C-4 -10 -16 -18 -16 -30 A16 16 0 1 1 16 -30 C16 -18 4 -10 0 0 Z"
          fill="#d63384" stroke="#fff" stroke-width="3" />
    <circle cy="-30" r="6" fill="#fff" />`;
  capa.appendChild(g);
}

function onZonaClick(e) {
  const zonaEl = e.target.closest(".zona");
  if (!zonaEl) return;
  const id = zonaEl.dataset.zona;

  clearHighlight();
  const svg = getSvg();
  svg.classList.add("con-seleccion");
  zonaEl.classList.add("activa", "principal");
  mapTitle.textContent = nombreZona(id);

  const tiendas = allStores.filter((s) => zonasDeTienda(s).includes(id));
  mapSheet.innerHTML = tiendas.length
    ? `<p class="map-sheet-title">${escapeHtml(nombreZona(id))} · ${tiendas.length} ${tiendas.length === 1 ? "tienda" : "tiendas"}</p>
       <ul class="map-sheet-list">
         ${tiendas
           .map((s) => `<li><button type="button" data-id="${escapeHtml(s.id)}">${escapeHtml(s.nombre)}</button></li>`)
           .join("")}
       </ul>`
    : `<p class="map-sheet-title">${escapeHtml(nombreZona(id))}</p>
       <p class="map-sheet-hint">Aún no hay tiendas registradas en esta zona.</p>`;
}

// ===== Events =====
function setupEventListeners() {
  // Search
  searchInput.addEventListener("input", () => {
    btnClear.classList.toggle("hidden", !searchInput.value);
    applyFilters();
  });

  btnClear.addEventListener("click", () => {
    searchInput.value = "";
    btnClear.classList.add("hidden");
    applyFilters();
    searchInput.focus();
  });

  // Filters
  filterPlanta.addEventListener("change", applyFilters);
  filterCategoria.addEventListener("change", applyFilters);

  // Store cards (delegation)
  storeList.addEventListener("click", (e) => {
    const card = e.target.closest(".store-card");
    if (card) showDetail(card.dataset.id);
  });

  storeList.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      const card = e.target.closest(".store-card");
      if (card) {
        e.preventDefault();
        showDetail(card.dataset.id);
      }
    }
  });

  // Detail
  btnCloseDetail.addEventListener("click", closeDetail);

  // Map
  btnMap.addEventListener("click", () => openMap());
  btnCloseMap.addEventListener("click", closeMap);

  mapTabs.forEach((tab) =>
    tab.addEventListener("click", () => {
      clearHighlight();
      setPiso(tab.dataset.piso);
    })
  );

  // Tienda elegida desde la hoja de una zona
  mapSheet.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-id]");
    if (!btn) return;
    const store = allStores.find((s) => s.id === btn.dataset.id);
    if (!store) return;
    showDetail(store.id);
    highlightStore(store);
  });

  // Escape key
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!mapPanel.classList.contains("hidden")) closeMap();
      else if (!detailPanel.classList.contains("hidden")) closeDetail();
    }
  });
}

// ===== PWA: Install =====
function setupInstallPrompt() {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    btnInstall.classList.remove("hidden");
  });

  btnInstall.addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      btnInstall.classList.add("hidden");
    }
    deferredPrompt = null;
  });
}

// ===== Network status =====
function setupNetworkStatus() {
  const update = () => {
    offlineBanner.classList.toggle("hidden", navigator.onLine);
  };
  window.addEventListener("online", update);
  window.addEventListener("offline", update);
  update();
}

// ===== Service Worker =====
async function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    try {
      await navigator.serviceWorker.register("sw.js");
      console.log("Service Worker registrado");
    } catch (err) {
      console.warn("SW no registrado:", err);
    }
  }
}

// ===== Utils =====
function sinAcentos(str) {
  return String(str).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function normalizar(str) {
  return String(str)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// ===== Start =====
init();
