/* CAJA · DA BOX · barra.js (v3.89) · 12 · teclado global, recordatorios, links, nota propia, faltantes ↗, 🏷️ catálogo y etiquetas
   Se carga desde caja-rapida.html / caja-beta.html en orden: nucleo → venta → ticket → barra → presupuestos → copias → cierre → conexion → reloj → arranque.
   Todo comparte el mismo ámbito (antes era un solo bloque adentro del HTML). */
"use strict";
/* =====================================================================
   12. TECLADO GLOBAL
   ===================================================================== */
document.addEventListener("keydown", e => {
  if(relojOv()) return;   // v3.85
  if(e.target && e.target.id === "notaTxt") return;
  if(!$("#faOverlay").hidden){ if(e.key==="Escape"){ e.preventDefault(); cerrarFaltante(); } return; }
  { const ov = ["#trOverlay","#vpOverlay","#arOverlay","#tpOverlay","#waOverlay","#avOverlay","#fcOverlay"].filter(s => !$(s).hidden);   // v3.74 · v3.80: manejan sus teclas; Esc cierra aunque el foco quede afuera
    if(ov.length){ if(e.key === "Escape"){ e.preventDefault(); const o = ov[ov.length - 1]; o === "#trOverlay" ? trCerrar() : o === "#vpOverlay" ? vpCerrar() : $(o).hidden = true; } return; } }   // v3.74 · v3.78: manejan sus teclas
  if(!$("#ccOverlay").hidden || !$("#ncOverlay").hidden || !$("#pgOverlay").hidden) return;
  if(!$("#erOverlay").hidden){ if(e.key==="Escape"){ e.preventDefault(); cerrarError(); } return; }
  if(!$("#gaOverlay").hidden){ if(e.key==="Escape"){ e.preventDefault(); cerrarGasto(); } return; }
  if(e.key === "F9"){ e.preventDefault(); abrirGasto(); return; }
  if(!$("#cliOverlay").hidden){ if(e.key==="Escape"){ e.preventDefault(); cerrarClientes(); } return; }
  if(!$("#avOverlay").hidden){ if(e.key==="Escape"){ e.preventDefault(); $("#avOverlay").hidden = true; } return; }
  if(!$("#imgOverlay").hidden){ if(e.key==="Escape"){ e.preventDefault(); $("#imgOverlay").hidden = true; } return; }
  if(!$("#mdOverlay").hidden){
    if(e.key==="Escape"){ e.preventDefault(); cerrarMedio(); }
    else if(e.key==="Enter"){ e.preventDefault(); $("#mdOk").click(); }
    else { const m = MEDIOS.find(x => x.tecla.toLowerCase() === e.key.toLowerCase()); if(m){ e.preventDefault(); mdSel = m.k; renderMedioSel(); } }
    return;
  }
  if(bloqueada || !$("#apertura").hidden) return;
  if(!$("#tkOverlay").hidden){
    if(e.key==="Escape"){ e.preventDefault(); cerrarTicket(); }
    else if(e.key==="Enter"){ e.preventDefault(); if(document.activeElement === $("#tkClose")) cerrarTicket(); else $("#tkPrint").onclick(); }
    return;
  }
  if(!$("#tab-catalogo").hidden){ const tg=(e.target.tagName||"").toLowerCase(); if(!["input","select","textarea"].includes(tg) && e.key.length===1 && !e.ctrlKey && !e.altKey && !e.metaKey) $("#cq").focus(); return; }
  if(!$("#tab-presu").hidden){ const tg=(e.target.tagName||"").toLowerCase(); if(!["input","select","textarea"].includes(tg) && e.key.length===1 && !e.ctrlKey && !e.altKey && !e.metaKey) $("#pq").focus(); return; }
  if($("#tab-venta").hidden) return;
  if(e.key==="F3"){ e.preventDefault(); trAbrir(); return; }                                // v3.74: 📥 traer presupuesto
  if(e.key==="F4"){ e.preventDefault(); ultimaId ? abrirTicket(ultimaId) : toast("Todavía no hay ventas"); return; }
  if(e.key==="F7"){ e.preventDefault(); toggleQc(); return; }
  if(e.key==="F6"){ e.preventDefault(); if(esperas.length && !cart.length) retomar(0); else ponerEnEspera(); return; }
  if(e.key==="F8"){ e.preventDefault(); if(!$("#calcBody").hidden && document.activeElement !== $("#cIn")) $("#cIn").focus(); else toggleCalc(); return; }
  const cobrando = !$("#cobro").hidden;
  if(!cobrando && e.altKey && /^Digit[1-9]$/.test(e.code)){ const i=+e.code.slice(5)-1, fv=favPool()[i-FIJOS.length]; if(i<FIJOS.length){ e.preventDefault(); agregar(pool[i], parseQ(q.value).qty); } else if(fv){ e.preventDefault(); agregar(fv, parseQ(q.value).qty); } return; }
  if(cobrando){
    if(e.key==="Escape"){ e.preventDefault(); closeCobro(); focusQ(); return; }
    if(e.key==="Enter"){ e.preventDefault();
      if(Date.now() - cbDig < 300 && document.activeElement !== $("#pagaCon") && document.activeElement !== $("#parte1")){ cbDig = 0; avisarCobro("Escaneaste un producto mientras cobrabas: tocá Esc para agregarlo"); return; }   // lector de códigos
      confirmar(); return; }
    if(e.key==="Tab"){ e.preventDefault(); const i = MEDIOS.findIndex(x => x.k === medio), n = MEDIOS.length;
      setMedio(MEDIOS[(i + (e.shiftKey ? n-1 : 1)) % n].k); return; }
    if(e.target.closest && e.target.closest("#lines, textarea, #ccOverlay, #cliOverlay")) return;   // escribiendo en una línea u otro campo: las letras no cambian el medio
    if(e.ctrlKey || e.altKey || e.metaKey || e.key.length !== 1) return;
    if(e.key === "+"){ e.preventDefault(); $("#bDos").click(); return; }                    // v3.67: dos medios
    if(/\d/.test(e.key)){ if(document.activeElement !== $("#pagaCon") && document.activeElement !== $("#parte1")){ e.preventDefault(); cbDig = Date.now(); if(medio !== "efectivo") avisarCobro("Estás cobrando: los números van en \"Paga con\" (efectivo). Para agregar productos, Esc"); } return; }
    if(!/\p{L}/u.test(e.key)) return;
    e.preventDefault();
    const ahora = Date.now(), seguidas = ahora - cbTeclas < 700; cbTeclas = ahora;   // letras seguidas = está escribiendo un producto, no eligiendo medio
    if(seguidas){ if(cbAntes && medio !== cbAntes) setMedio(cbAntes); avisarCobro("Estás cobrando: lo que escribís no va a la búsqueda. Esc = volver a la venta"); return; }
    cbAntes = medio;
    if(e.key.toLowerCase() === "d"){ toggleDesc(); return; }
    const m = MEDIOS.find(x => x.tecla.toLowerCase() === e.key.toLowerCase());
    if(m) setMedio(m.k); else avisarCobro(`Estás cobrando. Medios: ${MEDIOS.map(x => x.tecla + " " + x.l).join(" · ")} · Esc = volver`);
    return;
  }
  const tag = (e.target.tagName||"").toLowerCase();
  if(!["input","textarea","select"].includes(tag) && e.key.length===1 && !e.ctrlKey && !e.metaKey && !e.altKey) q.focus();
});

