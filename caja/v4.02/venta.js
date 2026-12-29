/* CAJA · DA BOX · venta.js (v3.89) · 9–10 · venta, calculadora, cobro, descuentos, cuenta corriente, avisos de error, pausa, gastos
   Se carga desde caja-rapida.html / caja-beta.html en orden: nucleo → venta → ticket → barra → presupuestos → copias → cierre → conexion → reloj → arranque.
   Todo comparte el mismo ámbito (antes era un solo bloque adentro del HTML). */
"use strict";
/* =====================================================================
   9. VENTA
   ===================================================================== */
const q = $("#q");
function focusQ(){ q.focus(); }
function parseQ(v){ const m=v.match(/^\s*(\d+(?:[.,]\d+)?)\s*[*xX]\s*(.*)$/); return m ? {qty:toNum(m[1])||1, text:m[2]} : {qty:1, text:v}; }
const MAX_LISTA = 60;                    // cuántos resultados se dibujan (el total siempre se informa)
function buscar(texto, conFijos=true){   // devuelve TODOS los que coinciden, ordenados
  const t = norm(texto).trim(); if(!t) return [];
  const toks = t.split(/\s+/), base = conFijos ? pool : pool.slice(FIJOS.length);
  const exact = base.filter(p => p._codes.includes(t));            // código o código alternativo exacto
  /* parte de un código (sin lectora): solo números de 4 dígitos o más, para no llenar de ruido búsquedas como "cuaderno 50".
     Primero los códigos que TERMINAN así (lo más común: tipear los últimos dígitos del código de barras) */
  const parcial = /^\d{4,}$/.test(t) ? base.filter(p => !exact.includes(p) && p._codes.some(c => c.includes(t)))
    .sort((a,b) => (a._codes.some(c => c.endsWith(t)) ? 0 : 1) - (b._codes.some(c => c.endsWith(t)) ? 0 : 1)) : [];
  const r = base.filter(p => toks.every(k => p._k.includes(k)));
  r.sort((a,b) => (norm(a.nombre).startsWith(toks[0])?0:1) - (norm(b.nombre).startsWith(toks[0])?0:1) || a.nombre.localeCompare(b.nombre));
  return [...exact, ...parcial, ...r.filter(p => !exact.includes(p) && !parcial.includes(p))];
}
let foundTotal = 0;
/* ---------- 📋 DE LISTA (v3.48) ----------
   Si lo que buscan NO está en el catálogo, se ofrece lo que hay en las listas de los proveedores: solo nombre y precio de venta
   (promedio entre proveedores, por unidad). La planilla nunca manda costos ni nombres de proveedor. Se vende como cualquier
   producto (código LISTA, categoría DE LISTA): así en Ventas se ve qué conviene sumar al catálogo.
   Las listas se bajan una vez (~2 MB) y quedan en esta PC; se actualizan solas si Roman sube una lista nueva. */
const LST = {items:null, cargando:false, error:false}, LST_HORAS = 6, LST_MAX = 8;
let listaPedida = "", listaTxt = "";
const LDB = (() => { let db = null; const abrir = () => db || (db = new Promise((ok, mal) => { try{ const r = indexedDB.open("dabox-caja-listas", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); }catch(e){ mal(e); } }));
  const tx = (m, f) => abrir().then(d => new Promise((ok, mal) => { const t = d.transaction("kv", m), x = f(t.objectStore("kv")); t.oncomplete = () => ok(x && x.result); t.onerror = () => mal(t.error); }));
  return {get: k => tx("readonly", st => st.get(k)).catch(() => null), set: (k, v) => tx("readwrite", st => st.put(v, k)).catch(() => null)}; })();
const LVAC = new Set(["de","del","la","el","con","para","por","sin","los","las","y","x","c","p","u","un","unid","unidad","hjs","hj","hojas","cm","mm","mts","mt","gr","grs"]);
const lPal = t => norm(t).replace(/[^a-z0-9ñ]+/g, " ").split(" ").filter(w => w.length > 1 && !LVAC.has(w) && !/^\d+$/.test(w));
const lNum = t => (norm(t).match(/\d+/g) || []).sort().join(",");
const lPrep = items => items.map(r => ({nombre: String(r[0]), precio: +r[1] || 0, suelto: +r[2] || 0, u: +r[3] || 0, k: norm(r[0]), w: new Set(lPal(r[0])), n: lNum(r[0])}));   // v3.49: [nombre, entero, suelto, unidades]
const DEMO_LISTAS = [["Goma de borrar Maped Mini x36", 19800, 550, 36], ["Minas 0,5 HB tubito x12", 1200, 100, 12], ["Tijera Maped Essentials 13 cm", 1700], ["Tijera Maped Essentials 13 cm Pulse", 1900], ["Goma de borrar Maped Mini Technic 300", 550], ["Calculadora científica Talbot 240 funciones", 18750], ["Lupa escolar 60 mm", 2350]];
async function cargarListas(){
  if(LST.cargando) return; LST.cargando = true;
  try{
    if(DEMO){ LST.items = lPrep(DEMO_LISTAS); return; }
    const g = await LDB.get("listas"); if(g && g.items) LST.items = lPrep(g.items);
    if(cfg.url && (!g || Date.now() - (g.fecha || 0) > LST_HORAS * 36e5)){
      const r = await api("prov-venta", g ? {v: g.version} : {});
      if(r.igual && g){ g.fecha = Date.now(); LDB.set("listas", g); }
      else if(r.items){ LST.items = lPrep(r.items); LDB.set("listas", {version: r.version, items: r.items, fecha: Date.now()}); }
    }
    LST.error = false;
  }catch(e){ LST.error = !LST.items; }                 // sin conexión o script viejo: si había listas guardadas, se usan igual
  finally{ LST.cargando = false; if(q.value.trim()) search(); }
}
function buscarListas(texto){
  if(!LST.items) return [];
  const toks = norm(texto).trim().split(/\s+/).filter(Boolean); if(!toks.length) return [];
  let r = LST.items.filter(x => toks.every(t => x.k.includes(t)));
  if(!r.length && toks.length >= 2){ const min = Math.ceil(toks.length * 0.6); r = LST.items.filter(x => toks.filter(t => x.k.includes(t)).length >= min); }
  r = r.slice(0, 300).sort((a, b) => (a.k.startsWith(toks[0]) ? 0 : 1) - (b.k.startsWith(toks[0]) ? 0 : 1) || a.nombre.length - b.nombre.length);
  const grupos = [];                                   // el mismo producto en varias listas → un solo renglón con el precio promedio
  for(const x of r){
    const g = grupos.find(g => g.n === x.n && (() => { let k = 0; for(const w of x.w) if(g.w.has(w)) k++; return k / (g.w.size + x.w.size - k) >= 0.6; })());
    if(g){ g.precios.push(x.precio); if(x.suelto) g.sueltos.push(x.suelto); } else grupos.push({nombre: x.nombre, w: x.w, n: x.n, u: x.u, precios: [x.precio], sueltos: x.suelto ? [x.suelto] : []});
    if(grupos.length >= LST_MAX * 3) break;
  }
  const prom = l => Math.round(l.reduce((a, b) => a + b, 0) / l.length / 50) * 50;
  /* v3.49: si viene en pack (x12, x36…) salen 2 renglones: ENTERO (el pack como se vende) y SUELTO (1 unidad). El cajero elige; en Ventas queda cuál fue */
  return grupos.slice(0, LST_MAX).flatMap(g => { const e = {cod: "LISTA", nombre: g.nombre, cat: "DE LISTA", _lista: true, _n: g.precios.length, precio: prom(g.precios)};
    if(!g.sueltos.length || !(g.u > 1)) return [e];
    return [{...e, _sub: `Entero: el pack de ${g.u}`}, {...e, nombre: g.nombre.replace(/\s*x\s*\d+\s*$/i, "") + " · suelto", precio: prom(g.sueltos), _sub: `Suelto: 1 de ${g.u}`}]; });
}
function search(){
  const txt = parseQ(q.value).text, todos = buscar(txt);
  if(sinCargar && norm(txt).trim()) sinCargar = "";   // v3.58: al escribir, se va el aviso
  if(norm(txt).trim() !== listaTxt){ listaTxt = norm(txt).trim(); listaPedida = ""; }
  const quiereListas = listaTxt.length >= 3 && (!todos.length || listaPedida === listaTxt);
  if(quiereListas && !LST.items && !LST.error) cargarListas();
  const extra = quiereListas ? buscarListas(txt) : [];
  foundTotal = todos.length; found = todos.slice(0, MAX_LISTA);
  if(extra.length) found = found.concat(extra);
  else if(todos.length && listaTxt.length >= 3 && listaPedida !== listaTxt) found.push({_mas: true});   // "¿no es ninguno? buscar en listas"
  sel = 0; renderResults();
}
function renderResults(){
  $("#tab-venta").classList.toggle("buscando", !!q.value.trim());   // v3.96: escribiendo, se esconden categorías y favoritos: los resultados quedan pegados al buscador
  const ul = $("#results");
  if(sinCargar){ ul.innerHTML = `<li class="sincargar" role="status"><b>❓ El código ${esc(sinCargar)} no está cargado</b>Buscalo por nombre o usá una categoría de arriba. Ya se le avisó a Roman: no hace falta hacer nada más.</li>`; return; }
  if(!q.value.trim()){ ul.innerHTML=""; return; }
  const buscandoL = listaTxt.length >= 3 && (!foundTotal || listaPedida === listaTxt) && LST.cargando && !found.some(p => p._lista);
  if(!found.length){ ul.innerHTML = buscandoL ? `<li class="empty" style="display:block">⏳ No está en el catálogo. Buscando en las listas de proveedores…</li>`
    : `<li class="empty" style="display:block">🤔 Sin resultados${listaTxt.length >= 3 && LST.items ? " (tampoco en las listas de proveedores)" : ""}. Usá una categoría de arriba.</li>`; return; }
  const iL = found.findIndex(p => p._lista);
  ul.innerHTML = found.map((p,i) => p._mas ? `<li class="mas" role="option" data-i="${i}" aria-selected="${i===sel}">🔎 ¿No es ninguno? Buscar en las listas de proveedores</li>`
    : p._lista ? `${i === iL ? `<li class="sep">📋 No está en el catálogo · precio sugerido de las listas de proveedores</li>` : ""}<li class="lista" role="option" data-i="${i}" aria-selected="${i===sel}" title="Precio promedio de ${p._n} lista${p._n > 1 ? "s" : ""} de proveedores. Se vende como DE LISTA."><span class="nom">${esc(p.nombre)}</span><span class="sub">${p._sub ? esc(p._sub) + " · " : ""}De lista · no está en el catálogo</span><span class="pr">${money(p.precio)}</span></li>`
    : `<li role="option" data-i="${i}" aria-selected="${i===sel}"><span class="nom">${esc(p.nombre)}</span><span class="sub">${esc(p.cod)}${p.cat ? " · "+esc(p.cat) : ""}${p.combo ? " · "+comboTxt(p.combo) : ""}</span>${p._open ? '<span class="open">precio abierto</span>' : `<span class="pr">${enRevision(p.cod) ? '<span class="revision">🔔 revisar</span> ' : ""}${money(p.precio)}</span>`}</li>`).join("")
    + (foundTotal ? `<li class="cuenta">${foundTotal > MAX_LISTA ? `Mostrando ${MAX_LISTA} de ${foundTotal} · escribí otra palabra para achicar` : `${foundTotal} resultado${foundTotal>1?"s":""}`}</li>` : "");
  const s = ul.querySelector('[aria-selected="true"]'); if(s) s.scrollIntoView({block:"nearest"});
}
$("#results").addEventListener("mousedown", e => { const li=e.target.closest("li[data-i]"); if(!li) return; e.preventDefault(); agregar(found[+li.dataset.i], parseQ(q.value).qty); });

$("#fijos").addEventListener("click", e => { const b=e.target.closest("button"); if(b) agregar(pool[+b.dataset.i], parseQ(q.value).qty); });
/* ⭐ FAVORITOS DEL CAJERO: hasta 3 productos (se marcan con ☆ en Catálogo). Se guardan en la hoja Empleados (columna Favoritos):
   siguen a la persona en cualquier sucursal y PC. Atajo: Alt + el número que sigue a los botones fijos. */