/* =====================================================================
   12a. RECORDATORIOS (hoja Avisos) — en la barra lateral, se marcan con ✓ y se minimizan
   ===================================================================== */
const DIAS_SEM = ["dom","lun","mar","mie","jue","vie","sab"];
const avId = a => norm(a.texto + "|" + a.desde).replace(/\W+/g,"").slice(0,40);
function avisosHoy(){
  const hoy = ymd(new Date()), dia = DIAS_SEM[new Date().getDay()];
  return ((cat && cat.avisos) || []).filter(a =>
    (!a.sucursal || a.sucursal === cfg.suc) && a.desde && a.desde <= hoy && hoy <= (a.hasta || a.desde) &&
    (!a.dias || /todos/i.test(a.dias) || norm(a.dias).includes(dia)));
}
function renderAvisos(){
  const ok = leer("avisosOk", {}), hoy = ymd(new Date()), vistos = ok.fecha === hoy ? ok.ids : [];
  const lista = avisosHoy().filter(a => !vistos.includes(avId(a)));
  $("#avisos").hidden = !lista.length || !turnoAbierto();
  $("#avN").textContent = lista.length;
  $("#avisos").classList.toggle("min", !!leer("avisosMin", false));
  $("#avFl").textContent = leer("avisosMin", false) ? "▸" : "▾";
  $("#avList").innerHTML = lista.map(a => `<li><span>${esc(a.texto)}</span><button data-ok="${avId(a)}" title="Listo">✓</button></li>`).join("");
}
$("#avToggle").onclick = () => { guardar("avisosMin", !leer("avisosMin", false)); renderAvisos(); };
$("#avList").addEventListener("click", e => {
  const b = e.target.closest("[data-ok]"); if(!b) return;
  const hoy = ymd(new Date()), ok = leer("avisosOk", {});
  guardar("avisosOk", {fecha:hoy, ids:[...(ok.fecha===hoy ? ok.ids : []), b.dataset.ok]}); renderAvisos();
});