const MAX_FAVS = 3;
const favsDe = n => ((empleados().find(x => x.nombre === n) || {}).favs || []).slice(0, MAX_FAVS);
const favPool = () => { const n = cfg.turno && cfg.turno.cajero; return n ? favsDe(n).map(c => pool.slice(FIJOS.length).find(p => p.cod === c)).filter(Boolean) : []; };
const esFav = p => !!(cfg.turno && favsDe(cfg.turno.cajero).includes(p.cod));
function renderFavs(){
  const l = favPool(), box = $("#favs"); box.hidden = !l.length;
  box.innerHTML = l.length ? `<span class="t">⭐ Mis favoritos</span>` + l.map((p,i) => `<button class="btn soft sm" data-fv="${i}" type="button" title="${esc(p.nombre)} · ${money(p.precio)}">${esc(p.nombre.length > 26 ? p.nombre.slice(0,24) + "…" : p.nombre)}${FIJOS.length + i < 9 ? `<kbd>Alt+${FIJOS.length + i + 1}</kbd>` : ""}</button>`).join("") : "";
}
$("#favs").addEventListener("click", e => { const b = e.target.closest("[data-fv]"); if(b) agregar(favPool()[+b.dataset.fv], parseQ(q.value).qty); });
function toggleFav(p){
  if(!turnoAbierto()){ toast("Abrí turno para elegir tus favoritos"); return; }
  const n = cfg.turno.cajero, f = favsDe(n), ya = f.includes(p.cod);
  if(!ya && f.length >= MAX_FAVS){ toast(`Máximo ${MAX_FAVS} favoritos: sacá uno (tocá su ⭐)`, 4000); return; }
  const nuevos = ya ? f.filter(c => c !== p.cod) : [...f, p.cod];
  if(cat && cat.empleados){ cat.empleados = empleados().map(x => x.nombre === n ? {...x, favs:nuevos} : x); guardar("catalog", cat); }
  if(cfg.url && !DEMO) post({tipo:"favoritos", nombre:n, favs:nuevos.join(",")}).catch(()=>{});
  renderFavs(); renderCatalogo(); toast(ya ? "Sacado de tus favoritos" : `⭐ ${p.nombre}: en tus favoritos (en Venta)`);
}

function agregar(p, qty){
  if(!p || !$("#cobro").hidden) return;
  if(p._mas){ listaPedida = listaTxt; search(); const i = found.findIndex(x => x._lista); if(i >= 0){ sel = i; renderResults(); } return; }   // 🔎 buscar en listas
  const ex = !p._open && cart.find(l => l.cod === p.cod && l.nombre === p.nombre);
  if(ex) ex.cant += qty;
  else cart.push({cod:p.cod, nombre:p.nombre, cat:p.cat, cant:qty, precio:p._open?0:p.precio, open:p._open, ...(ccEdit ? {edit:true} : {}), ...(p.combo ? {combo:p.combo} : {})});
  q.value=""; found=[]; sinCargar=""; renderResults(); renderCart();
  if(!ex && p._open){ const ins=document.querySelectorAll("#lines input.price"); ins[ins.length-1].focus(); } else focusQ();
}
const total = () => Math.round(cart.reduce((a,b) => a + subt(b), 0));
function altoCarrito(){
  const c = $("#vact"); if(!c || $("#tab-venta").hidden) return;
  const top = Math.max(12, c.getBoundingClientRect().top); c.style.setProperty("--vact-h", Math.max(320, innerHeight - top - 14) + "px");
}
addEventListener("resize", altoCarrito); addEventListener("scroll", altoCarrito, {passive:true});
function renderCart(){
  $("#lines").innerHTML = (cart.length ? `<div class="hd"><span>Producto</span><span style="text-align:center">Cant.</span><span style="text-align:right">Subtotal</span><span></span></div>` : "") +
    cart.map((l,i) => `<li${ES_SENA(l) ? ' class="sena-l"' : ""}><span class="n" title="${esc(l.nombre)}${l.cod === "LISTA" ? " · de lista de proveedores (no está en el catálogo)" : ""}${l.combo ? " · combo " + escalones(l.combo).map(t => t.q + " x " + money(t.p)).join(" / ") : ""}">${l.cod === "LISTA" ? "📋 " : ""}${esc(l.nombre)}<span class="cb">${conCombo(l) ? " 🏷️ combo" : ""}</span>${l.open || l.edit ? `<input class="price${l.precio>0?"":" need"}" data-i="${i}" value="${l.precio||""}" placeholder="precio" inputmode="decimal" aria-label="Precio">` : `<small class="pu">${money(l.precio)} c/u</small>`}${l.open || ES_SERVICIO(l) || l.cod === "LISTA" ? "" : ` <button class="bell${enRevision(l.cod) ? " on" : ""}" data-bell="${i}" type="button" title="${enRevision(l.cod) ? "Precio en revisión" : "Avisar que el precio está mal"}">🔔</button>`}</span>
    ${ES_SENA(l) ? `<span class="step"></span>` : `<span class="step"><button class="mn" data-dec="${i}" type="button" tabindex="-1" aria-label="Uno menos">−</button><input class="qty" data-i="${i}" value="${l.cant}" inputmode="decimal" aria-label="Cantidad"><button class="mn" data-inc="${i}" type="button" tabindex="-1" aria-label="Uno más">+</button></span>`}
    <span class="s">${money(subt(l))}</span><button class="x" data-i="${i}" aria-label="Quitar">✕</button></li>`).join("");
  $("#tTotal").textContent = money(total());
  const prods = cart.filter(l => !ES_SENA(l)), u = prods.reduce((a,b)=>a+b.cant,0);   // v3.66: la seña no cuenta como producto
  $("#tItems").textContent = prods.length ? `${prods.length} producto${prods.length>1?"s":""} · ${u} u.` : cart.length ? "Seña" : "Sin productos";
  const hoyN = sales.filter(s => s.fecha===ymd(new Date()) && s.sucursal===cfg.suc && (s.pc||"")===(cfg.pc||"")).length + 1;
  $("#tBadge").textContent = (cfg.pc ? cfg.pc+"-" : "") + hoyN;
  $("#lines").scrollTop = $("#lines").scrollHeight;
  altoCarrito();
  renderUltima(); renderDesc(); renderCCTag(); renderAPresu();
}
$("#lines").addEventListener("input", e => {
  const i = +e.target.dataset.i; if(isNaN(i)) return;
  if(e.target.classList.contains("qty")) cart[i].cant = toNum(e.target.value) || 0;
  if(e.target.classList.contains("price")){ cart[i].precio = Math.round(toNum(e.target.value)); e.target.classList.toggle("need", !(cart[i].precio>0)); }
  $("#tTotal").textContent = money(total());
  e.target.closest("li").querySelector(".s").textContent = money(subt(cart[i]));
  e.target.closest("li").querySelector(".cb").textContent = conCombo(cart[i]) ? " 🏷️ combo" : "";
  renderDesc(); if(!$("#cobro").hidden) updVuelto();
});
$("#lines").addEventListener("keydown", e => { if(e.key==="Enter"||e.key==="Escape"){ e.preventDefault(); e.stopPropagation(); renderCart(); focusQ(); } });
$("#lines").addEventListener("click", e => {
  const st = e.target.closest("[data-inc],[data-dec]");   // − / + con el mouse
  if(st){ const l = cart[+(st.dataset.inc ?? st.dataset.dec)]; if(!l) return;
    l.cant = Math.max(1, Math.round((+l.cant || 0) + (st.dataset.inc != null ? 1 : -1)));
    renderCart(); if(!$("#cobro").hidden) updVuelto(); return; }
  const bl = e.target.closest("[data-bell]"); if(bl){ const l = cart[+bl.dataset.bell]; avisarPrecio({cod:l.cod, nombre:l.nombre, precio:l.precio}); return; }
  const b=e.target.closest(".x"); if(!b) return; cart.splice(+b.dataset.i,1); renderCart(); focusQ(); });

/* v3.58 · LECTOR DE CÓDIGOS. El lector "tipea" muy rápido (menos de 40 ms por tecla) y termina con Enter.
   · En la búsqueda: un código escaneado agrega SOLO el producto exacto (nunca uno parecido). Si no está cargado,
     se manda solo un aviso a Roman (una vez por código y por día en esta PC) y la venta sigue: el cajero no escribe nada.
   · En un campo de números (precio, cantidad, paga con, montos): no se toma, el campo vuelve a como estaba y,
     en Venta, el código pasa a la búsqueda. Así un EAN (779…) nunca queda como precio o como "paga con". */
const SCAN = {chars:"", t0:0, last:0, el:null, antes:null, tm:null}, SCAN_GAP = 60, SCAN_MIN = 6;
/* v3.59: código de barras = 8 a 14 números (EAN-8, UPC, EAN-13, DUN-14). Lectores sin Enter: si la ráfaga termina en la búsqueda, se toma sola */
const ES_COD = t => /^\d{8,14}$/.test(String(t).trim());
let qAuto = 0;
let qScan = false, sinCargar = "";
const campoNum = el => !!(el && el.matches && el.matches("input.mon, input.qty, input.price, input[inputmode=numeric], input[inputmode=decimal]") && el.id !== "fcDoc");   // v3.93: el DNI/CUIT de la factura no es un monto
document.addEventListener("keydown", e => {
  if(relojOv()) return;   // v3.85
  const ahora = performance.now();
  if(e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey){
    if(e.repeat || ahora - SCAN.last > SCAN_GAP){ SCAN.chars = ""; SCAN.t0 = ahora; SCAN.el = e.target; SCAN.antes = e.target && "value" in e.target ? e.target.value : null; }
    SCAN.chars += e.key; SCAN.last = ahora; qAuto = 0;   // si se tipeó algo después, el próximo Enter es de verdad
    clearTimeout(SCAN.tm);
    SCAN.tm = setTimeout(() => {                                  // v3.59: el lector terminó y no mandó Enter
      const n = SCAN.chars.length, rapido = n >= SCAN_MIN && (SCAN.last - SCAN.t0) / (n - 1) < SCAN_GAP;
      if(!rapido || document.activeElement !== q || !$("#cobro").hidden) return;
      const x = parseQ(q.value); if(!ES_COD(x.text)) return;
      SCAN.chars = ""; qAuto = performance.now(); agregarEscaneado(x.text, x.qty);
    }, 150);
    return;
  }
  if(e.key !== "Enter"){ if(e.key !== "Shift") SCAN.chars = ""; return; }
  clearTimeout(SCAN.tm);
  if(performance.now() - qAuto < 400){ qAuto = 0; e.preventDefault(); e.stopImmediatePropagation(); SCAN.chars = ""; return; }   // Enter tardío de un código ya tomado: no abre el cobro
  const esScan = SCAN.chars.length >= SCAN_MIN && ahora - SCAN.last < SCAN_GAP * 2, cod = SCAN.chars.trim(); SCAN.chars = "";
  if(!esScan) return;
  const el = e.target;
  if(el === q){ qScan = true; return; }                        // lo resuelve la búsqueda (solo exacto)
  if(!campoNum(el)) return;                                    // otros buscadores (catálogo, presupuesto, etiquetas) siguen igual
  e.preventDefault(); e.stopImmediatePropagation();
  if(SCAN.el === el && SCAN.antes !== null){ el._largo = 0; el.value = SCAN.antes; el.dispatchEvent(new Event("input", {bubbles:true})); }
  scanFuera(cod);
}, true);
/* números imposibles (10 cifras seguidas o más) en campos de números: se borran. CUIT/DNI queda afuera */
document.addEventListener("input", e => {
  const el = e.target; if(!campoNum(el) || el.id === "ncCuit") return;
  const ahora = performance.now();
  if(ahora - (el._largo || 0) < 400){ el._largo = ahora; el.value = ""; return; }   // lo que sigue llegando del mismo código también se borra
  if(/\d{10,}/.test(el.value.replace(/[.\s$]/g, ""))){ el._largo = ahora; el.value = ""; toast("⚠️ Número demasiado largo: ¿escaneaste un código? Se borró el campo", 4000); }
}, true);
function scanFuera(cod){
  if(!$("#cobro").hidden){ avisarCobro("Escaneaste un producto mientras cobrabas: tocá Esc para agregarlo"); return; }
  if(!$("#tab-venta").hidden){ q.value = cod; search(); agregarEscaneado(cod, 1); return; }
  toast("🔫 Eso fue un código de barras: no va en este campo. Quedó como estaba", 4000);
}
function agregarEscaneado(texto, qty){
  const t = norm(texto).trim(), p = t && pool.find(x => x._codes.includes(t));
  if(p){ sinCargar = ""; agregar(p, qty); return; }
  sinCargar = texto.trim(); q.value = ""; renderResults(); focusQ(); avisarCodigo(sinCargar);
}
function avisarCodigo(cod){   // va por la misma cola que 🔔 precio mal: si no hay internet, sale cuando vuelva
  const t = new Date(), hoy = ymd(t);
  if(errores.some(x => x.clase === "precio" && x.cod === cod && x.fecha === hoy && x.nombre === "❓ Código sin cargar")) return;   // ya avisado hoy
  const x = {clase:"precio", cod, nombre:"❓ Código sin cargar", precio:0, correcto:"",
    id:"E-"+cfg.suc.slice(0,3)+(cfg.pc||"")+"-"+t.getTime().toString(36), fecha:hoy, hora:hm(t), ts:t.getTime(),
    sucursal:cfg.suc, pc:cfg.pc||"", cajero:cfg.turno ? cfg.turno.cajero : "", texto:"Escaneado en la caja y no está en el catálogo (aviso automático)", version:VERSION};
  errores.push(x); guardar("errores", errores); encolar("error", x.id);
}
q.addEventListener("input", search);
q.addEventListener("keydown", e => {
  if(["ArrowDown","ArrowUp","Enter","Escape","Delete"].includes(e.key)) e.stopPropagation();
  if(e.key==="ArrowDown"){ e.preventDefault(); if(found.length){ sel=(sel+1)%found.length; renderResults(); } }
  else if(e.key==="ArrowUp"){ e.preventDefault(); if(found.length){ sel=(sel-1+found.length)%found.length; renderResults(); } }
  else if(e.key==="Enter"){ e.preventDefault();
    if(qScan || ES_COD(parseQ(q.value).text)){ qScan = false; const x = parseQ(q.value); agregarEscaneado(x.text, x.qty); return; }   // v3.58/3.59: código = solo exacto
    if(q.value.trim()){ if(found[sel]) agregar(found[sel], parseQ(q.value).qty); } else abrirCobro(); }
  else if(e.key==="Escape"){ q.value=""; sinCargar=""; search(); }
  else if(e.key==="Delete" && !q.value){ cart.pop(); renderCart(); }
});