/* =====================================================================
   12a2. LINKS (hoja Links: Nombre | Link | Sucursal | Empleado) — en la barra lateral.
   Con Empleado: solo le aparece a esa persona (ej. su hoja de horarios). Solo se aceptan links https.
   ===================================================================== */
function renderLinks(){
  const caj = norm(cfg.turno ? cfg.turno.cajero : "");
  const lista = ((cat && cat.links) || []).filter(l => /^https:\/\//i.test(l.url) &&
    (!l.sucursal || l.sucursal === cfg.suc) && (!l.empleado || norm(l.empleado) === caj));
  $("#links").hidden = !lista.length || !turnoAbierto();
  $("#links").classList.toggle("min", !!leer("linksMin", false)); $("#lkFl").textContent = leer("linksMin", false) ? "▸" : "▾";
  $("#lkList").innerHTML = lista.map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" title="${esc(l.url)}">${l.empleado ? "🕒" : "🔗"} ${esc(l.nombre)}</a></li>`).join("");
}
$("#lkToggle").onclick = () => { guardar("linksMin", !leer("linksMin", false)); renderLinks(); };

/* =====================================================================
   12a3. NOTA PROPIA (tipo Keep): una por persona, guardada solo en esta PC.
   📌 Fijada = queda abierta al cambiar de pestaña y al volver a abrir la caja.
   ===================================================================== */