function renderUltima(){   // la última venta queda a la vista con vuelto y botón de ticket
  const s = sales.find(x => x.id === ultimaId), box = $("#ultima");
  box.hidden = !s;                                       // queda abajo, discreta, hasta la próxima venta
  $("#tEmpty").hidden = cart.length > 0;
  if(box.hidden) return;
  const vuelto = s.medio==="efectivo" && s.pagaCon > s.total ? ` · vuelto ${money(s.pagaCon - s.total)}` : "";
  box.innerHTML = `<span>✓ Última venta ${nro(s)} · ${money(s.total)} · ${esc(medioVenta(s))}${vuelto}</span><button class="btn sm soft" data-tk="${esc(s.id)}">Ticket <kbd>F4</kbd></button>`;
}
$("#ultima").addEventListener("click", e => { const b=e.target.closest("[data-tk]"); if(b) abrirTicket(b.dataset.tk); });

/* =====================================================================
   9b. CALCULADORA (plegable). Cuenta segura, sin eval: + − × ÷ ( ) y %.
   El resultado pasa a la venta como Fotocopias / Librería / Varios, o se copia.
   ===================================================================== */
function calcular(txt){
  const s = String(txt).replace(/\s+/g,"").replace(/,/g,".").replace(/[x×]/gi,"*").replace(/÷/g,"/").replace(/−/g,"-");
  let i = 0;
  const num = () => { const m = s.slice(i).match(/^\d*\.?\d+|^\d+\./); if(!m) throw 0; i += m[0].length; return parseFloat(m[0]); };
  const factor = () => {                       // número, (…), signo y % al final
    let neg = false; while(s[i] === "-" || s[i] === "+"){ if(s[i] === "-") neg = !neg; i++; }
    let v; if(s[i] === "("){ i++; v = expr(); if(s[i] !== ")") throw 0; i++; } else v = num();
    let pct = false; if(s[i] === "%"){ i++; pct = true; }
    return {v: neg ? -v : v, pct};
  };
  const term = () => {
    let a = factor(), v = a.pct ? a.v/100 : a.v;
    while(s[i] === "*" || s[i] === "/"){ const op = s[i++], b = factor(), bv = b.pct ? b.v/100 : b.v; if(op === "/" && bv === 0) throw 1; v = op === "*" ? v*bv : v/bv; }
    return {v, pct: a.pct && v === a.v/100};
  };
  function expr(){
    let v = term().v;
    while(s[i] === "+" || s[i] === "-"){ const op = s[i++], b = term(), real = b.pct ? v * b.v : b.v;   // 1000-10% = 900
      v = op === "+" ? v + real : v - real; }
    return v;
  }
  if(!s) return 0;
  const r = expr(); if(i < s.length) throw 0; return r;
}
const calcTeclas = ["7","8","9","÷","C","4","5","6","×","⌫","1","2","3","−","%","0","00",",","+","="];
$("#cKeys").innerHTML = calcTeclas.map(k => `<button data-k="${k}" class="${"÷×−+%".includes(k) ? "op" : k==="=" ? "eq" : ""}">${k}</button>`).join("");
let calcValor = 0;
function renderCalc(){
  const out = $("#cRes");
  try{ calcValor = calcular($("#cIn").value); out.textContent = "= " + calcValor.toLocaleString("es-AR", {maximumFractionDigits:2}); out.parentElement.classList.remove("err"); }
  catch(e){ calcValor = NaN; out.textContent = e === 1 ? "no se puede dividir por 0" : "cuenta incompleta"; out.parentElement.classList.add("err"); }
}
/* COPIAS RÁPIDAS (F7): cotiza y agrega a la venta sin salir. Usa los mismos precios que la pestaña Copias (hoja Tarifas). */
let qcServ = "bn", qcFaz = "simple";
function qcItem(){
  const pag = Math.round(toNum($("#qcPag").value)), faz = CON_FAZ.includes(qcServ) ? qcFaz : null;
  const imp = pag > 0 ? COPIAS[qcServ].precio(pag, qcFaz) * pag : 0, hojas = faz === "doble" ? Math.ceil(pag/2) : pag;
  const e = $("#qcAni").checked && hojas >= 2 ? tarifas().espirales.find(x => hojas >= x[1] && hojas <= x[2]) : null;
  return {serv:qcServ, pag, faz, imp, hojas, esp: e ? {mm:e[0], precio:e[3]} : null};
}
function renderQc(){
  $("#qcServ").innerHTML = Object.keys(COPIAS).map(k => `<button data-s="${k}" type="button" aria-pressed="${k===qcServ}">${{bn:"B&N", color:"Color", opalina:"Opalina"}[k]}</button>`).join("");
  document.querySelectorAll("#qcFaz button").forEach(b => b.setAttribute("aria-pressed", b.dataset.f === qcFaz));
  $("#qcFaz").hidden = !CON_FAZ.includes(qcServ);
  const it = qcItem();
  $("#qcSub").textContent = money(it.pag ? ceil100(it.imp + (it.esp ? it.esp.precio : 0)) : 0);
  $("#qcNota").textContent = !it.pag ? "" : `${money(COPIAS[qcServ].precio(it.pag, qcFaz))} por página` + (it.faz === "doble" ? ` · ${it.hojas} hojas` : "")
    + ($("#qcAni").checked ? (it.esp ? ` · espiral ${it.esp.mm} mm ${money(it.esp.precio)}` : " · no se puede anillar esa cantidad") : "");
}
function toggleQc(abrir){
  abrir = abrir ?? $("#qcBody").hidden;
  $("#qcBody").hidden = !abrir; $("#qcToggle").setAttribute("aria-expanded", abrir); $("#qcFl").textContent = abrir ? "▾" : "▸";
  guardar("qcAbierta", abrir); if(abrir){ renderQc(); setTimeout(() => $("#qcPag").focus(), 0); } else focusQ();
}
function qcAgregar(){
  const it = qcItem(); if(!it.pag){ toast("Escribí la cantidad de páginas"); $("#qcPag").focus(); return; }
  if(!$("#cobro").hidden){ toast("Terminá el cobro primero"); return; }
  const l = [{cod:COPIAS[it.serv].cod, nombre:descCopia(it), cat:"FOTOCOPIAS", cant:1, precio:Math.round(it.imp), open:false}];
  if(it.esp) l.push({cod:"ANILLADO", nombre:`Anillado ${it.esp.mm} mm`, cat:"ANILLADO", cant:1, precio:it.esp.precio, open:false});
  l[l.length-1].precio += ceil100(it.imp + (it.esp ? it.esp.precio : 0)) - l.reduce((a,x) => a + x.precio, 0);   // redondeo a $100 como el cotizador
  cart.push(...l); $("#qcPag").value = ""; $("#qcAni").checked = false; renderQc(); renderCart(); toast("🖨️ Copias agregadas"); focusQ();
}
$("#qcToggle").onclick = () => toggleQc();
$("#qcServ").addEventListener("click", e => { const b = e.target.closest("button"); if(!b) return; qcServ = b.dataset.s; renderQc(); $("#qcPag").focus(); });
$("#qcFaz").addEventListener("click", e => { const b = e.target.closest("button"); if(!b) return; qcFaz = b.dataset.f; renderQc(); $("#qcPag").focus(); });
["#qcPag","#qcAni"].forEach(x => $(x).addEventListener("input", renderQc));
$("#qcPag").addEventListener("keydown", e => { e.stopPropagation(); if(e.key === "Enter"){ e.preventDefault(); qcAgregar(); } if(e.key === "Escape"){ e.preventDefault(); toggleQc(false); } });
$("#qcAdd").onclick = qcAgregar;
$("#qcPresu").onclick = () => showTab("copias");
if(leer("qcAbierta", false)) setTimeout(() => toggleQc(true), 0);
function toggleCalc(abrir){
  abrir = abrir ?? $("#calcBody").hidden;
  $("#calcBody").hidden = !abrir; $("#calcToggle").setAttribute("aria-expanded", abrir); $("#calcFl").textContent = abrir ? "▾" : "▸";
  guardar("calcAbierta", abrir);
  if(abrir) setTimeout(() => $("#cIn").focus(), 0); else focusQ();
}
$("#calcToggle").onclick = () => toggleCalc();
$("#cIn").addEventListener("input", renderCalc);
$("#cKeys").addEventListener("click", e => {
  const b = e.target.closest("button"); if(!b) return; const k = b.dataset.k, inp = $("#cIn");
  if(k === "C") inp.value = "";
  else if(k === "⌫") inp.value = inp.value.slice(0,-1);
  else if(k === "="){ renderCalc(); if(isFinite(calcValor)) inp.value = String(+calcValor.toFixed(2)).replace(".", ","); }
  else inp.value += k;
  renderCalc(); inp.focus();
});
function calcA(i){                              // manda el resultado a la venta como línea de precio abierto
  renderCalc();
  if(!isFinite(calcValor) || calcValor <= 0){ toast("La cuenta tiene que dar más de $0"); return; }
  if(!$("#cobro").hidden){ toast("Terminá el cobro antes de agregar"); return; }
  const f = pool[i], monto = Math.round(calcValor);
  cart.push({cod:f.cod, nombre:f.nombre, cat:f.cat, cant:1, precio:monto, open:true});
  $("#cIn").value = ""; renderCalc(); renderCart(); toast(`${f.emo} ${f.nombre}: ${money(monto)}`, 1600); $("#cIn").focus();
}
$("#calc").addEventListener("click", e => { const b = e.target.closest("[data-to]"); if(b) calcA(+b.dataset.to); });
$("#cCopy").onclick = () => { renderCalc(); if(isFinite(calcValor)) copiar(String(Math.round(calcValor*100)/100).replace(".", ","), "Resultado copiado"); };
$("#cIn").addEventListener("keydown", e => {
  if(e.altKey && /^Digit[1-3]$/.test(e.code)){ e.preventDefault(); e.stopPropagation(); calcA(+e.code.slice(5)-1); return; }
  if(e.key === "Enter"){ e.preventDefault(); e.stopPropagation(); renderCalc(); if(isFinite(calcValor)) $("#cIn").value = String(+calcValor.toFixed(2)).replace(".", ","); renderCalc(); }
  if(e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); if($("#cIn").value) { $("#cIn").value = ""; renderCalc(); } else focusQ(); }
});
if(leer("calcAbierta", false)){ $("#calcBody").hidden = false; $("#calcToggle").setAttribute("aria-expanded", true); $("#calcFl").textContent = "▾"; }

/* =====================================================================
   10. COBRO  (Enter Enter = efectivo · Tab = siguiente medio · E/P/T directo)
   ===================================================================== */
$("#medios").innerHTML = MEDIOS.map(m => `<button data-m="${m.k}" aria-pressed="false">${m.l}<kbd>${m.tecla}</kbd></button>`).join("");
$("#medios").addEventListener("click", e => { const b=e.target.closest("button"); if(b) setMedio(b.dataset.m); });
$("#bVaciar").onclick = () => { if(ccEdit) toast("Se canceló la modificación: la venta queda como estaba"); cart=[]; medioPreset=null; resetDesc(); ccCli=null; ccEdit=null; closeCobro(); renderCart(); focusQ(); };
$("#bCobrar").onclick = abrirCobro;
/* ⏸ VENTA EN ESPERA: guarda la venta actual (productos, cliente, descuento) y deja la caja libre. Hasta 3, solo en esta PC.
   No va a la planilla ni al cierre hasta que se cobra. Tocar una espera la retoma; si había otra venta en pantalla, esa pasa a espera. */
const MAX_ESPERA = 3;
let esperas = leer("espera", []);
function renderEspera(){
  const box = $("#espera"); box.hidden = !esperas.length;
  box.innerHTML = esperas.map((e,i) => `<button type="button" data-esp="${i}" title="Retomar esta venta">▶ ${hm(new Date(e.ts))} · ${e.cart.length} prod. <small>${money(e.cart.reduce((a,l) => a + subt(l), 0))}</small></button>`).join("");
}
function ponerEnEspera(){
  if(!cart.length){ toast("No hay venta para poner en espera"); return; }
  if(ccEdit){ toast("Terminá o cancelá la modificación de la venta a cuenta primero"); return; }
  if(!$("#cobro").hidden) closeCobro();
  if(esperas.length >= MAX_ESPERA){ toast(`Máximo ${MAX_ESPERA} ventas en espera: cobrá o vaciá una`, 4000); return; }
  esperas.push({ts:Date.now(), cart, descCli, descOn, descBloq, ccCli, medioPreset}); guardar("espera", esperas);
  cart = []; medioPreset = null; resetDesc(); ccCli = null; renderCart(); renderEspera(); focusQ();
  toast("⏸ Venta en espera. Tocá ▶ para retomarla");
}
function retomar(i){
  const e = esperas[i]; if(!e) return;
  if(!$("#cobro").hidden) closeCobro();
  esperas.splice(i, 1);
  if(cart.length) esperas.push({ts:Date.now(), cart, descCli, descOn, descBloq, ccCli, medioPreset});   // la de pantalla pasa a espera
  cart = e.cart; descCli = e.descCli; descOn = e.descOn; descBloq = e.descBloq; ccCli = e.ccCli; medioPreset = e.medioPreset;
  guardar("espera", esperas); renderCart(); renderEspera(); focusQ();
}
$("#bEspera").onclick = ponerEnEspera;
$("#upsell").addEventListener("click", e => { if(e.target.id === "upsMas"){ upsTodas = !upsTodas; renderUpsell(); } });
$("#espera").addEventListener("click", e => { const b = e.target.closest("[data-esp]"); if(b) retomar(+b.dataset.esp); });
$("#bVolver").onclick = () => { closeCobro(); focusQ(); };
$("#bConfirmar").onclick = confirmar;
/* montos: se muestran en pesos ($ 10.000) mientras se escriben */
const fmtMonto = el => { const d = el.value.replace(/\D/g,""); el.value = d ? money(+d) : ""; };   // solo enteros
document.addEventListener("input", e => { if(e.target.matches("input.mon")) fmtMonto(e.target); }, true);
$("#pagaCon").addEventListener("input", updVuelto);

function abrirCobro(){
  if(!cart.length){ toast("La venta está vacía"); return; }
  const bad = cart.findIndex(l => !(l.precio>0 || (ES_SENA(l) && l.precio < 0)) || !(l.cant>0));   // v3.66: "− Seña" en negativo
  if(!(total() > 0)){ toast("La seña cubre todo el total: revisá las líneas"); return; }
  if(bad >= 0){ toast("Falta precio o cantidad en una línea"); const li=document.querySelectorAll("#lines li")[bad]; (li.querySelector("input.need")||li.querySelector("input.qty")).focus(); return; }
  $("#cobro").hidden=false; $("#barVenta").hidden=true; $("#cobroErr").hidden=true; $("#vact").classList.add("cobrando");
  $("#tab-venta").classList.add("cobrando"); q.disabled = true; cbTeclas = 0;
  setMedio(medioPreset || "efectivo"); medioPreset = null;
  $("#vact").scrollTop = $("#vact").scrollHeight;
}
function closeCobro(){ dosOff(); $("#cobro").hidden=true; $("#barVenta").hidden=false; $("#vact").classList.remove("cobrando"); $("#tab-venta").classList.remove("cobrando"); q.disabled = false; medio=null; renderDesc(); }
/* v3.52 · el cajero quiso hacer otra cosa mientras cobraba: se sacude la venta y el título dice qué hacer (sin sonido: las cajas no tienen parlantes) */
let cbTeclas = 0, cbAntes = null, cbDig = 0, cbAvisoT = null;
function cbTitulo(){
  const m = MEDIOS.find(x => x.k === medio), tot = cart.length ? aCobrar() : 0;
  $("#cobroTit").textContent = `💳 Cobrando ${money(tot)} · ${m ? m.l + (medio2 ? " + " + medioL(medio2) : "") : "elegí el medio"}`;
  $("#cbVeloTot").textContent = `💳 Estás cobrando ${money(tot)}`;
  const c = getComputedStyle(document.querySelector(`#medios button[data-m="${medio}"]`) || document.body).getPropertyValue("--mc").trim();
  ["#vact", "#cbVelo"].forEach(s => $(s).style.setProperty("--cb", c || "var(--accent)"));
}
function avisarCobro(txt){
  const t = $("#cobroTit"), v = $("#vact");
  t.textContent = "⚠️ " + (txt || "Estás cobrando. Esc = volver a la venta · Enter = confirmar"); t.classList.add("alerta");
  v.classList.remove("sacudir"); void v.offsetWidth; v.classList.add("sacudir");
  clearTimeout(cbAvisoT); cbAvisoT = setTimeout(() => { t.classList.remove("alerta"); if(medio) cbTitulo(); }, 3500);
}
$("#cbVelo").addEventListener("mousedown", e => { e.preventDefault(); avisarCobro("Estás cobrando: para buscar o agregar productos, tocá Esc (Volver)"); });
function setMedio(m){
  if(m === "qrnacion" && !DEMO && !(parseFloat((cat && cat.version) || 0) >= 3.72)){ toast("Para cobrar con QR Nación falta actualizar el script de la planilla (v3.72)", 6000); return; }   // v3.96: si no, el cierre lo contaría como efectivo
  if(ccEdit && m !== "ctacte"){ toast("Una venta a cuenta se modifica a cuenta (Cta. cte.)"); m = "ctacte"; }
  if(m === "ctacte" && !ccCli){ abrirElegirCC(() => setMedio("ctacte")); return; }
  if(medio2 && m === "ctacte") dosOff();                                // v3.67: cta. cte. no se combina
  if(medio2 && m === medio2) medio2 = medio;                           // tocó el segundo medio arriba: se dan vuelta
  medio = m;
  document.querySelectorAll("#medios button").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === m));
  $("#efe").hidden = m !== "efectivo" || !!medio2; renderDos(); $("#cobroErr").hidden = true; renderDesc(); updVuelto(); cbTitulo();
  if(medio2) $("#parte1").focus(); else if(m==="efectivo"){ $("#pagaCon").value=""; updVuelto(); $("#pagaCon").focus(); } else $("#bConfirmar").focus();
}
/* v3.67 · ➕ dos medios: arriba el primero (y cuánto paga con él), abajo el segundo; el resto se calcula solo */
function dosOn(){
  if(ccEdit || medio === "ctacte"){ toast("Cta. cte. no se combina con otro medio"); return; }
  if(!DEMO && !(parseFloat((cat && cat.version) || 0) >= 3.6)){ toast("Para cobrar con dos medios falta actualizar el script de la planilla (v3.60)", 6000); return; }   // si no, el cierre lo contaría todo como efectivo
  if(!medio) medio = "efectivo";
  medio2 = medio === "transf" ? "efectivo" : "transf"; $("#parte1").value = "";
  setMedio(medio);
}
function dosOff(){ medio2 = null; $("#parte1").value = ""; renderDos(); }
function renderDos(){   // v3.69: con dos medios el recuadro reemplaza la grilla (Confirmar queda a la vista)
  const on = !!medio2; $("#dos").hidden = !on; $("#bDos").hidden = on; $("#medios").hidden = on; $("#cobro").classList.toggle("con-dos", on);
  if(medio && !$("#cobro").hidden) $("#efe").hidden = medio !== "efectivo" || on;
  if(!on) return;
  const ch = (k, sel, at) => MEDIOS.filter(x => x.k !== "ctacte" && (x.k !== "qrnacion" || DEMO || parseFloat((cat && cat.version) || 0) >= 3.72)).map(x => `<button ${at}="${x.k}" type="button" aria-pressed="${x.k === sel}">${x.l.replace(" / QR", "")}</button>`).join("");
  $("#medios1").innerHTML = ch(1, medio, "data-m1"); $("#medios2").innerHTML = ch(2, medio2, "data-m2");
  updDos();
}
function updDos(){ if(!medio2) return; const c = dosCalc(), p1 = toNum($("#parte1").value);   // v3.72
  $("#dosResto").textContent = c.ok ? money(c.p2) : p1 > 0 ? `tiene que ser menos de ${money(c.max1)}` : "—";
  $("#dosNota").textContent = !descOn ? "Sin descuento" : c.ok ? (c.desc > 0 ? `Descuento repartido: ${medioL(medio)} ${pctTxt(c.r1)}% sobre ${money(c.L1)} · ${medioL(medio2)} ${pctTxt(c.r2)}% sobre ${money(c.L2)} (−${money(c.desc)})` : "Sin descuento")
    : `Escribí cuánto paga en ${medioL(medio)}: el descuento se reparte según lo que paga con cada medio`; }
$("#bDos").onclick = () => { medio2 ? (dosOff(), setMedio(medio)) : dosOn(); };
$("#dosX").onclick = () => { dosOff(); setMedio(medio); };
$("#medios1").addEventListener("click", e => { const b = e.target.closest("[data-m1]"); if(b) setMedio(b.dataset.m1); });
$("#medios2").addEventListener("click", e => { const b = e.target.closest("[data-m2]"); if(!b) return;
  if(b.dataset.m2 === medio){ medio = medio2; } medio2 = b.dataset.m2;                     // eligió abajo el mismo de arriba: se dan vuelta
  renderDesc(); cbTitulo(); setMedio(medio); });
$("#parte1").addEventListener("input", () => { $("#cobroErr").hidden = true; renderDesc(); cbTitulo(); updDos(); });   // v3.72: el total cambia con el reparto
/* =====================================================================
   DESCUENTOS (hojas Descuentos y Clientes de la planilla). Se aplica SOLO el más alto, nunca se suman.
   · Efectivo: al cobrar en efectivo, desde $X    · Monto: toda la compra, desde $X (escalas)
   · Unidades: cantidad total de artículos (escalas) · Cliente: % de la hoja Clientes · Libre: % con PIN del encargado
   No cuentan SUBE, copias/anillados ni kiosco. El cajero puede quitarlo (D). Todo queda registrado en la venta.
   ===================================================================== */
const ES_SERVICIO = l => /^(SUBE|FOTOCOPIAS|ANILLADO)$/i.test(l.cat || "") || /^IMP-/.test(l.cod || "") || /fotocop|impresi/i.test(l.cat || "");   // precio que pone el cajero o el cotizador
const ES_SENA = l => /^se[ñn]a$/i.test(l.cat || "");                                     // v3.66: la seña no lleva descuento ni cuenta como producto
const SIN_DESC = l => ES_SENA(l) || ES_SERVICIO(l) || /kiosco/i.test(l.cat || "") || CATS_SIN_DESC.has(String(l.cat || "").toUpperCase());   // no llevan descuento: SUBE, copias/anillados, kiosco y botones con Descuento = NO
const DESC_L = {empleado:"👥 Equipo", dos:"⇄ Dos medios", lista:"📚 Lista escolar", manual:"🏷️ Descuento", efectivo:"💵 Efectivo", transferencia:"🏦 Transferencia", monto:"🧾 Por monto", unidades:"📦 Por cantidad", cliente:"👤", libre:"✋"};
let descOn = true, descBloq = false, descCli = null;   // descBloq: venta de un presupuesto con descuento · descCli: cliente o libre elegido
function reglas(){
  const d = cat && cat.descuentos;
  if(d) return d;
  const c = (cat && cat.config) || {};                   // script v3.15/16: el efectivo venía en Configuración
  return {efectivo: +c.efePct ? [[+c.efeDesde || 0, +c.efePct]] : [], monto: [], unidades: []};
}
const escala = (lista, x) => (lista || []).reduce((best, [desde, pct]) => x >= desde && pct > best ? pct : best, 0);
const r10 = n => Math.round(n/10)*10;
/* TOPE por categoría (hoja Descuentos → Tipo "Tope"): lo que baja una línea, sumando combo + descuento, nunca supera ese % del precio de lista.
   Ej. RESMAS 15 %: si el combo ya baja 10 %, el descuento en esa línea es como mucho 5 %. Aplica a todos los descuentos, también con PIN. */