const notaKey = () => "nota." + norm(cfg.turno ? cfg.turno.cajero : "pc").replace(/\W+/g, "_");
let notaT;
function cargarNota(){
  const n = leer(notaKey(), {t:"", pin:false, mod:0});
  $("#notaTxt").value = n.t; $("#notaPin").setAttribute("aria-pressed", !!n.pin);
  $("#notaTit").textContent = "🗒️ Nota" + (cfg.turno ? " de " + cfg.turno.cajero : "");
  $("#notaInfo").textContent = n.mod ? "Guardada " + new Date(n.mod).toLocaleString("es-AR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}) : "Solo en esta PC";
  $("#nota").hidden = !(n.pin && turnoAbierto());
  notaPrev(n);
}
function notaPrev(n){ const l = String(n.t || "").trim().split("\n")[0]; $("#notaPrev").textContent = l ? (n.pin ? "📌 " : "") + l : "Tocá para anotar"; }
function guardarNota(extra={}){
  const n = {...leer(notaKey(), {t:"", pin:false}), t:$("#notaTxt").value, mod:Date.now(), ...extra};
  guardar(notaKey(), n); $("#notaInfo").textContent = "Guardada " + hm(new Date()); notaPrev(n);
}
$("#bNota").onclick = () => { const abrir = $("#nota").hidden; if(abrir) cargarNota(); $("#nota").hidden = !abrir; if(abrir) $("#notaTxt").focus(); };
$("#notaX").onclick = () => { $("#nota").hidden = true; guardarNota({pin:false}); $("#notaPin").setAttribute("aria-pressed", false); };
$("#notaPin").onclick = () => { const pin = $("#notaPin").getAttribute("aria-pressed") !== "true"; $("#notaPin").setAttribute("aria-pressed", pin); guardarNota({pin}); toast(pin ? "📌 Nota fijada" : "Nota sin fijar"); };
$("#notaTxt").addEventListener("input", () => { clearTimeout(notaT); notaT = setTimeout(guardarNota, 400); });
$("#notaTxt").addEventListener("keydown", e => { e.stopPropagation(); if(e.key === "Escape"){ $("#nota").hidden = true; focusQ(); } });


/* ✏️ MODIFICAR UNA VENTA A CUENTA de otro día (Joa): PIN del encargado → se carga en el carrito con precios editables → se cobra con Cta. cte.
   No va a "Ventas de hoy" ni al cierre: la planilla reescribe esa venta (misma fecha) y corrige el saldo. Las de hoy: anular y cargar de nuevo. */
let ccEdit = null, ccMods = leer("ccmods", []), mvId = null;
const modDe = id => ccMods.filter(m => m.id === id).sort((a,b) => b.ts - a.ts)[0];
const modPend = id => queue.some(o => o.tipo === "ccModificar" && (ccMods.find(m => m.modId === o.id) || {}).id === id);
function abrirModCC(id){
  if(!turnoAbierto()){ toast("Abrí el turno primero"); return; }
  if(cart.length){ toast("Hay una venta en curso: cobrala, vaciala o ponela en espera (F6)", 4000); return; }
  if(modPend(id)){ toast("Esa venta tiene una modificación sin enviar: esperá a que se envíe"); return; }
  if(!cfg.url && !DEMO){ toast("Sin conexión con la planilla no se puede modificar"); return; }
  mvId = id; const x = (ccMovs[ccSel] || []).find(y => y.id === id) || sales.find(y => y.id === id) || {};
  $("#mvInfo").textContent = `${ccSel} · compra del ${fechaAR(x.fecha || "")} · ${money(x.monto != null ? x.monto : x.total)}`;
  $("#mvPin").value = ""; $("#mvErr").hidden = true; $("#mvOverlay").hidden = false; setTimeout(() => $("#mvPin").focus(), 30);
}
function cerrarModCC(){ $("#mvOverlay").hidden = true; mvId = null; }
async function okModCC(){
  const pin = $("#mvPin").value.trim(), err = m => { $("#mvErr").textContent = m; $("#mvErr").hidden = false; };
  if(pin.length < 4) return err("Poné el PIN del encargado.");
  $("#mvOk").textContent = "Verificando…";
  try{
    const a = DEMO ? {ok: pin === "1234"} : await api("autorizar", {pin});
    if(!a.ok) return err(DEMO ? "En la demo el PIN es 1234." : "PIN incorrecto (después de 5 errores se bloquea 10 minutos).");
    const v = DEMO ? demoVentaCC(mvId) : await api("ventaItems", {id: mvId});
    if(!v || v.error) return err((v && v.error) || "No se encontró la venta.");
    cart = v.items.map(i => { const p = pool.find(x => x.cod === i.cod && !x._open);
      return {cod:i.cod, nombre:i.nombre, cat:i.cat || (p && p.cat) || "", cant:i.cant, precio:i.precio, edit:true, ...(p && p.combo ? {combo:p.combo} : {})}; });
    resetDesc(); elegirCC(v.cliente || ccSel); medioPreset = "ctacte";
    ccEdit = {id:v.id, fecha:v.fecha, hora:v.hora, sucursal:v.sucursal, cliente:v.cliente || ccSel, totalAnt:v.total};
    cerrarModCC(); showTab("venta"); renderCart();
    toast(`✏️ Cambiá lo que haga falta y cobrá con Cta. cte. (antes ${money(v.total)})`, 5000);
  }catch(e){ err(ERR_CONEXION[e && e.tipo] || "No se pudo conectar con la planilla."); }
  finally{ $("#mvOk").textContent = "Abrir para modificar"; }
}
function demoVentaCC(id){ return {id, fecha:ymd(new Date(Date.now() - 864e5)), hora:"10:00", sucursal:cfg.suc, cliente:ccSel, total:5000, items:[{cod:"DEMO1", nombre:"Producto de prueba", cat:"VARIOS", cant:2, precio:2500, sub:5000}]}; }
function confirmarMod(tot, d){
  const t = new Date(), m = {modId:"MOD-"+cfg.suc.slice(0,3)+(cfg.pc||"")+"-"+t.getTime().toString(36), id:ccEdit.id, fecha:ymd(t), hora:hm(t), ts:t.getTime(),
    sucursal:cfg.suc, cajero:cfg.turno.cajero, cliente:ccEdit.cliente, totalAnt:ccEdit.totalAnt, fechaVenta:ccEdit.fecha,
    items: cart.map(l => ({cod:l.cod, nombre:l.nombre, cat:l.cat, cant:l.cant, precio:l.precio, sub:subt(l)})), total: tot,
    ...(d ? {desc:d.monto, descPct:d.pct, descTipo:d.tipo, descMotivo:d.motivo} : {})};
  ccMods.push(m); guardar("ccmods", ccMods); encolar("ccModificar", m.modId);
  toast(`✏️ Venta del ${fechaAR(m.fechaVenta)} modificada: ${money(m.totalAnt)} → ${money(tot)}`, 5000);
  ccSel = m.cliente; ccEdit = null; cart = []; resetDesc(); ccCli = null; closeCobro(); renderCart(); showTab("ctacte");
}
$("#mvOk").onclick = okModCC;
$("#mvCancel").onclick = cerrarModCC;
$("#mvOverlay").addEventListener("keydown", e => { e.stopPropagation(); if(e.key === "Escape"){ e.preventDefault(); cerrarModCC(); } if(e.key === "Enter"){ e.preventDefault(); okModCC(); } });

/* =====================================================================
   📝 FALTANTES · v3.74 limpieza: la libreta de la sucursal vive en faltantes.html?suc= (otra pestaña, desde v3.54).
   Acá quedan: el número de "📝 Faltantes ↗" (lo que viene en camino) y la ventanita ⚠️ de 🏷️ Etiquetas (va por la cola).
   ===================================================================== */
let flEst = leer("faltEst", {});                                            // estados que hayan quedado en la cola (versiones viejas)
async function cargarFalt(){
  if(!cfg.url || DEMO || !cfg.suc) return;
  try{ const r = await api("faltantesSuc", {sucursal:cfg.suc});
    if(r && r.faltantes){ const n = r.faltantes.filter(x => ["Depósito","Pedido"].includes(x.estado)).length; $("#flN").hidden = !n; $("#flN").textContent = n || ""; } }
  catch(e){}
}
function abrirFaltantes(){
  if(!cfg.suc){ toast("Primero configurá la sucursal (Ajustes)."); return; }
  const w = window.open(`faltantes.html?suc=${encodeURIComponent(cfg.suc)}${DEMO ? "&demo" : ""}`, "faltantes-" + cfg.suc);
  if(!w) toast("El navegador bloqueó la pestaña nueva: permití ventanas emergentes para este sitio.", 6000);
  cargarFalt();
}
setInterval(() => { if(!document.hidden) cargarFalt(); }, 10 * 60 * 1000);   // el número de "📝 Faltantes" (lo que viene en camino) se actualiza solo

/* =====================================================================
   12b. CATÁLOGO: consulta de precios (no carga ventas) + cola de etiquetas
   ===================================================================== */
const MAX_TABLA = 200;
let etiquetas = [], faProd = null;
/* faltantes: se anotan en la hoja Faltantes (sucursal, quién, producto, observación) */
function abrirFaltante(p){                                                  // v3.74: vuelve la ventanita (se sacó la libreta de adentro de la caja)
  if(!cfg.suc){ toast("Primero configurá la sucursal (Ajustes)."); return; }
  faProd = p; $("#faProd").textContent = p.nombre + (p.cod ? " · " + p.cod : ""); $("#faObs").value = ""; $("#faOverlay").hidden = false; $("#faObs").focus(); }
function cerrarFaltante(){ $("#faOverlay").hidden = true; faProd = null; $("#cq").focus(); }
$("#faCancel").onclick = cerrarFaltante;
$("#faOk").onclick = () => {
  if(!faProd) return;
  const t = new Date(), f = {id:"F-"+cfg.suc.slice(0,3)+(cfg.pc||"")+"-"+t.getTime().toString(36), fecha:ymd(t), hora:hm(t), ts:t.getTime(),
    sucursal:cfg.suc, cajero:cfg.turno ? cfg.turno.cajero : "", cod:faProd.cod, nombre:faProd.nombre, cant:0, nada:false, obs:$("#faObs").value.trim()};
  faltantes.push(f); guardar("faltantes", faltantes); encolar("faltante", f.id);
  toast("⚠️ Faltante anotado: " + faProd.nombre + " · se ve en 📝 Faltantes ↗", 3500); cerrarFaltante();
};
$("#faObs").addEventListener("keydown", e => { if(e.key==="Enter" && !e.shiftKey){ e.preventDefault(); $("#faOk").click(); } });                       // [{cod, nombre, precio, cant}]
const altTxt = p => String(p.alt || "").split(/[\s,;|]+/).filter(c => c && c !== p.cod).join(" · ");   // códigos alternativos, para controlarlos
function renderCatalogo(){
  const txt = $("#cq").value, todos = txt.trim() ? buscar(txt, false) : [], lista = todos.slice(0, MAX_TABLA);
  const total = pool.length - FIJOS.length;
  $("#cCuenta").textContent = !txt.trim() ? `${total} productos en el catálogo · escribí para buscar` :
    todos.length > lista.length ? `Mostrando ${lista.length} de ${todos.length} · escribí otra palabra para achicar` : `${todos.length} resultado${todos.length===1?"":"s"}`;
  $("#tCat").innerHTML = lista.length ? `<tr><th>Código</th><th>Producto</th><th>Categoría</th><th class="r">Precio</th><th></th></tr>` +
    lista.map((p,i) => `<tr><td class="cod">${esc(p.cod)}${altTxt(p) ? `<br><small class="alt" title="Códigos alternativos (columna Códigos alt. del Catálogo)">${esc(altTxt(p))}</small>` : ""}</td><td>${esc(p.nombre)}</td><td class="cod">${esc(p.cat)}</td><td class="r pr">${p._open ? "abierto" : money(p.precio)}${p.combo ? `<br><span class="cod">${comboTxt(p.combo)}</span>` : ""}</td>
      <td class="r acc">${p._open ? "" : `<button class="btn sm${esFav(p) ? "" : " soft"}" data-fav="${i}" title="${esFav(p) ? "Sacar de mis favoritos" : "Agregar a mis favoritos (hasta 3)"}">${esFav(p) ? "⭐" : "☆"}</button> `}${p._open ? "" : `<button class="btn sm soft" data-e="${i}" title="Sumar etiqueta">＋ 🏷️</button>`}${p.combo ? ` <button class="btn sm soft" data-ec="${i}" title="Sumar etiqueta del combo">＋ 🏷️ combo</button>` : ""} <button class="btn sm" data-f="${i}" title="Avisar que falta">⚠️ Falta</button>${p._open ? "" : ` <button class="btn sm${enRevision(p.cod) ? " soft" : ""}" data-pb="${i}" title="${enRevision(p.cod) ? "Ya avisado: precio en revisión" : "Avisar que el precio está mal"}">🔔${enRevision(p.cod) ? " En revisión" : ""}</button>`}</td></tr>`).join("") : "";
  $("#tCat")._lista = lista;
}
$("#cq").addEventListener("input", renderCatalogo);
$("#cq").addEventListener("keydown", e => { if(e.key==="Escape"){ $("#cq").value=""; renderCatalogo(); } });
$("#tCat").addEventListener("click", e => {
  const fv = e.target.closest("[data-fav]"); if(fv){ toggleFav($("#tCat")._lista[+fv.dataset.fav]); return; }
  const f = e.target.closest("[data-f]"); if(f){ abrirFaltante($("#tCat")._lista[+f.dataset.f]); return; }
  const pb = e.target.closest("[data-pb]"); if(pb){ const p = $("#tCat")._lista[+pb.dataset.pb]; avisarPrecio({cod:p.cod, nombre:p.nombre, precio:p.precio}); return; }
  const c = e.target.closest("[data-ec]");
  if(c){ const p = $("#tCat")._lista[+c.dataset.ec]; escalones(p.combo).forEach(t => sumarEtiqueta({tipo:"combo", nombre:p.nombre, precio:p.precio, promoQty:t.q, promoPrecio:t.p})); return; }
  const b = e.target.closest("[data-e]"); if(!b) return;
  const p = $("#tCat")._lista[+b.dataset.e];
  sumarEtiqueta({tipo:"precio", nombre:p.nombre, precio:p.precio, cod:p.cod});
});
function etiquetaLibre(){
  const nom = $("#elNom").value.trim(), pre = Math.round(toNum($("#elPre").value));
  if(!nom || !(pre > 0)){ toast("Poné descripción y precio"); (nom ? $("#elPre") : $("#elNom")).focus(); return; }
  sumarEtiqueta({tipo:"precio", nombre:nom, precio:pre}); $("#elNom").value = ""; $("#elPre").value = ""; $("#elNom").focus();
}
$("#elAdd").onclick = etiquetaLibre;
["#elNom","#elPre"].forEach(id => $(id).addEventListener("keydown", e => { if(e.key === "Enter"){ e.preventDefault(); etiquetaLibre(); } }));
function renderEtqBar(){
  const n = etiquetas.reduce((a,x) => a+x.cant, 0);
  $("#etqBar").hidden = !n || ($("#tab-catalogo").hidden && $("#tab-kiosco").hidden); $("#etqN").textContent = `${n} etiqueta${n===1?"":"s"} para imprimir`;
}
/* v3.84 · 🏷️ el diseño y el dibujo de las etiquetas están en comun/etiquetas.js (ETQ, el mismo que usa el panel).
   Acá quedó solo la cola (sumar, ver, imprimir). FAM lo usa también la imagen del presupuesto. */
const FAM = "Montserrat, Arial, sans-serif";
async function fuentesEtq(){ try{ await Promise.all(["900 60px Montserrat","600 40px Montserrat"].map(s => document.fonts.load(s))); }catch(e){} }   // la usa la imagen del presupuesto
async function imagenesEtiquetas(){
  if(!window.ETQ){ toast("⚠️ No cargó el diseño de las etiquetas (comun/etiquetas.js). Recargá la página (Ctrl + F5)", 6000); return ""; }   // v3.84
  const html = await ETQ.html(etiquetas, $("#etqTam").value);
  if(!ETQ.fuenteOk()) toast("⚠️ No cargó la letra de las etiquetas (¿sin internet?): salen en Arial y cambian las proporciones", 6000);
  return html;
}
function sumarEtiqueta(d){
  const ex = etiquetas.find(x => x.tipo===d.tipo && x.cod===d.cod && x.nombre===d.nombre && x.precio===d.precio && x.promoPrecio===d.promoPrecio);
  if(ex) ex.cant++; else etiquetas.push({...d, cant:1});
  renderEtqBar(); toast(`🏷️ ${d.nombre || "Etiqueta"}`, 1400);
}
$("#etqVer").onclick = async () => {
  $("#tkBody").innerHTML = `<h2>🏷️ Etiquetas</h2><p class="note">Así salen impresas, a tamaño real en una hoja A4. Se cortan por la línea punteada.</p><div class="etq-prev">${await imagenesEtiquetas()}</div>`;
  tkId = null; $("#tkOverlay").hidden = false; $("#tkWa").hidden = true; $("#tkPrint").onclick = imprimirEtiquetas;
};
$("#etqVaciar").onclick = () => { etiquetas = []; renderEtqBar(); };
$("#etqImp").onclick = imprimirEtiquetas;
async function imprimirEtiquetas(){
  const html = await imagenesEtiquetas(), f = document.createElement("iframe"); if(!html) return;   // v3.84
  f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  f.srcdoc = `<!doctype html><html lang="es-AR"><head><meta charset="utf-8"><title>Etiquetas</title><style>@page{size:A4;margin:8mm}body{margin:0;display:flex;flex-wrap:wrap;gap:2mm;align-content:flex-start}img{display:block;outline:1px dashed #999}</style></head><body>${html}</body></html>`;
  f.onload = () => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 1000); };
  document.body.appendChild(f);
}