const TOPE_DEF = {RESMAS: 15};                                      // si el script todavía no manda topes (anterior a v3.31)
const topeDe = l => { const t = reglas().tope || TOPE_DEF; return t[String(l.cat || "").toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")]; };
const COMBO_CON_DESC = true;                                        // 28/10: los combos SÍ llevan descuento (el tope por categoría lo sigue limitando). false = solo lo suelto
const baseDesc = l => COMBO_CON_DESC ? subt(l) : combinar(l).sueltas * l.precio;   // sobre qué se calcula el descuento de la línea
function descLinea(l, pct){
  const s = subt(l), d = baseDesc(l)*pct/100, t = topeDe(l); if(!(t >= 0)) return d;
  const lista = l.cant*l.precio; return Math.max(0, Math.min(d, lista*t/100 - (lista - s)));
}
function candidatos(m){
  if(descBloq || !cart.length) return [];
  const R = reglas(), el = cart.filter(l => !SIN_DESC(l) && !l.pd);                        // v3.70: las líneas de un presupuesto (pd) llevan su propio %
  const base = el.reduce((a,l) => a + subt(l), 0), uds = el.reduce((a,l) => a + (+l.cant || 0), 0), out = [];
  const add = (tipo, pct, motivo) => { if(!(pct > 0 && base > 0)) return; const monto = r10(el.reduce((a,l) => a + descLinea(l, pct), 0));
    if(monto > 0) out.push({tipo, pct, motivo: motivo || "", monto, tope: el.some(l => descLinea(l, pct) < baseDesc(l)*pct/100 - 1)}); };   // base (con combos) decide el escalón; el monto, solo lo suelto
  if(m === "efectivo") add("efectivo", escala(R.efectivo, base));
  if(m === "transf") add("transferencia", escala(R.transferencia, base));
  add("monto", escala(R.monto, base));
  add("unidades", escala(R.unidades, uds));
  if(descCli && descCli.tipo === "empleado"){ const me = descEquipo(); if(me > 0) out.push({tipo:"empleado", pct:descCli.pct, motivo:descCli.motivo, monto:me, tope:false}); }   // v3.85
  else if(descCli) add(descCli.tipo, descCli.pct, descCli.motivo);
  out.sort((a,b) => b.monto - a.monto);
  const pm = descPresu(m);                                                                  // v3.70: % del presupuesto según el medio (se suma a lo de la caja)
  if(!pm.monto) return out;
  if(!out.length) return [{tipo:"lista", pct:pm.pct, motivo:"", monto:pm.monto, tope:false}];
  return out.map(d => ({...d, monto: d.monto + pm.monto, motivo: (d.motivo ? d.motivo + " · " : "") + `+ lista escolar ${pm.pct}%`}));
}
const mejorDesc = m => candidatos(m)[0] || null;
/* v3.70 · presupuesto en la venta: cada lista pasa a precio de lista con pd = {efectivo: %, transf: %} del presupuesto (congelado si está señado).
   Al cobrar, el % que corresponde al medio se aplica por lista con el mismo redondeo que el presupuesto. Postnet: sin descuento. */
function descPresu(m){
  const g = {}; cart.forEach(l => { if(!l.pd || ES_SENA(l)) return; const k = l.presu || "x"; (g[k] = g[k] || {pd:l.pd, base:0}).base += subt(l); });
  let monto = 0, pct = 0;
  Object.values(g).forEach(x => { const d = +x.pd[m] || 0; if(!(d > 0) || !(x.base > 0)) return; pct = Math.max(pct, d);
    monto += x.base - Math.min(x.base, Math.ceil(x.base * (1 - d/100) / REDONDEO) * REDONDEO); });
  return {monto: Math.round(monto), pct};
}
let medio2 = null;                                                   // v3.67: segundo medio (null = un solo medio)
/* v3.72 · dos medios PROPORCIONAL: lo que paga con el 1.º medio (ya con su descuento) cubre una parte del precio de lista; el resto de lista
   va al 2.º medio con su descuento. El % de cada medio sale de su mejor descuento sobre TODA la compra (los escalones miran el total). */
function dosCalc(){
  const S = -cart.filter(l => ES_SENA(l)).reduce((x,l) => x + subt(l), 0), T = total() + S;   // T: productos a precio de lista · S: seña ya pagada (se descuenta del 2.º medio)
  const p1 = Math.round(toNum($("#parte1").value)), a = mejorDesc(medio), b = mejorDesc(medio2);
  const r1 = descOn && a && T > 0 ? a.monto / T : 0, r2 = descOn && b && T > 0 ? b.monto / T : 0, max1 = Math.round((1 - r1) * (T - S / (1 - r2)));
  if(!(p1 > 0 && p1 < max1)) return {ok:false, T, max1, a, b};
  const L1 = Math.min(T, p1 / (1 - r1)), L2 = T - L1, p2 = r10(L2 * (1 - r2) - S);
  return {ok:true, T, p1, p2, L1:Math.round(L1), L2:Math.round(L2), r1, r2, a, b, desc: total() - p1 - p2};
}
const pctTxt = r => Math.round(r * 1000) / 10;
/* v3.75 · redondeo en efectivo con descuento: lo que paga baja al múltiplo de $ 50 de abajo (siempre a favor del cliente, ley 22.802 art. 9 bis).
   Automático: el cajero no lo decide. Se suma al monto del descuento (queda en la venta y en el motivo). Sin descuento o con dos medios: no se redondea */
const RED_EFE = 50;
const conRedondeo = d => { if(!d || !(d.monto > 0) || medio !== "efectivo" || medio2) return d;
  const t = total() - d.monto, r = t > 0 ? t % RED_EFE : 0;
  return r > 0 ? {...d, monto: d.monto + r, red: r, motivo: (d.motivo ? d.motivo + " · " : "") + `redondeo $${r}`} : d; };
const mejorDescCobro = () => { const a = mejorDesc(medio); if(!medio2) return conRedondeo(a);
  const c = dosCalc();
  if(!c.ok){ const b = mejorDesc(medio2); return !a || !b ? null : (a.monto <= b.monto ? a : b); }   // sin monto todavía: muestra el menor
  if(!(c.desc > 0)) return null;
  return {tipo:"dos", pct: pctTxt(c.desc / c.T), monto: c.desc, tope:false,
    motivo: `${medioL(medio)} ${pctTxt(c.r1)}% s/ ${money(c.L1)} + ${medioL(medio2)} ${pctTxt(c.r2)}% s/ ${money(c.L2)}`}; };
const descAplicado = () => descOn ? (mejorDescCobro() || {monto:0}).monto : 0;
const aCobrar = () => total() - descAplicado();
const descNombre = d => d.tipo === "cliente" || d.tipo === "libre" || d.tipo === "empleado" ? `${DESC_L[d.tipo]} ${d.motivo}` : DESC_L[d.tipo] || "Descuento";
const RAPIDO_SIN_PIN = 20;                                           // 10 y 20 %: cualquier cajero · 30 %: con PIN del encargado
$("#descRap").addEventListener("click", e => { const b = e.target.closest("button"); if(!b) return;
  if(+b.dataset.p > RAPIDO_SIN_PIN){ $("#libPct").value = b.dataset.p; $("#libMot").value = `Descuento rápido ${b.dataset.p}%`; $("#libErr").hidden = true; $("#libPin").focus(); toast(`🔒 ${b.dataset.p}% necesita el PIN del encargado`); return; }
  descCli = {tipo:"manual", pct:+b.dataset.p, motivo:""}; descOn = true; cerrarClientes(); updVuelto(); toast(`🏷️ Descuento ${b.dataset.p}% aplicado`); });
function descTxt(){
  const R = reglas(), n = k => (R[k] || []).filter(x => x[1] > 0).length, cl = ((cat && cat.clientes) || []).length;
  const t = [n("efectivo") && "efectivo", n("transferencia") && "transferencia", n("monto") && `monto (${n("monto")})`, n("unidades") && `cantidad (${n("unidades")})`, cl && `${cl} clientes`].filter(Boolean);
  return t.length ? t.join(" · ") : "ninguno cargado";
}
function renderDesc(){
  const box = $("#descBox"), tot = total(), d = mejorDescCobro(), on = !!(d && descOn), t = aCobrar();
  box.hidden = !cart.length;
  if(cart.length){
    const ef = medio && medio !== "efectivo" ? mejorDesc("efectivo") : null;
    const tip = ef && ef.monto > (d ? d.monto : 0) ? `<span class="tip">En efectivo paga ${money(tot - ef.monto > 0 ? Math.floor((tot - ef.monto) / RED_EFE) * RED_EFE : tot - ef.monto)} (−${ef.pct}%)</span>` : "";
    box.className = "desc-box" + (on ? " on" : "");
    box.innerHTML = (d ? (on ? `<span>${esc(descNombre(d))} ${d.pct}%${d.tope ? ' <small title="Combo + descuento no pueden bajar más que el tope de la categoría (hoja Descuentos → Tope)">· con tope</small>' : ""}: <b>−${money(d.monto)}</b>${d.red ? ` <small>(incluye redondeo ${money(d.red)})</small>` : ""}</span>` : `<span>Sin descuento <s>${esc(descNombre(d))} −${money(d.monto)}</s></span>`) : `<span>Sin descuento</span>`)
      + `<span class="acc"><button class="link" id="cliBtn" type="button">👤 ${descCli ? "Cambiar" : "Cliente / otro"}</button>${d ? `<button class="link" id="descTg" type="button">${on ? "Quitar" : "Aplicar"}${$("#cobro").hidden ? "" : " <kbd>D</kbd>"}</button>` : ""}</span>` + tip;
  }
  $("#tTotal").innerHTML = t < tot ? `<s>${money(tot)}</s>${money(t)}` : money(tot);
  renderUpsell();
}
/* 💡 sugerencias para subir el ticket: combos a los que les falta poco y el próximo escalón de descuento por cantidad o monto */
function sugerencias(){
  if(!cart.length) return [];
  const out = [], corto = n => n.length > 30 ? n.slice(0, 28) + "…" : n;
  cart.forEach(l => {
    const T = escalones(l.combo); if(!T.length || l.open || !(l.cant > 0)) return;
    const con = n => subt({...l, cant:n}), t = T.find(x => x.q > l.cant);          // el próximo escalón
    const meta = t ? t.q : l.cant + (T[T.length-1].q - l.cant % T[T.length-1].q);   // pasó el último: completar otro del más grande
    if(meta <= l.cant) return;
    const ahorro = subt(l) + (meta - l.cant) * l.precio - con(meta);
    if(ahorro > 0) out.push(`🏷️ <b>${esc(corto(l.nombre))}</b>: llevando ${meta - l.cant} más, ${meta} x ${money(con(meta))} (ahorra ${money(ahorro)})`);
  });
  const R = reglas(), el = cart.filter(l => !SIN_DESC(l));
  const base = el.reduce((a,l) => a + subt(l), 0), uds = el.reduce((a,l) => a + (+l.cant || 0), 0);
  const ya = Math.max(escala(R.unidades, uds), escala(R.monto, base), descCli ? +descCli.pct || 0 : 0);
  const prox = (lista, x) => (lista || []).filter(([d,p]) => d > x && p > ya).sort((a,b) => a[0] - b[0])[0];
  const u = prox(R.unidades, uds); if(u && uds > 0 && u[0] - uds <= Math.max(3, uds)) out.push(`📦 Con ${u[0] - uds} unidad${u[0] - uds > 1 ? "es" : ""} más: <b>${u[1]}% de descuento</b>`);
  const m = prox(R.monto, base); if(m && base > 0 && m[0] - base <= base) out.push(`🧾 Sumando ${money(m[0] - base)} más: <b>${m[1]}% de descuento</b>`);
  return out.slice(0, 3);
}
let upsTodas = false;
function renderUpsell(){
  const l = sugerencias(), box = $("#upsell");
  box.hidden = !l.length;
  if(!cart.length) upsTodas = false;
  const ver = upsTodas ? l : l.slice(0, 1);   // v3.47: una sola sugerencia a la vista (las otras con "+N"): el carrito necesita el lugar
  box.innerHTML = l.length ? `<b class="t">💡 Ofrecele al cliente</b>` + ver.map(x => `<span>${x}</span>`).join("")
    + (l.length > 1 ? `<button class="link ups-mas" id="upsMas" type="button">${upsTodas ? "ver menos" : "+" + (l.length - 1) + " más"}</button>` : "") : "";
}
function toggleDesc(){ if(!mejorDescCobro()) return; descOn = !descOn; renderDesc(); updVuelto(); if(medio) cbTitulo(); if(medio === "efectivo") $("#pagaCon").focus(); }
$("#descBox").addEventListener("click", e => {
  if(e.target.closest("#descTg")){ e.preventDefault(); toggleDesc(); }
  if(e.target.closest("#cliBtn")){ e.preventDefault(); abrirClientes(); }
});
/* =====================================================================
   CUENTA CORRIENTE (pestaña 📒). Clientes = hoja Clientes con "Cta cte" = SI (se pueden crear desde la caja).
   · Compra a cuenta: se carga en Venta y se cobra con el medio "Cta. cte." (C) → suma al saldo.
   · Pago: "💵 Registrar pago" → resta al saldo; el efectivo entra en el cierre del turno.
   Saldo = el de la planilla (al último sincronizado) + lo de esta PC posterior.
   ===================================================================== */
let ccSel = null, ccMovs = {}, ccMovsT = {}, ccTras = null, pgMedio = "efectivo";
const clientesCC = () => { const base = ((cat && cat.clientes) || []).filter(c => c.ctacte), e = EQ(); if(!e) return base;   // v3.85: + el equipo (Empleados → Cta cte)
  const ya = new Set(base.map(c => kP(c.nombre)));
  const eqC = n => ({nombre:n, tipo:"Equipo", pct:+e.pct || 30, ctacte:true, equipo:true});
  return [...base.map(c => esEq(c.nombre) ? eqC(c.nombre) : c), ...e.personas.filter(n => !ya.has(kP(n))).map(eqC)]; };   // v3.86: si también está en Clientes, va como equipo
function saldoCC(nom){
  const desde = (cat && cat.fecha) || 0, base = +((cat && cat.saldos) || {})[nom] || 0;
  const compras = sales.filter(s => s.cliente === nom && s.medio === "ctacte" && !s.anulada && s.ts > desde).reduce((a,s) => a + s.total, 0);
  const pagos = pagosCC.filter(x => x.cliente === nom && !x.anulado && x.ts > desde).reduce((a,x) => a + (x.mov === "Ajuste" ? -x.monto : x.monto), 0);   // ajuste: + suma deuda
  const mods = ccMods.filter(m => m.cliente === nom && m.ts > desde).reduce((a,m) => a + m.total - m.totalAnt, 0);   // ✏️ ventas a cuenta modificadas desde esta PC
  return base + compras - pagos + mods;
}
function renderCC(){
  const q = norm($("#ccQ").value), l = clientesCC().filter(c => !q || norm(c.nombre).includes(q)).sort((a,b) => (!!a.equipo - !!b.equipo) || (a.equipo ? a.nombre.localeCompare(b.nombre) : saldoCC(b.nombre) - saldoCC(a.nombre) || a.nombre.localeCompare(b.nombre)));
  $("#ccList").innerHTML = l.map((c, i) => c.equipo   /* v3.85: el equipo al final y sin saldo a la vista (se ve al entrar a la cuenta) */
      ? `${!i || !l[i-1].equipo ? `<li class="eq-sep">👥 Equipo</li>` : ""}<li><button data-n="${esc(c.nombre)}" aria-pressed="${c.nombre === ccSel}" type="button"><span class="eq-n">${esc(c.nombre)}</span><span class="note">ver cuenta</span></button></li>`
      : (() => { const sd = saldoCC(c.nombre); return `<li><button data-n="${esc(c.nombre)}" aria-pressed="${c.nombre === ccSel}" type="button"><span>${/empresa/i.test(c.tipo) ? "🏢" : "👤"} ${esc(c.nombre)}</span><span class="${sd > 0 ? "debe" : ""}">${money(sd)}</span></button></li>`; })()).join("")
    || `<li class="empty">${clientesCC().length ? "Sin resultados." : "Todavía no hay clientes de cuenta corriente. Creá uno con ＋ Nuevo."}</li>`;
  renderCCDet();
}
let ccVis = [], ccVisCli = "";                                          // v3.99
async function renderCCDet(){
  const c = clientesCC().find(x => x.nombre === ccSel);
  if(!c){ $("#ccDet").innerHTML = `<div class="empty">📒 Elegí un cliente para ver su saldo y sus movimientos.</div>`; return; }
  const sd = saldoCC(c.nombre), loc = [
    ...sales.filter(s => s.cliente === c.nombre && s.medio === "ctacte").map(s => ({id:s.id, fecha:s.fecha, hora:s.hora, mov:"Compra", monto:s.total, nota:`Venta ${nro(s)}`, anulado:s.anulada, ts:s.ts, local:true})),
    ...pagosCC.filter(x => x.cliente === c.nombre).map(x => ({id:x.id, fecha:x.fecha, hora:x.hora, mov:x.mov || "Pago", monto:x.monto, medio:x.medio, nota:x.nota, anulado:x.anulado, ts:x.ts, local:true, pago:true}))];
  const srv = (ccMovs[c.nombre] || []).map(x => { const m = modDe(x.id); return m && m.ts > (ccMovsT[c.nombre] || 0) ? {...x, monto:m.total, nota:"✏️ modificada (antes " + money(m.totalAnt) + ")"} : x; });
  const ids = new Set(loc.map(x => x.id)), movs = [...loc, ...srv.filter(x => !ids.has(x.id))].sort((a,b) => b.ts - a.ts).slice(0, 40);
  ccVis = movs; ccVisCli = c.nombre;                                     // v3.99: lo usa cuentas.js (facturar, ver productos, resumen)
  const modificable = x => /^compra/i.test(x.mov) && !x.anulado && x.fecha < ymd(new Date());
  const anulable = x => x.pago && !x.anulado && x.ts > Math.max(corte(), inicioHoy());
  $("#ccDet").innerHTML = `<h3${c.equipo ? ' class="eq-n"' : ""}>${c.equipo ? "👥" : /empresa/i.test(c.tipo) ? "🏢" : "👤"} ${esc(c.nombre)}${c.pct ? ` <span class="pill">descuento ${c.pct}%</span>` : ""}</h3>
    <p class="note" style="margin:6px 0 0">Saldo</p><div class="cc-saldo${sd > 0 ? " debe" : ""}">${money(sd)}</div><p class="note">${sd > 0 ? "Debe" : sd < 0 ? "A favor del cliente" : "Al día"}</p>${c.equipo && EQ() && +EQ().tope > 0 ? `<p class="note">👥 Equipo · tope ${money(EQ().tope)} · le quedan ${money(Math.max(0, EQ().tope - sd))} (pasarlo pide PIN) · la SUBE no va a la cuenta</p>` : ""}
    <div class="bar2"><button class="btn primary" id="ccCompra" type="button">🛒 Cargar compra</button><button class="btn" id="ccPago" type="button">💵 Registrar pago</button><button class="btn" id="ccAjuste" type="button" title="Corrige el saldo sin mover plata">± Ajuste</button></div>
    <table class="cc-mov"><tr><th>Fecha</th><th>Movimiento</th><th class="r">Monto</th><th></th></tr>
    ${movs.map(x => `<tr class="${x.anulado ? "anul" : ""}"><td>${fechaAR(x.fecha)} ${esc(x.hora || "")}</td><td>${/^pago/i.test(x.mov) ? `💵 Pago${x.medio ? " · " + esc(medioL(x.medio)) : ""}` : /^ajuste/i.test(x.mov) ? "± Ajuste" : `🛒 Compra ${factBtn(x)}`}${x.nota ? ` <span class="note">${esc(x.nota)}</span>` : ""}${x.sucursal && x.sucursal !== cfg.suc ? ` <span class="suc-chip">${esc(SUC_LBL(String(x.sucursal)))}</span>` : ""}${/^compra/i.test(x.mov) ? ` <button class="link vp" data-vp="${esc(x.id)}" type="button" title="Ver qué llevó">ver</button>` : ""}</td>
      <td class="r">${/^pago/i.test(x.mov) || (/^ajuste/i.test(x.mov) && x.monto < 0) ? "−" : "+"} ${money(Math.abs(x.monto))}</td><td>${anulable(x) ? `<button class="x" data-ap="${esc(x.id)}" type="button" title="Anular pago">✕</button>` : modificable(x) ? `<button class="x" data-mod="${esc(x.id)}" type="button" title="Modificar esta venta (PIN del encargado)">✏️</button>` : ""}</td></tr>`).join("") || `<tr><td colspan="4" class="note">Sin movimientos.</td></tr>`}</table>
    <p class="note">${srv.length || !cfg.url ? "" : "Buscando movimientos en la planilla…"}</p>`;
  if(!ccMovs[c.nombre] && cfg.url && !DEMO){
    ccMovs[c.nombre] = [];
    try{ const r = await api("ctacte", {cliente:c.nombre}); ccMovs[c.nombre] = r.movimientos || []; ccMovsT[c.nombre] = Date.now(); if(ccSel === c.nombre) renderCCDet(); }catch(e){}
  }
}
$("#ccQ").addEventListener("input", renderCC);
$("#ccList").addEventListener("click", e => { const b = e.target.closest("button[data-n]"); if(!b) return; ccSel = b.dataset.n; renderCC(); });
$("#ccDet").addEventListener("click", e => {
  if(e.target.closest("#ccCompra")) cargarCompraCC(ccSel);
  if(e.target.closest("#ccPago")) abrirPago(ccSel);
  if(e.target.closest("#ccAjuste")) abrirPago(ccSel, true);
  const fb = e.target.closest("[data-fc]"); if(fb) facturar(fb.dataset.fc);
  const mb = e.target.closest("[data-mod]"); if(mb) abrirModCC(mb.dataset.mod);
  const ap = e.target.closest("[data-ap]");
  if(ap) dobleToque(ap, "¿Anular?", () => { const x = pagosCC.find(y => y.id === ap.dataset.ap); if(!x) return; x.anulado = true; guardar("pagoscc", pagosCC); encolar("pagoCCAnul", x.id); toast("Pago anulado"); renderCC(); });
});
function elegirCC(nom){   // fija el cliente de la venta; si tiene % de descuento y no hay otro elegido, se aplica
  ccCli = nom; const c = clientesCC().find(x => x.nombre === nom);
  if(c && c.equipo) elegirEquipoDesc(c.nombre);   // v3.85: 30 % del equipo
  else if(c && c.pct && !descCli){ descCli = {tipo:"cliente", pct:c.pct, motivo:c.nombre}; descOn = true; }
  renderCart(); if(!$("#cobro").hidden) updVuelto();
}
function cargarCompraCC(nom){
  if(!$("#cobro").hidden) closeCobro();
  if(cart.length && ccCli !== nom && !confirm("Hay una venta en curso. ¿Pasarla a la cuenta de " + nom + "?")) return;
  elegirCC(nom); medioPreset = "ctacte"; showTab("venta"); toast(`📒 Compra a cuenta de ${nom}: cargá los productos y cobrá con Enter`, 4000);
}
function renderCCTag(){
  $("#ccTag").classList.toggle("mod", !!ccEdit);
  if(ccEdit){ $("#ccTag").hidden = false; $("#ccTag").innerHTML = `✏️ Modificando la venta del ${fechaAR(ccEdit.fecha)} ${esc(ccEdit.hora || "")} (${esc(SUC_LBL(ccEdit.sucursal))}) de ${esc(ccEdit.cliente)} · antes ${money(ccEdit.totalAnt)}<button class="link" id="ccTagX" type="button">Cancelar</button>`; return; }
  $("#ccTag").hidden = !ccCli;
  if(ccCli) $("#ccTag").innerHTML = `📒 A cuenta de ${esc(ccCli)} · saldo ${money(saldoCC(ccCli))}<button class="link" id="ccTagX" type="button">Quitar</button>`;
}
$("#ccTag").addEventListener("click", e => { if(e.target.id !== "ccTagX") return;
  if(ccEdit){ ccEdit = null; cart = []; resetDesc(); ccCli = null; medioPreset = null; if(!$("#cobro").hidden) closeCobro(); renderCart(); toast("Se canceló la modificación"); showTab("ctacte"); return; }
  ccCli = null; if(medio === "ctacte") setMedio("efectivo"); medioPreset = null; renderCart(); focusQ(); });
/* elegir cliente desde el cobro (tecla C) */
function abrirElegirCC(despues){ ccTras = despues; $("#ccPQ").value = ""; renderElegirCC(); $("#ccOverlay").hidden = false; setTimeout(() => $("#ccPQ").focus(), 30); }
function renderElegirCC(){
  const q = norm($("#ccPQ").value), l = clientesCC().filter(c => !q || norm(c.nombre).includes(q)).sort((a,b) => !!a.equipo - !!b.equipo);
  $("#ccPList").innerHTML = l.map(c => `<li><button data-n="${esc(c.nombre)}" type="button">${c.equipo ? `<span class="eq-n">👥 ${esc(c.nombre)}</span><b class="note">equipo</b>` : `<span>${/empresa/i.test(c.tipo) ? "🏢" : "👤"} ${esc(c.nombre)}</span><b>${money(saldoCC(c.nombre))}</b>`}</button></li>`).join("")
    || `<li class="note">${clientesCC().length ? "Sin resultados." : "No hay clientes de cuenta corriente: creá uno."}</li>`;
}
function cerrarElegirCC(){ $("#ccOverlay").hidden = true; ccTras = null; }
$("#ccPQ").addEventListener("input", renderElegirCC);
$("#ccPQ").addEventListener("keydown", e => { if(e.key === "Enter"){ e.preventDefault(); const b = $("#ccPList button"); if(b) b.click(); } });
$("#ccPList").addEventListener("click", e => { const b = e.target.closest("button[data-n]"); if(!b) return; const f = ccTras; $("#ccOverlay").hidden = true; ccTras = null; elegirCC(b.dataset.n); if(f) f(); });
$("#ccPCancel").onclick = cerrarElegirCC;
$("#ccPNuevo").onclick = () => abrirNuevoCliente(nom => { const f = ccTras; $("#ccOverlay").hidden = true; ccTras = null; elegirCC(nom); if(f) f(); });
$("#ccOverlay").addEventListener("keydown", e => { e.stopPropagation(); if(e.key === "Escape"){ e.preventDefault(); cerrarElegirCC(); } });
/* nuevo cliente: se agrega a la hoja Clientes con Cta cte = SI */
let ncTras = null;
function abrirNuevoCliente(despues){ ncTras = despues || null; ["#ncNom","#ncCuit","#ncTel"].forEach(x => $(x).value = ""); $("#ncErr").hidden = true; $("#ncOverlay").hidden = false; setTimeout(() => $("#ncNom").focus(), 30); }
function crearCliente(){
  const nombre = $("#ncNom").value.trim().replace(/\s+/g, " "), err = m => { $("#ncErr").textContent = m; $("#ncErr").hidden = false; };
  if(nombre.length < 3) return err("Escribí el nombre completo.");
  if(!cat) return err("Primero conectá la caja a la planilla.");
  const ya = (cat.clientes || []).find(c => norm(c.nombre) === norm(nombre));
  if(ya && ya.ctacte) return err("Ya existe un cliente con ese nombre.");
  if(ya) ya.ctacte = true;
  else { const t = Date.now(); cat.clientes = [...(cat.clientes || []), {id:"CL-"+t.toString(36), nombre, tipo:"Especial", pct:0, ctacte:true, cuit:$("#ncCuit").value.trim(), tel:$("#ncTel").value.trim()}]; }
  guardar("catalog", cat);
  const c = cat.clientes.find(x => x.nombre === (ya ? ya.nombre : nombre));
  if(!c.id) c.id = "CL-" + Date.now().toString(36);
  encolar("cliente", c.id); $("#ncOverlay").hidden = true; toast(`📒 Cliente creado: ${c.nombre}`);
  const f = ncTras; ncTras = null; if(f) f(c.nombre); else { ccSel = c.nombre; if(!$("#tab-ctacte").hidden) renderCC(); }
}
$("#ccNuevo").onclick = () => abrirNuevoCliente();
$("#ncOk").onclick = crearCliente;
$("#ncCancel").onclick = () => { $("#ncOverlay").hidden = true; ncTras = null; };
$("#ncOverlay").addEventListener("keydown", e => { e.stopPropagation(); if(e.key === "Escape"){ e.preventDefault(); $("#ncOverlay").hidden = true; ncTras = null; } if(e.key === "Enter"){ e.preventDefault(); crearCliente(); } });
/* registrar pago */
let pgCli = null, pgAjuste = false, pgSigno = 1;
function abrirPago(nom, ajuste){
  if(!turnoAbierto()) return; pgCli = nom; pgMedio = "efectivo"; pgAjuste = !!ajuste; pgSigno = 1;
  $("#pgTit").textContent = pgAjuste ? "± Ajuste de cuenta" : "💵 Registrar pago"; $("#pgLbl").textContent = pgAjuste ? "Monto del ajuste" : "Monto que entrega";
  $("#pgNotaLbl").textContent = pgAjuste ? "Motivo (obligatorio)" : "Nota (opcional)"; $("#pgOk").textContent = pgAjuste ? "Guardar ajuste" : "Registrar pago";
  $("#pgAjNota").hidden = $("#pgSigno").hidden = !pgAjuste; $("#pgMedioBox").hidden = pgAjuste;
  document.querySelectorAll("#pgSigno button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.s === pgSigno));
  const sd = saldoCC(nom);
  $("#pgInfo").textContent = `${nom} · saldo ${money(sd)}`; $("#pgMonto").value = sd > 0 && !pgAjuste ? money(sd) : ""; $("#pgNota").value = ""; $("#pgErr").hidden = true;
  document.querySelectorAll("#pgMedio button").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === pgMedio));
  $("#pgOverlay").hidden = false; setTimeout(() => { $("#pgMonto").focus(); $("#pgMonto").select(); }, 30);
}
function registrarPago(){
  const monto = Math.round(toNum($("#pgMonto").value));
  if(!(monto > 0)){ $("#pgErr").textContent = "Poné el monto."; $("#pgErr").hidden = false; return; }
  if(pgAjuste && $("#pgNota").value.trim().length < 3){ $("#pgErr").textContent = "Escribí el motivo del ajuste."; $("#pgErr").hidden = false; $("#pgNota").focus(); return; }
  const t = new Date(), x = {id:(pgAjuste ? "AJ-" : "P-")+cfg.suc.slice(0,3)+(cfg.pc||"")+"-"+t.getTime().toString(36), fecha:ymd(t), hora:hm(t), ts:t.getTime(),
    sucursal:cfg.suc, pc:cfg.pc||"", cajero:cfg.turno.cajero, cliente:pgCli, monto: pgAjuste ? monto * pgSigno : monto, medio: pgAjuste ? "" : pgMedio, nota:$("#pgNota").value.trim(), anulado:false, ...(pgAjuste ? {mov:"Ajuste"} : {})};
  pagosCC.push(x); guardar("pagoscc", pagosCC); encolar("pagoCC", x.id);
  $("#pgOverlay").hidden = true; toast(`${pgAjuste ? "± Ajuste guardado" : `💵 Pago registrado: ${money(monto)}`} · nuevo saldo ${money(saldoCC(pgCli))}`, 4000);
  renderCC();
}
$("#pgSigno").addEventListener("click", e => { const b = e.target.closest("button"); if(!b) return; pgSigno = +b.dataset.s; document.querySelectorAll("#pgSigno button").forEach(x => x.setAttribute("aria-pressed", x === b)); });
/* 🧾 compra a cuenta facturada (en Don Gestión): N° + fecha. No mueve plata; el panel muestra las que faltan facturar */
let ccFact = leer("ccfact", {});
const factDe = x => ccFact[x.id] || (x.factura ? {factura:x.factura, fecha:x.fechaFactura} : null);
const factBtn = x => x.anulado ? "" : (f => f && f.factura ? `<button class="link" data-fc="${esc(x.id)}" type="button" title="Facturada el ${esc(fechaAR(f.fecha || ""))} · tocá para corregir">🧾 ${esc(f.factura)}</button>`
  : `<button class="btn sm soft" data-fc="${esc(x.id)}" type="button" title="Marcar como facturada">🧾 Facturar</button>`)(factDe(x));
function facturar(id){
  const ant = (ccFact[id] || {}).factura || "", n = prompt("N° de factura (vacío = quitar la marca de facturada):", ant);
  if(n == null) return;
  ccFact[id] = {factura: n.trim().slice(0, 40), fecha: n.trim() ? ymd(new Date()) : ""}; guardar("ccfact", ccFact); encolar("ccFactura", id);
  toast(n.trim() ? `🧾 Facturada: ${n.trim()}` : "Se quitó la marca de facturada"); renderCCDet();
}
$("#pgMedio").addEventListener("click", e => { const b = e.target.closest("button"); if(!b) return; pgMedio = b.dataset.m; document.querySelectorAll("#pgMedio button").forEach(x => x.setAttribute("aria-pressed", x.dataset.m === pgMedio)); });
$("#pgOk").onclick = registrarPago;
$("#pgCancel").onclick = () => { $("#pgOverlay").hidden = true; };
$("#pgOverlay").addEventListener("keydown", e => { e.stopPropagation(); if(e.key === "Escape"){ e.preventDefault(); $("#pgOverlay").hidden = true; } if(e.key === "Enter"){ e.preventDefault(); registrarPago(); } });

/* =====================================================================
   AVISOS DE ERROR → hoja Errores de la planilla.
   🔔 Precio mal: desde el carrito o el Catálogo. Mientras el encargado no ponga Estado, el producto sale "🔔 revisar" en todas las cajas.
   🐞 Error del sistema: barra lateral. Se adjunta sola la versión, sucursal, PC, cajero, pestaña y envíos pendientes.
   ===================================================================== */
let erDatos = null;
const enRevision = cod => !!cod && (((cat && cat.errores) || []).includes(String(cod)) || errores.some(x => x.clase === "precio" && x.cod === cod && x.ts > Date.now() - 864e5));
function avisarPrecio(p){
  erDatos = {clase:"precio", cod:p.cod, nombre:p.nombre, precio:p.precio};
  $("#erTit").textContent = "🔔 Avisar precio mal"; $("#erPreBox").hidden = false;
  $("#erInfo").textContent = `${p.nombre} · ${p.cod} · en la caja: ${money(p.precio)}` + (enRevision(p.cod) ? " · ya está avisado" : "");
  abrirError();
}
function avisarSistema(){
  erDatos = {clase:"sistema"};
  $("#erTit").textContent = "🐞 Avisar un error de la caja"; $("#erPreBox").hidden = true;
  $("#erInfo").textContent = "Contá qué estabas haciendo y qué pasó. Se envía sola la versión y la pestaña.";
  abrirError();
}
function abrirError(){ $("#erPre").value = ""; $("#erTxt").value = ""; $("#erErr").hidden = true; $("#erOverlay").hidden = false; setTimeout(() => ($("#erPreBox").hidden ? $("#erTxt") : $("#erPre")).focus(), 30); }
function cerrarError(){ $("#erOverlay").hidden = true; if(!$("#tab-venta").hidden) focusQ(); }
function enviarError(){
  const texto = $("#erTxt").value.trim(), correcto = Math.round(toNum($("#erPre").value)) || "";
  if(erDatos.clase === "sistema" && texto.length < 5){ $("#erErr").textContent = "Contá qué pasó."; $("#erErr").hidden = false; return; }
  if(erDatos.clase === "precio" && !correcto && texto.length < 3){ $("#erErr").textContent = "Poné el precio correcto o qué pasó."; $("#erErr").hidden = false; return; }
  const t = new Date(), tab = (Object.keys(TABS).find(k => !$("#tab-"+k).hidden) || "");
  const nav = (navigator.userAgent.match(/(Edg|Chrome|Firefox|Safari)\/[\d.]+/) || [""])[0];
  const x = {...erDatos, id:"E-"+cfg.suc.slice(0,3)+(cfg.pc||"")+"-"+t.getTime().toString(36), fecha:ymd(t), hora:hm(t), ts:t.getTime(),
    sucursal:cfg.suc, pc:cfg.pc||"", cajero:cfg.turno ? cfg.turno.cajero : "", correcto,
    texto: erDatos.clase === "sistema" ? `${texto} [pestaña ${tab} · ${queue.length} sin enviar · ${nav}]` : texto, version: VERSION};
  errores.push(x); guardar("errores", errores); encolar("error", x.id);
  cerrarError(); toast(x.clase === "precio" ? "🔔 Aviso enviado: el encargado revisa el precio" : "🐞 Aviso enviado. ¡Gracias!");
  renderCart(); if(!$("#tab-catalogo").hidden) renderCatalogo();
}
$("#erOk").onclick = enviarError;
$("#erCancel").onclick = cerrarError;
$("#bError").onclick = () => { if(turnoAbierto()) avisarSistema(); };
$("#erOverlay").addEventListener("keydown", e => { e.stopPropagation(); if(e.key === "Escape"){ e.preventDefault(); cerrarError(); } if(e.key === "Enter" && e.target.id === "erPre"){ e.preventDefault(); $("#erTxt").focus(); } });

/* =====================================================================
   PAUSA (🌀 en la barra lateral): un spinner para descargar y una guía de respiración lenta (4 s / 6 s).
   No toca la venta: se cierra con Esc o ✕ y la caja sigue igual.
   ===================================================================== */
let pzModo = "spin", ang = 0, vel = 0, vueltas = 0, girando = false, arrastre = null, respT = null;
function abrirPausa(){ $("#spinG").innerHTML = cfg.turno ? avatarDe(cfg.turno.cajero) : ""; $("#pausa").hidden = false; modoPausa(pzModo); }
function cerrarPausa(){ $("#pausa").hidden = true; clearTimeout(respT); $("#resp").className = "resp"; if(!$("#tab-venta").hidden) focusQ(); }
function modoPausa(m){
  pzModo = m; document.querySelectorAll("#pzModo button").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === m));
  $("#pzSpin").hidden = m !== "spin"; $("#pzResp").hidden = m !== "resp";
  clearTimeout(respT); $("#resp").className = "resp";
  if(m === "resp"){ void $("#resp").offsetWidth;                                     // arranca chico: el navegador tiene que "ver" el tamaño inicial
    requestAnimationFrame(() => requestAnimationFrame(() => respirar(true))); } else $("#spin").focus();
}
function respirar(adentro){
  if($("#pausa").hidden || pzModo !== "resp") return;
  $("#resp").className = "resp " + (adentro ? "in" : "out"); $("#respTxt").textContent = adentro ? "Inhalá…" : "Exhalá despacio…";
  respT = setTimeout(() => respirar(!adentro), adentro ? 4000 : 6000);
}
function girar(){
  if(girando) return; girando = true;
  const paso = () => {
    ang += vel; vel *= 0.985;
    const v = Math.floor(Math.abs(ang) / 360); if(v !== vueltas){ vueltas = v; $("#spinN").textContent = `${vueltas} vuelta${vueltas === 1 ? "" : "s"}`; }
    $("#spinG").style.transform = `rotate(${ang % 360}deg)`;
    if(Math.abs(vel) > 0.05 && !$("#pausa").hidden) requestAnimationFrame(paso); else { vel = 0; girando = false; }
  };
  requestAnimationFrame(paso);
}
const angulo = e => { const b = $("#spin").getBoundingClientRect(); return Math.atan2(e.clientY - b.top - b.height/2, e.clientX - b.left - b.width/2) * 180 / Math.PI; };
$("#spin").addEventListener("pointerdown", e => { $("#spin").setPointerCapture(e.pointerId); arrastre = {a: angulo(e), t: performance.now()}; vel = 0; });
$("#spin").addEventListener("pointermove", e => {
  if(!arrastre) return;
  const a = angulo(e), t = performance.now(); let d = a - arrastre.a; if(d > 180) d -= 360; if(d < -180) d += 360;
  ang += d; vel = Math.max(-40, Math.min(40, d / Math.max(1, t - arrastre.t) * 16)); arrastre = {a, t};
  $("#spinG").style.transform = `rotate(${ang % 360}deg)`;
});
$("#spin").addEventListener("pointerup", () => { arrastre = null; girar(); });
$("#spin").setAttribute("tabindex", "0");
$("#pausa").addEventListener("keydown", e => {
  e.stopPropagation();
  if(e.key === "Escape"){ e.preventDefault(); cerrarPausa(); }
  else if(e.key === " " && pzModo === "spin"){ e.preventDefault(); vel = Math.min(40, Math.abs(vel) + 12); girar(); }
});
$("#pzModo").addEventListener("click", e => { const b = e.target.closest("button"); if(b) modoPausa(b.dataset.m); });
$("#pzX").onclick = cerrarPausa;
$("#bPausa").onclick = () => $("#pausa").hidden ? abrirPausa() : cerrarPausa();

/* =====================================================================
   GASTOS (💸 Gasto o F9). Caja = sale del cajón → se resta solo en el cierre · Reserva = otra plata, no toca el cierre.
   Se envían a la hoja "Gastos caja" de la planilla. Se pueden anular hasta el cierre.
   ===================================================================== */
let gaOri = "caja";
const desdeTurno = () => Math.max(corte(), inicioHoy());
const gastosTurno = () => gastos.filter(g => g.sucursal===cfg.suc && (g.pc||"")===(cfg.pc||"") && g.ts > desdeTurno());
const gastosCajaLocal = () => gastos.filter(g => g.sucursal===cfg.suc && g.origen==="caja" && !g.anulado && g.ts > desdeTurno()).reduce((a,g) => a + g.monto, 0);
function abrirGasto(){
  if(!turnoAbierto()) return;
  $("#gaMonto").value = ""; $("#gaCon").value = ""; gaOri = "caja"; $("#gaErr").hidden = true; renderGastos();
  $("#gaOverlay").hidden = false; setTimeout(() => $("#gaMonto").focus(), 30);
}
function cerrarGasto(){ $("#gaOverlay").hidden = true; if(!$("#tab-venta").hidden) focusQ(); }
function renderGastos(){
  document.querySelectorAll("#gaOri button").forEach(b => b.setAttribute("aria-pressed", b.dataset.o === gaOri));
  $("#gaSug").innerHTML = [...new Set(gastos.map(g => g.concepto))].slice(-20).map(c => `<option value="${esc(c)}">`).join("");
  $("#gaList").innerHTML = gastosTurno().sort((a,b) => b.ts - a.ts).map(g => `<li class="${g.anulado ? "anul" : ""}"><span>${g.hora} · ${esc(g.concepto)} · ${g.origen === "reserva" ? "🔒 Reserva" : "💵 Caja"}</span><b>${money(g.monto)}</b>${g.anulado ? "" : `<button class="x" data-g="${esc(g.id)}" type="button" title="Anular">✕</button>`}</li>`).join("")
    || `<li>Sin gastos en este turno.</li>`;
}
function anotarGasto(){
  const monto = Math.round(toNum($("#gaMonto").value)), concepto = $("#gaCon").value.trim().replace(/\s+/g, " ");
  const err = m => { $("#gaErr").textContent = m; $("#gaErr").hidden = false; };
  if(!(monto > 0)) return err("Poné el monto.");
  if(concepto.length < 3) return err("Escribí en qué se gastó.");
  const t = new Date(), g = {id:"G-"+cfg.suc.slice(0,3)+(cfg.pc||"")+"-"+t.getTime().toString(36), fecha:ymd(t), hora:hm(t), ts:t.getTime(),
    sucursal:cfg.suc, pc:cfg.pc||"", cajero:cfg.turno.cajero, monto, concepto, origen:gaOri, anulado:false};
  gastos.push(g); guardar("gastos", gastos); encolar("gasto", g.id);
  toast(`💸 Gasto anotado: ${money(monto)} ${gaOri === "caja" ? "(se resta en el cierre)" : "(de la reserva)"}`);
  cerrarGasto(); if(!$("#tab-cierre").hidden) renderCierre();
}
$("#bGasto").onclick = abrirGasto;
$("#gaOk").onclick = anotarGasto;
$("#gaCancel").onclick = cerrarGasto;
$("#gaOri").addEventListener("click", e => { const b = e.target.closest("button"); if(!b) return; gaOri = b.dataset.o; renderGastos(); });
$("#gaList").addEventListener("click", e => {
  const b = e.target.closest("[data-g]"); if(!b) return;
  dobleToque(b, "¿Anular?", () => {
    const g = gastos.find(x => x.id === b.dataset.g); if(!g) return;
    g.anulado = true; guardar("gastos", gastos); encolar("gastoAnul", g.id); renderGastos(); toast("Gasto anulado");
    if(!$("#tab-cierre").hidden) renderCierre();
  });
});
$("#gaOverlay").addEventListener("keydown", e => {
  e.stopPropagation();
  if(e.key === "Escape"){ e.preventDefault(); cerrarGasto(); }
  else if(e.key === "Enter"){ e.preventDefault(); if(e.target.id === "gaMonto") $("#gaCon").focus(); else anotarGasto(); }
});

/* elegir cliente (cualquier cajero) u otro % (con PIN del encargado, se verifica en la planilla) */
function abrirClientes(){
  $("#cliQ").value = ""; $("#libPct").value = ""; $("#libMot").value = ""; $("#libPin").value = ""; $("#libErr").hidden = true;
  renderClientes(); $("#cliOverlay").hidden = false; setTimeout(() => $("#cliQ").focus(), 30);
}
function renderClientes(){
  const q = norm($("#cliQ").value), cl = ((cat && cat.clientes) || []).filter(c => !q || norm(c.nombre).includes(q));
  $("#cliList").innerHTML = cl.map(c => `<li><button data-n="${esc(c.nombre)}" aria-pressed="${!!(descCli && descCli.motivo === c.nombre)}"><span>${/empresa/i.test(c.tipo) ? "🏢" : "⭐"} ${esc(c.nombre)}</span><b>${c.pct}%</b></button></li>`).join("")
    || `<li class="note">${(cat && cat.clientes || []).length ? "Sin resultados." : "Todavía no hay clientes en la hoja Clientes de la planilla."}</li>`;
  cliEquipo(q);   // v3.85
}
function cerrarClientes(){ $("#cliOverlay").hidden = true; renderDesc(); if($("#cobro").hidden) focusQ(); else if(medio === "efectivo") $("#pagaCon").focus(); }
$("#cliQ").addEventListener("input", renderClientes);
$("#cliList").addEventListener("click", e => {
  const b = e.target.closest("button[data-n]"); if(!b) return;
  const c = (cat.clientes || []).find(x => x.nombre === b.dataset.n); if(!c) return;
  descCli = {tipo:"cliente", pct:+c.pct, motivo:c.nombre}; descOn = true; cerrarClientes(); updVuelto();
});
$("#cliCancel").onclick = cerrarClientes;
$("#cliQuitar").onclick = () => { descCli = null; cerrarClientes(); updVuelto(); };
$("#libOk").onclick = async () => {
  const pct = Math.round(toNum($("#libPct").value)), mot = $("#libMot").value.trim(), pin = $("#libPin").value.trim(), err = m => { $("#libErr").textContent = m; $("#libErr").hidden = false; };
  if(!(pct > 0 && pct <= 50)) return err("Poné un % entre 1 y 50.");
  if(mot.length < 3) return err("Escribí el motivo.");
  if(!pin) return err("Falta el PIN del encargado.");
  $("#libOk").textContent = "Verificando…";
  try{
    const ok = DEMO ? pin === "1234" : !!(cfg.url && (await api("autorizar", {pin})).ok);
    if(!ok) return err(DEMO ? "En la demo el PIN es 1234." : cfg.url ? "PIN incorrecto (después de 5 errores se bloquea 10 minutos)." : "Sin conexión con la planilla no se puede autorizar.");
    descCli = {tipo:"libre", pct, motivo: mot}; descOn = true; cerrarClientes(); updVuelto(); toast(`✋ Descuento ${pct}% autorizado`);
  }catch(e){ err("No se pudo verificar el PIN: revisá la conexión."); }
  finally{ $("#libOk").textContent = "Autorizar"; }
};
$("#cliOverlay").addEventListener("keydown", e => { e.stopPropagation(); if(e.key === "Escape"){ e.preventDefault(); cerrarClientes(); } if(e.key === "Enter" && e.target.id === "libPin"){ e.preventDefault(); $("#libOk").click(); } });
const resetDesc = () => { descOn = true; descBloq = false; descCli = null; };
function updVuelto(){ updDos(); const tot=aCobrar(), p=toNum($("#pagaCon").value);
  $("#vuelto").textContent = p ? (p>=tot ? money(p-tot) : "falta "+money(tot-p)) : "—"; }
function confirmar(){
  if(!medio) return;
  if(cart.some(l => !(l.precio > 0 || (ES_SENA(l) && l.precio < 0)) || !(l.cant > 0))){ /* v3.66: "− Seña" va en negativo */ $("#cobroErr").textContent = "Falta precio o cantidad en una línea."; $("#cobroErr").hidden = false; return; }
  const tot = aCobrar(), p = toNum($("#pagaCon").value), d = descAplicado() ? mejorDescCobro() : null;
  const p1 = Math.round(toNum($("#parte1").value)), dos = medio2 ? [{m:medio, monto:p1}, {m:medio2, monto:tot - p1}] : null;   // v3.67
  if(dos && !dosCalc().ok){ $("#cobroErr").textContent = `Escribí cuánto paga en ${medioL(medio)} (menos que ${money(dosCalc().max1)}); el resto va en ${medioL(medio2)}.`; $("#cobroErr").hidden = false; $("#parte1").focus(); return; }
  if(!medio2 && medio==="efectivo" && p && p<tot){ $("#cobroErr").textContent="El monto recibido es menor al total."; $("#cobroErr").hidden=false; return; }
  if(!medio2 && medio==="efectivo" && p > Math.max(tot * 20, 200000)){ $("#pagaCon").value = ""; updVuelto(); $("#pagaCon").focus();
    $("#cobroErr").textContent = `¿Paga con ${money(p)}? Parece un código de barras: se borró. Para agregar un producto, Esc.`; $("#cobroErr").hidden = false; avisarCobro("Revisá \"Paga con\""); return; }
  if(!dos && medio === "ctacte" && !ccEdit && esEq(ccCli)){                                    // v3.85 · 👥 cuenta del equipo
    if(cart.some(ES_SUBE)){ $("#cobroErr").textContent = "La SUBE no va a la cuenta del equipo: sacala de la venta y cobrala aparte."; $("#cobroErr").hidden = false; return; }
    const e = EQ(), nuevo = saldoCC(ccCli) + tot;
    if(e && +e.tope > 0 && nuevo > +e.tope && eqTopeOk !== ccCli + "|" + tot){ abrirTopeEq(ccCli, nuevo, +e.tope, tot); return; }
  }
  if(ccEdit) return confirmarMod(tot, d);
  const t = new Date(), fecha = ymd(t);
  const s = {
    id: cfg.suc.slice(0,3)+(cfg.pc||"")+"-"+t.getTime().toString(36)+Math.random().toString(36).slice(2,5),
    fecha, hora: hm(t), ts: t.getTime(), sucursal: cfg.suc, pc: cfg.pc || "", cajero: cfg.turno.cajero,
    n: sales.filter(x => x.fecha===fecha && x.sucursal===cfg.suc && (x.pc||"")===(cfg.pc||"")).length + 1,
    items: cart.map(l => ({cod:l.cod, nombre:l.nombre, cat:l.cat, cant:l.cant, precio:l.precio, ...(conCombo(l) ? {combo:l.combo, sub:subt(l)} : {})})),
    total: tot, medio: dos ? "mixto" : medio, ...(dos ? {pagos: dos} : {}), pagaCon: !dos && medio==="efectivo" && p ? p : null, anulada: false, ...(medio === "ctacte" ? {cliente: ccCli} : {}), ...(d ? {desc:d.monto, descPct:d.pct, descTipo:d.tipo, descMotivo:d.motivo} : {})
  };
  sales.push(s); guardar("sales", sales); encolar("venta", s.id);
  prTrasVenta(s, cart);                                                                     // v3.66: seña cobrada / listas entregadas
  ultimaId = s.id; cart = []; resetDesc(); ccCli = null; closeCobro(); renderCart(); focusQ();
}

