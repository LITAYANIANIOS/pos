/* CAJA · DA BOX · factura.js (v4.03 · 30/12) · 13 · 🧾 factura electrónica de ARCA
   v4.03 (necesita factura.gs v1.6): ✋ si ARCA no da la constancia de un CUIT (ej. domicilio fiscal electrónico pendiente), se elige
         la condición a mano (RI o Monotributo → A · Exento o CF → B) + nombre; queda registrado quién la eligió y esta PC la recuerda ·
         📒 la venta con cliente (cta cte o especial) manda ese nombre: el CUIT queda pegado a ese cliente y la próxima vez se precarga ·
         🏪 el domicilio y la sucursal de la factura salen del PUNTO DE VENTA (FACT_PV_SUC): si una sucursal factura con el PV de otra,
         la factura dice el domicilio de ese PV (el que tiene ARCA).
   v4.00 (necesita factura.gs v1.5): la ventanita factura también VARIAS compras a cuenta juntas (fcAbrirVarias, la abre cuentas.js) ·
         la factura se imprime con los productos que manda el script (ventas de otro día u otra PC) · Corregir también en ventas que no están en esta PC.
   v3.98 (necesita factura.gs v1.4): en Ventas de hoy cada venta facturada tiene borde violeta fino + etiqueta "A/B número"
         (violeta = fiscal; el azul ya es de presupuestos) · pendiente: borde punteado ámbar · anulada con NC: etiqueta "NC B …".
         Las facturadas desde la otra PC también: la caja le pregunta al script (cada 30 s, solo con Ventas de hoy abierta).
         Tocar la etiqueta abre la factura para reimprimir · ↩️ "Corregir factura": NC por el total SIN anular la venta
         (CUIT o letra equivocada); después se factura de nuevo con F2.
   v3.97 (necesita factura.gs v1.3): 🔎 en la ventanita se puede escribir el NOMBRE del cliente (hoja Clientes, solo los que tienen CUIT o DNI;
         la lista no se baja a la caja: se consulta al script) · si la venta tiene cliente (cuenta corriente o especial), abre con su CUIT ·
         la factura guarda para quién es ("Cliente") además de a nombre de quién sale (ARCA) · anular una venta facturada hace antes la
         NOTA DE CRÉDITO en ARCA (si no sale, no se anula) · qué sucursales facturan lo dice el script (Propiedades PV_…).
   Se carga desde caja-rapida.html / caja-beta.html después de conexion.js. Necesita script v3.70 + factura.gs v1.1.
   · Solo en FACT_SUCS (piloto: Falcon y el Depósito, que factura con el punto de venta de Falcon). En las demás no aparece nada.
   · F2 o 🧾 Factura en la última venta (o en el Ticket de cualquier venta) → ventanita: Enter = B a consumidor final.
   · Con CUIT, la razón social, el domicilio y la condición frente al IVA (→ letra) los trae ARCA: el cajero no elige ni escribe nada
     (una condición equivocada hace que ARCA rechace la factura · RG 5616). Con DNI: B a consumidor final.
   · Los importes salen de la planilla (hoja Ventas), no de esta PC. La misma venta nunca se factura dos veces: si ya tiene, vuelve la misma.
   · Sin conexión o con ARCA caído → ⏳ en cola: se reintenta solo cada minuto.
   · Impresión A4 con QR de ARCA y CAE. "Guardar como PDF" en la impresión = PDF para WhatsApp (el archivo sale con el nombre de la factura).
   · Anular una venta facturada → nota de crédito automática (v3.97). */
"use strict";
const FACT_SUCS = ["FALCON", "DEPOSITO"];
const FACT_IVA0 = ["LIBROS", "LIBRO"];
const FACT_DOM = {FALCON: "Av. Falcón 296", MORENO: "Av. Moreno 125", NACION: "Nación 155", SOMISA: "Av. Central 2079"};   // como figuran en ARCA (el ticket usa los cortos)                                  // igual que factura.gs (IVA 0 %)
const FACT_COND_TXT = {1: "Responsable inscripto", 4: "IVA exento", 5: "Consumidor final", 6: "Responsable monotributo"};
let factSucs = leer("factSucs", FACT_SUCS);                           // v3.97: lo actualiza el script (sucursales con PV_… en Propiedades)
const factOn = () => factSucs.includes(String(cfg.suc || "").toUpperCase());
let ncs = leer("notasCredito", {});                                     // v3.97: ventaId → nota de crédito (venta anulada)
let ncCorr = leer("notasCorreccion", {});                               // v3.98: ventaId → última NC de corrección (la venta sigue)
let factRem = {}, factRemTs = 0;                                        // v3.98: lo que dice el script de hoy (ventaId → {fact, nc, letra})
let fcCliente = "", fcLista = [], fcSel = 0, fcBuscaT = null, fcMulti = null;
let fcVentaCli = "", fcMan = null;                                       // v4.03: cliente de la venta · condición a mano {doc, cond}
const FACT_PV_SUC = {5: "FALCON", 4: "MORENO"};                          // v4.03: PV → sucursal de su domicilio en ARCA (sumar acá los PV nuevos si se prestan)
const FACT_MAN = {1: ["A", "Responsable inscripto"], 6: ["A", "Monotributo"], 4: ["B", "Exento"], 5: ["B", "Consumidor final"]};
let fcManMem = leer("fcManual", {});                                    // v4.03: CUIT → {cond, nombre} elegidos a mano (solo en esta PC)   // v3.99: fcMulti = compras a cuenta elegibles
let facts = leer("facturas", {});                                       // ventaId → factura (respuesta del script)
let factCola = leer("factCola", []);                                    // [{id, receptor, ts, error}]
let fcId = null, fcRec = null, fcConsultaT = null, fcOcupado = false;

/* ---------- ventanita ---------- */
document.head.insertAdjacentHTML("beforeend", `<style>
#fcOverlay .modal{max-width:460px} #fcOverlay label{display:block;font-size:13px;color:var(--muted);margin:12px 0 4px}
#fcDoc{width:100%;font-size:18px;letter-spacing:.04em}
.fc-cli{margin-top:10px;padding:10px 12px;border-radius:10px;background:var(--surface-2, rgba(0,0,0,.04));font-size:14px;line-height:1.5}
.fc-cli b{font-weight:600} .fc-letra{display:inline-block;min-width:26px;text-align:center;border:1.5px solid currentColor;border-radius:6px;font-weight:700;margin-right:6px}
.fc-err{color:var(--bad);font-size:13px;margin-top:8px}
.fc-man .fc-conds{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:8px 0} .fc-man .fc-conds button{text-align:left;padding:8px 10px}
.fc-man .fc-conds button[aria-pressed=true]{outline:2px solid var(--fact-line,#9065b0);background:var(--fact-soft,#f4effa)} .fc-man input{width:100%} .ultima .fc-st{font-weight:500}
:root{--fact:#6940a5;--fact-soft:#f4effa;--fact-line:#9065b0}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--fact:#c3a5e8;--fact-soft:#2a2233;--fact-line:#9d68d3}}
:root[data-theme="dark"]{--fact:#c3a5e8;--fact-soft:#2a2233;--fact-line:#9d68d3}
.vcard.fact{border:1.5px solid var(--fact-line)} .vcard.fact-pend{border:1.5px dashed var(--warn)}
.fx{display:inline-flex;align-items:center;gap:6px;border:0;border-radius:6px;padding:5px 9px;font-size:12px;font-weight:600;cursor:pointer;background:var(--fact-soft);color:var(--fact);font-variant-numeric:tabular-nums}
.fx i{font-style:normal;background:var(--fact-line);color:#fff;border-radius:4px;padding:0 5px;font-size:11px}
.fx.pd{background:var(--warn-soft);color:var(--warn);cursor:default} .fx.pd i{background:var(--warn)}
.vt .fx{margin-left:10px;margin-right:auto;vertical-align:middle} .vcard.anul .vt .fx{text-decoration:none}
#fcLista{list-style:none;margin:6px 0 0;padding:0;border:1px solid var(--line, #e3e3e0);border-radius:10px;overflow:hidden}
#fcLista li{display:flex;justify-content:space-between;gap:10px;padding:8px 12px;cursor:pointer;font-size:14px}
#fcLista li[aria-selected=true]{background:var(--surface-2, rgba(0,0,0,.06))} #fcLista li span{color:var(--muted);font-variant-numeric:tabular-nums}
</style>`);
document.body.insertAdjacentHTML("beforeend", `<div class="overlay" id="fcOverlay" hidden><div class="modal" role="dialog" aria-modal="true" aria-label="Factura">
  <h2 id="fcTit">🧾 Factura</h2><div class="note" id="fcSub"></div><div id="fcVentas" hidden></div>
  <label for="fcDoc">DNI, CUIT o nombre del cliente <span class="note">(vacío = consumidor final)</span></label>
  <input id="fcDoc" autocomplete="off" maxlength="60" placeholder="Vacío, DNI, CUIT o nombre">
  <ul id="fcLista" role="listbox" hidden></ul>
  <div class="fc-cli" id="fcCli"></div><div class="fc-err" id="fcErr" hidden></div>
  <div class="bar2"><button class="btn" id="fcCancel" type="button">Cancelar <kbd>Esc</kbd></button><button class="btn primary" id="fcOk" type="button">Facturar <kbd>Enter</kbd></button></div>
</div></div>`);

function factAbrir(id){
  if(!factOn()) return;
  const s = ventaDe(id); if(!s) return;
  if(facts[id]){ factMostrar(id); return; }
  if(s.anulada){ toast("La venta está anulada: no se factura"); return; }
  if(s.items.some(esSenaI)){ toast("La seña no se factura: se factura el total de la lista cuando se retira"); return; }
  if(factCola.some(x => x.id === id)){ toast("⏳ Esa factura ya está en cola: se reintenta sola"); return; }
  fcId = id; fcRec = {docTipo: 99, cond: 5, letra: "B"};
  $("#fcSub").textContent = `Venta ${nro(s)} · ${money(s.total)} · ${SUC_LBL(s.sucursal)}`;
  $("#fcDoc").value = ""; $("#fcErr").hidden = true; fcCliente = ""; fcListaVer([]); fcPintar(); $("#fcOverlay").hidden = false; $("#fcDoc").focus();
  const cli = s.cliente || (s.descTipo === "cliente" ? s.descMotivo : "");   // v3.97: la venta ya tiene cliente → se busca su CUIT
  fcVentaCli = cli || "";                                                // v4.03: se manda al facturar: el CUIT queda pegado a este cliente
  if(cli) fcPrecargar(id, cli);
}
async function fcPrecargar(id, cli){
  const r = await factPost({buscar: cli, exacto: true});
  if(fcId !== id || $("#fcDoc").value || !r.ok || !(r.clientes || []).length) return;   // ya escribió algo o no tiene CUIT cargado
  fcElegir(r.clientes[0]);
}
function fcCerrar(){ $("#fcOverlay").hidden = true; fcId = null; fcMulti = null; fcVentaCli = ""; fcMan = null; $("#fcVentas").hidden = true; clearTimeout(fcConsultaT); clearTimeout(fcBuscaT); if(!$("#tab-venta").hidden) focusQ(); }
function fcPintar(msg){
  const r = fcRec || {};
  let h;
  if(msg) h = msg;
  else if(r.docTipo === 80) h = `<span class="fc-letra">${r.letra}</span><b>${esc(r.nombre)}</b><br>${esc(FACT_COND_TXT[r.cond] || "")} · CUIT ${esc(r.docNro)}<br><span class="note">${esc(r.dom || "")}</span>`
    + (fcCliente && norm(fcCliente) !== norm(r.nombre || "") ? `<br><span class="note">Cliente: <b>${esc(fcCliente)}</b></span>` : "");
  else if(r.docTipo === 96) h = `<span class="fc-letra">B</span>${fcCliente ? `<b>${esc(fcCliente)}</b> · ` : "Consumidor final · "}DNI ${esc(r.docNro)}`;
  else h = `<span class="fc-letra">B</span>Consumidor final`;
  $("#fcCli").innerHTML = h;
}
function fcErr(t){ $("#fcErr").textContent = t; $("#fcErr").hidden = !t; }
const cuitOk = c => { const m = [5,4,3,2,7,6,5,4,3,2]; let s = 0; for(let i = 0; i < 10; i++) s += +c[i] * m[i]; let d = 11 - s % 11; d = d === 11 ? 0 : d === 10 ? 9 : d; return d === +c[10]; };
$("#fcDoc").addEventListener("input", () => {
  const raw = $("#fcDoc").value; fcCliente = ""; clearTimeout(fcBuscaT);
  if(/[a-zñ]/i.test(norm(raw))){                                         // v3.97: escribió un nombre → lista de la hoja Clientes
    fcErr(""); clearTimeout(fcConsultaT); fcRec = null;
    const q = raw.trim(); if(q.length < 2){ fcListaVer([]); fcPintar(`<span class="note">Seguí escribiendo el nombre…</span>`); return; }
    fcPintar(`<span class="note">🔎 Buscando en los clientes…</span>`);
    fcBuscaT = setTimeout(() => fcBuscar(q), 300); return;
  }
  fcListaVer([]); fcDocCambio();
});
async function fcBuscar(q){
  const r = await factPost({buscar: q});
  if($("#fcDoc").value.trim() !== q) return;                              // ya escribió otra cosa
  if(!r.ok){ fcPintar(`<span class="note">${esc(r.error || "No se pudo buscar")} · escribí el CUIT</span>`); return; }
  fcListaVer(r.clientes || []);
  fcPintar(fcLista.length ? `<span class="note">↑ ↓ para elegir · Enter</span>` : `<span class="note">No está en la lista de clientes: escribí el DNI o el CUIT</span>`);
}
function fcListaVer(l){
  fcLista = l; fcSel = 0; const u = $("#fcLista");
  u.innerHTML = l.map((c, i) => `<li role="option" data-i="${i}" aria-selected="${i === fcSel}"><b>${esc(c.nombre)}</b><span>${esc(c.doc.length === 11 ? fmtCuit(c.doc) : "DNI " + c.doc)}</span></li>`).join("");
  u.hidden = !l.length;
}
function fcElegir(c){
  $("#fcDoc").value = c.doc; fcListaVer([]); fcDocCambio(); fcCliente = c.nombre; fcPintar();   // el nombre para quién es; los datos fiscales, de ARCA
}
$("#fcLista").addEventListener("mousedown", e => { const li = e.target.closest("li"); if(li){ e.preventDefault(); fcElegir(fcLista[+li.dataset.i]); $("#fcDoc").focus(); } });
function fcDocCambio(){
  const d = $("#fcDoc").value.replace(/\D/g, ""); fcErr(""); clearTimeout(fcConsultaT); fcCliente = "";
  if(!d){ fcRec = {docTipo: 99, cond: 5, letra: "B"}; fcPintar(); return; }
  if(d.length === 7 || d.length === 8){ fcRec = {docTipo: 96, docNro: d, cond: 5, letra: "B"}; fcPintar(); return; }
  fcRec = null;
  if(d.length !== 11){ fcPintar(`<span class="note">DNI: 7 u 8 números · CUIT: 11 números</span>`); return; }
  if(!cuitOk(d)){ fcPintar(`<span class="note">Ese CUIT no es válido: revisá los números</span>`); return; }
  fcPintar(`<span class="note">🔎 Buscando en ARCA…</span>`);
  fcConsultaT = setTimeout(() => fcConsultar(d), 250);
}
async function fcConsultar(d){
  const r = await factPost({consultar: true, receptor: {doc: d}});
  if($("#fcDoc").value.replace(/\D/g, "") !== d) return;                // ya escribió otra cosa
  if(r.ok && r.receptor){ fcRec = r.receptor; fcPintar(); }
  else if(r.sinConstancia){ fcRec = null; fcManual(d, r.error); }        // v4.03
  else { fcRec = null; fcPintar(`<span class="note">${esc(r.error || "No se pudo consultar")}${r.pendiente ? " · con CUIT no se puede facturar sin ARCA: probá en un rato" : ""}</span>`); }
}
async function fcEmitir(){
  if(fcMulti) return fcEmitirVarias();                                   // v3.99
  if(fcOcupado || !fcId) return;
  if(!fcRec && fcMan){ fcErr("Elegí la condición frente al IVA del cliente."); return; }   // v4.03
  if(!fcRec){ fcErr(fcLista.length ? "Elegí un cliente de la lista (↑ ↓ y Enter)." : "Esperá a que ARCA traiga los datos del CUIT (o borrá lo escrito para consumidor final)."); return; }
  if(fcRec.manual && !fcManOk()) return;
  const id = fcId, rec = fcRecEnvio(fcCliente || fcVentaCli);
  const cli = fcRec.docTipo === 99 ? "" : (fcCliente || fcVentaCli);   // v4.03: también el cliente de la venta
  fcOcupado = true; $("#fcOk").textContent = "Facturando…"; fcErr("");
  let r = await factEnviar(id, rec, cli);
  fcOcupado = false; $("#fcOk").innerHTML = "Facturar <kbd>Enter</kbd>";
  if(r.ok){ fcCerrar(); factListo(id, r); return; }
  if(r.pendiente){ factEncolar(id, rec, r.error, cli); fcCerrar(); toast("⏳ " + (r.error || "Sin respuesta") + " · la factura queda en cola y se reintenta sola", 5000); renderUltima(); return; }
  fcErr(r.error || "No se pudo facturar");
}
$("#fcOk").onclick = fcEmitir;
$("#fcCancel").onclick = fcCerrar;
$("#fcOverlay").addEventListener("keydown", e => {
  if(fcLista.length && (e.key === "ArrowDown" || e.key === "ArrowUp")){     // v3.97: moverse por la lista de clientes
    e.preventDefault(); fcSel = (fcSel + (e.key === "ArrowDown" ? 1 : fcLista.length - 1)) % fcLista.length;
    $("#fcLista").querySelectorAll("li").forEach((li, i) => li.setAttribute("aria-selected", i === fcSel)); return;
  }
  if(e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); if(fcLista.length){ fcListaVer([]); fcPintar(); } else fcCerrar(); }
  else if(e.key === "Enter"){ e.preventDefault(); e.stopPropagation(); if(fcLista.length) fcElegir(fcLista[fcSel]); else fcEmitir(); }
});
$("#fcOverlay").addEventListener("click", e => { if(e.target.id === "fcOverlay") fcCerrar(); });

/* ---------- envío ---------- */
async function factPost(extra){
  if(DEMO) return factDemo(extra);
  const body = JSON.stringify({tipo: "facturar", clave: cfg.clave, sucursal: cfg.suc, pc: cfg.pc || "", cajero: cfg.turno ? cfg.turno.cajero : "", ...extra});
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 60000);
  try{
    const r = await fetch(cfg.url, {method: "POST", headers: {"Content-Type": "text/plain;charset=utf-8"}, body, signal: ctl.signal});
    const txt = (await r.text()).trim();
    if(txt === "clave incorrecta") return {ok: false, error: "Clave incorrecta (Ajustes)"};
    try{ return JSON.parse(txt); }catch(e){ return {ok: false, pendiente: true, error: /^ok$/i.test(txt) ? "El script publicado no factura todavía (falta la v3.70)" : "El script no respondió bien"}; }
  }catch(e){ return {ok: false, pendiente: true, error: "Sin conexión"}; }
  finally{ clearTimeout(t); }
}
async function factEnviar(id, rec, cliente){                            // la venta recién cobrada puede no haber llegado: se espera un poco
  for(let i = 0; i < 4; i++){
    if(i){ if(typeof flush === "function") flush(); await new Promise(ok => setTimeout(ok, 3000)); }
    const r = await factPost({ventaId: id, receptor: rec, cliente: cliente || ""});
    if(r.ok || !r.pendiente || !/no lleg/i.test(r.error || "")) return r;
  }
  return {ok: false, pendiente: true, error: "La venta todavía no llegó a la planilla"};
}
function factListo(id, r){
  const s = ventaDe(id);
  facts[id] = {...r, emitida: Date.now(), cajero: cfg.turno ? cfg.turno.cajero : "", hora: hm(new Date())};
  guardar("facturas", facts); factCola = factCola.filter(x => x.id !== id); guardar("factCola", factCola);
  renderUltima(); try{ if(typeof renderVentas === "function") renderVentas(); }catch(e){}
  if(r.repetida) toast(`Esa venta ya tenía factura: ${r.tipo} ${r.numero}`, 4000);
  factMostrar(id, s);
}
function factEncolar(id, receptor, error, cliente){ if(!factCola.some(x => x.id === id)){ factCola.push({id, receptor, cliente: cliente || "", ts: Date.now(), error: error || ""}); guardar("factCola", factCola); } }
let factReintentando = false;
async function factReintentar(){
  if(factReintentando || !factCola.length || DEMO) return;
  factReintentando = true;
  try{
    for(const x of [...factCola]){
      const r = await factPost({ventaId: x.id, receptor: x.receptor, cliente: x.cliente || ""});
      if(r.ok){ factListo(x.id, r); toast(`🧾 Salió la factura de la venta ${nro(ventaDe(x.id) || {n: "?"})}: ${r.tipo} ${r.numero}`, 5000); }
      else if(!r.pendiente){ x.error = r.error || "Rechazada"; x.rechazada = true; guardar("factCola", factCola); renderUltima(); }
      else { x.error = r.error || ""; guardar("factCola", factCola); }
    }
  } finally { factReintentando = false; }
}
setInterval(factReintentar, 60000);
setTimeout(factReintentar, 8000);
async function factSucursales(){                                        // v3.97: qué sucursales facturan (sin factura.gs v1.3 queda la lista fija)
  if(DEMO || !cfg.url) return;
  const r = await factPost({sucursales: true});
  if(!r.ok || !Array.isArray(r.sucursales)) return;
  const l = r.sucursales.map(x => String(x).toUpperCase());
  if(l.join() !== factSucs.join()){ factSucs = l; guardar("factSucs", l); renderUltima(); }
}
setTimeout(factSucursales, 5000);

/* ---------- última venta y ticket ---------- */
const _renderUltimaSinFactura = renderUltima;
renderUltima = function(){
  _renderUltimaSinFactura();
  const box = $("#ultima"); if(box.hidden || !factOn()) return;
  const s = sales.find(x => x.id === ultimaId); if(!s || s.items.some(esSenaI)) return;
  const f = facts[s.id], c = factCola.find(x => x.id === s.id), nc = ncs[s.id];
  const h = nc ? `<button class="btn sm soft" data-fv="${esc(s.id)}" type="button">🧾 ${esc(nc.tipo)} ${esc(nc.numero)}</button>`
    : f ? `<button class="btn sm soft" data-fv="${esc(s.id)}" type="button">🧾 ${esc(f.tipo)} ${esc(f.numero)}</button>`
    : c ? `<span class="fc-st">${c.rechazada ? "❌ Factura rechazada: " + esc(c.error) : "⏳ Factura en cola"}</span>${c.rechazada ? `<button class="btn sm soft" data-fx="${esc(s.id)}" type="button">Quitar</button>` : ""}`
    : `<button class="btn sm soft" data-fc="${esc(s.id)}" type="button">🧾 Factura <kbd>F2</kbd></button>`;
  const tk = box.querySelector("[data-tk]"); if(tk) tk.insertAdjacentHTML("beforebegin", h); else box.insertAdjacentHTML("beforeend", h);
};
$("#ultima").addEventListener("click", e => {
  const a = e.target.closest("[data-fc]"); if(a){ factAbrir(a.dataset.fc); return; }
  const v = e.target.closest("[data-fv]"); if(v){ factMostrar(v.dataset.fv); return; }
  const x = e.target.closest("[data-fx]"); if(x){ factCola = factCola.filter(y => y.id !== x.dataset.fx); guardar("factCola", factCola); renderUltima(); }
});
{ const b = document.createElement("button"); b.className = "btn"; b.id = "tkFact"; b.type = "button"; b.textContent = "🧾 Factura";
  $("#tkPrint").before(b);
  b.onclick = () => { const id = tkId; cerrarTicket(); ncs[id] ? factMostrar(id) : factAbrir(id); };
  const _abrir = abrirTicket;
  abrirTicket = function(id){ _abrir(id); const s = ventaDe(id); b.hidden = !factOn() || !s || (s.anulada && !ncs[id]) || s.items.some(esSenaI);
    b.textContent = ncs[id] ? `🧾 ${ncs[id].tipo} ${ncs[id].numero}` : s && facts[id] ? `🧾 ${facts[id].tipo} ${facts[id].numero}` : "🧾 Factura"; };
}
document.addEventListener("keydown", e => {                             // F2 = factura de la última venta (solo en Venta, sin nada abierto)
  if(e.key !== "F2" || !factOn() || $("#tab-venta").hidden || !$("#cobro").hidden || document.querySelector(".overlay:not([hidden])")) return;
  e.preventDefault(); ultimaId ? factAbrir(ultimaId) : toast("Todavía no hay ventas");
});
/* v3.97 · anular una venta facturada: primero la NOTA DE CRÉDITO en ARCA, después se anula. Si la NC no sale, la venta NO se anula.
   Se pregunta siempre al script (la factura pudo salir desde la otra PC o desde la beta). Sin conexión: solo se frena si esta PC sabe que tiene factura. */
const _anularBase = anularVenta;
const _anularSinNC = id => { if(factCola.some(x => x.id === id)){ factCola = factCola.filter(x => x.id !== id); guardar("factCola", factCola); } _anularBase(id); };   // una venta anulada no se factura después
let ncOcupado = false;
anularVenta = async function(id){
  if(!factOn()) return _anularSinNC(id);
  const s = ventaDe(id); if(!s || s.anulada || ncOcupado) return;
  const f = facts[id];
  if(ncs[id]) return _anularSinNC(id);                                   // ya tiene su NC
  ncOcupado = true; toast(f ? `🧾 Haciendo la nota de crédito de ${f.tipo} ${f.numero}…` : "🧾 Revisando si la venta tiene factura…", 8000);
  let r;
  try{ r = await factPost({notaCredito: true, ventaId: id, receptor: {doc: "1"}}); }   // receptor "1": un factura.gs viejo lo rechaza (no factura por error)
  finally{ ncOcupado = false; }
  if(r.ok && r.sinFactura){ if(!f) return _anularSinNC(id); r = {ok: false, error: "La planilla no encuentra la factura de esta venta"}; }
  if(r.ok && /^NC/.test(r.tipo || "")){
    ncs[id] = {...r, emitida: Date.now(), cajero: cfg.turno ? cfg.turno.cajero : "", hora: hm(new Date())}; guardar("notasCredito", ncs);
    _anularSinNC(id); renderUltima();
    toast(`🧾 ${r.repetida ? "Ya estaba la" : "Salió la"} ${r.tipo} ${r.numero} · venta anulada`, 5000);
    factMostrar(id); return;
  }
  if(r.ok) r = {ok: false, error: "El script publicado no hace notas de crédito (falta factura.gs v1.3)"};
  if(r.pendiente && !f && !r.tieneFactura){ _anularSinNC(id); toast("⚠️ Sin conexión: se anuló igual. Si esa venta tenía factura, avisale al encargado.", 7000); return; }
  toast(`❌ No se anuló: ${r.error || "no salió la nota de crédito"}. Probá de nuevo en un rato.`, 8000);
};

/* ---------- vista e impresión ---------- */
function factMostrar(id){
  const nc = ncs[id];
  if(nc){                                                                // v3.97: la NC (y la factura, si está en esta PC)
    tkId = id; $("#tkWa").hidden = true; $("#tkFact") && ($("#tkFact").hidden = true);
    $("#tkBody").innerHTML = `<h2>🧾 ${esc(nc.tipo)} ${esc(nc.numero)}</h2>
      <div class="note">Anula ${esc(nc.asociada || "la factura")} · ${esc(nc.receptor || "Consumidor final")}</div>
      <div style="font-size:26px;font-weight:700;margin:10px 0">−${moneyC(nc.total)}</div>
      <div class="note">CAE ${esc(nc.cae)} · vence ${esc(nc.vto)}${nc.ambiente !== "prod" ? " · ⚠️ PRUEBA (homologación): no vale" : ""}</div>
      ${facts[id] ? `<p><button class="btn sm soft" type="button" id="tkFactOrig">Imprimir la factura ${esc(facts[id].numero)}</button></p>` : ""}`;
    $("#tkFactOrig") && ($("#tkFactOrig").onclick = () => imprimirFactura(id));
    $("#tkPrint").innerHTML = "Imprimir NC / PDF <kbd>Enter</kbd>";
    $("#tkPrint").onclick = () => imprimirFactura(id, true);
    $("#tkOverlay").hidden = false; $("#tkPrint").focus(); return;
  }
  const f = facts[id]; if(!f) return;
  tkId = id; $("#tkWa").hidden = true; $("#tkFact") && ($("#tkFact").hidden = true);
  $("#tkBody").innerHTML = `<h2>🧾 ${esc(f.tipo)} ${esc(f.numero)}</h2>
    <div class="note">${esc(f.receptor || "Consumidor final")}${f.docTipo === 80 ? " · CUIT " + esc(f.docNro) : f.docTipo === 96 ? " · DNI " + esc(f.docNro) : ""}</div>
    <div style="font-size:26px;font-weight:700;margin:10px 0">${moneyC(f.total)}</div>
    <div class="note">CAE ${esc(f.cae)} · vence ${esc(f.vto)}${f.ambiente !== "prod" ? " · ⚠️ PRUEBA (homologación): no vale" : ""}</div>
    <div class="note">Para mandarla por WhatsApp: Imprimir → destino "Guardar como PDF".</div>
    ${!(ventaDe(id) || {}).anulada ? `<p style="margin-top:14px"><button class="btn sm danger" type="button" id="tkCorr">↩️ Corregir factura</button>
      <span class="note" style="display:block">Si salió con otro CUIT u otra letra: se hace la nota de crédito y la venta queda para facturar de nuevo.</span></p>` : ""}`;
  $("#tkCorr") && ($("#tkCorr").onclick = e => dobleToque(e.currentTarget, "¿Hago la nota de crédito?", () => factCorregir(id)));
  $("#tkPrint").innerHTML = "Imprimir / PDF <kbd>Enter</kbd>";
  $("#tkPrint").onclick = () => imprimirFactura(id);
  $("#tkOverlay").hidden = false; $("#tkPrint").focus();
}
const moneyC = n => "$ " + Number(n || 0).toLocaleString("es-AR", {minimumFractionDigits: 2, maximumFractionDigits: 2});
const fmtCuit = c => String(c).replace(/^(\d{2})(\d{8})(\d)$/, "$1-$2-$3");
function factQR(url){
  if(typeof qrcode !== "function") return "";
  try{ const q = qrcode(0, "M"); q.addData(url); q.make(); return q.createSvgTag({cellSize: 3, margin: 0}).replace(/width="\d+px" height="\d+px"/, 'width="100%" height="100%"'); }catch(e){ return ""; }
}
function imprimirFactura(id, esNC){
  const f = esNC === true ? ncs[id] : esNC && typeof esNC === "object" ? esNC : facts[id], s = ventaDe(id); if(!f) return;
  esNC = /^NC/.test(f.tipo || "");
  const nombre = `${esNC ? "Nota de credito" : "Factura"} ${f.letra} ${f.numero} - LITA Y AÑAÑOS`, antes = document.title;
  document.title = nombre;                                              // v3.93b: Chrome nombra el PDF con el título de la página, no con el del iframe
  const fr = document.createElement("iframe");
  fr.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  fr.srcdoc = `<!doctype html><html lang="es-AR"><head><meta charset="utf-8"><title>${esc(nombre)}</title><style>body{margin:0}${FACT_CSS}</style></head><body>${facturaHTML(f, s)}</body></html>`;
  const volver = () => { document.title = antes; setTimeout(() => fr.remove(), 500); };
  fr.onload = () => { const w = fr.contentWindow; w.onafterprint = volver; setTimeout(() => { w.focus(); w.print(); }, 300); setTimeout(() => { if(document.title === nombre) document.title = antes; }, 120000); };
  document.body.appendChild(fr);
}
function facturaHTML(f, s){
  const A = f.letra === "A", suc = String(f.sucursal || (s && s.sucursal) || "FALCON").toUpperCase(), sucF = FACT_PV_SUC[f.pv] || (suc === "DEPOSITO" ? "FALCON" : suc);   // v4.03: domicilio del PV
  const info = TK_INFO.sucursales[sucF] || {}, logo = new URL(LOGO_URL, location.href).href;   // comun/logo.png (el mismo de los presupuestos)
  const items = f.items && f.items.length ? f.items : s ? prodsV(s) : [];   // v3.99: los productos que manda el script (otro día, otra PC, varias ventas)
  const ivaDe = i => FACT_IVA0.includes(String(i.cat || "").toUpperCase()) ? 0 : 21;
  const suma = items.reduce((a, i) => a + subI(i), 0);
  const filas = items.map(i => { const k = A ? 1 + ivaDe(i) / 100 : 1, sub = subI(i) / k;
    return `<tr><td class="cod">${esc(i.cod || "")}</td><td>${esc(i.nombre)}</td><td class="r">${String(i.cant).replace(".", ",")}</td><td class="r">${moneyC(sub / (i.cant || 1))}</td>${A ? `<td class="r">${ivaDe(i)} %</td>` : ""}<td class="r">${moneyC(sub)}</td></tr>`; }).join("")
    || `<tr><td></td><td>Venta ${esc(f.venta)}</td><td class="r">1</td><td class="r">${moneyC(f.total)}</td>${A ? "<td></td>" : ""}<td class="r">${moneyC(f.total)}</td></tr>`;
  const desc = Math.max(0, Math.round((suma - f.total) * 100) / 100);
  const alic = (f.alic || []).map(a => `<div><span>IVA ${a.pct} %</span><span>${moneyC(a.imp / 100)}</span></div>`).join("");
  const fecha = String(f.fecha || "").replace(/(\d{4})(\d{2})(\d{2})/, "$3/$2/$1");
  const doc = f.docTipo === 80 ? `<span class="k">CUIT</span> ${fmtCuit(f.docNro)}` : f.docTipo === 96 ? `<span class="k">DNI</span> ${esc(f.docNro)}` : "";
  return `<div class="fx">
  ${f.ambiente !== "prod" ? `<div class="prueba">PRUEBA · HOMOLOGACIÓN · SIN VALIDEZ FISCAL</div>` : ""}
  <div class="orig">ORIGINAL</div>
  <div class="cab">
    <div class="emi"><img src="${esc(logo)}" alt="" onerror="this.remove()"><div><div class="marca">LITA Y AÑAÑOS</div></div></div>
    <div class="letra"><b>${f.letra}</b><small>COD. ${esc(f.codigo)}</small></div>
    <div class="cmp"><div class="tit">${/^NC/.test(f.tipo) ? "NOTA DE CRÉDITO" : "FACTURA"}</div><div class="num">N° ${esc(f.numero)}</div><div class="k">Fecha de emisión ${fecha} ${esc(f.hora || "")}</div>${f.asociada ? `<div class="k">Comprobante asociado: <span style="white-space:nowrap">${esc(f.asociada)}</span></div>` : ""}</div>
  </div>
  <div class="dos ln">
    <div><div><span class="k">Razón social</span> ${esc(TK_INFO.razon)}</div><div><span class="k">Sucursal</span> ${esc(SUC_LBL(sucF))}</div>
      <div><span class="k">Domicilio comercial</span> ${esc(FACT_DOM[sucF] || info.dir || "")}, San Nicolás de los Arroyos, Buenos Aires</div><div><span class="k">Condición frente al IVA</span> Responsable inscripto</div></div>
    <div><div><span class="k">CUIT</span> ${esc(TK_INFO.cuit)}</div><div><span class="k">Ingresos brutos</span> 20282765692</div><div><span class="k">Inicio de actividades</span> 23/07/2024</div>
      <div><span class="k">Punto de venta</span> ${String(f.pv).padStart(5, "0")}</div></div>
  </div>
  <div class="dos ln cli">
    <div><div class="lab">Cliente</div><div class="nom">${esc(f.receptor || "Consumidor final")}</div>${f.cliente && norm(f.cliente) !== norm(f.receptor || "") ? `<div><span class="k">Para</span> ${esc(f.cliente)}</div>` : ""}${f.dom ? `<div><span class="k">Domicilio</span> ${esc(f.dom)}</div>` : ""}</div>
    <div><div class="lab">${doc ? "Documento" : "&nbsp;"}</div><div>${doc || "&nbsp;"}</div><div><span class="k">Condición frente al IVA</span> ${esc(FACT_COND_TXT[f.cond] || "Consumidor final")}</div>
      <div><span class="k">Condición de venta</span> Contado${s ? " · " + esc(medioVenta(s)) : ""}</div></div>
  </div>
  <table><thead><tr><th style="width:22mm">Código</th><th>Producto</th><th class="r">Cant.</th><th class="r">${A ? "Precio s/IVA" : "Precio unit."}</th>${A ? `<th class="r">IVA</th>` : ""}<th class="r">Subtotal</th></tr></thead><tbody>${filas}</tbody></table>
  <div class="pie">
    <div class="leyes">${A ? (f.cond === 6 ? `El crédito fiscal discriminado en el presente comprobante, sólo podrá ser computado a efectos del Régimen de Sostenimiento e Inclusión Fiscal para Pequeños Contribuyentes de la Ley N° 27.618.` : "")
      : `<div class="lab">Régimen de transparencia fiscal al consumidor (Ley 27.743)</div>IVA contenido: <b>${moneyC(f.iva)}</b> · Otros impuestos nacionales indirectos: ${moneyC(0)}`}</div>
    <div class="tot">${A ? `<div><span>Importe neto gravado</span><span>${moneyC(f.neto)}</span></div>${alic}` : `<div><span>Subtotal</span><span>${moneyC(desc ? suma : f.total)}</span></div>`}
      ${desc ? `<div><span>Descuento</span><span>−${moneyC(desc)}</span></div>` : ""}<div><span>Otros impuestos</span><span>${moneyC(0)}</span></div>
      <div class="t"><span>Total</span><span>${moneyC(f.total)}</span></div></div>
  </div>
  <div class="arca"><div class="qr">${factQR(f.qr)}</div><div class="txt"><b>ARCA · Comprobante autorizado</b><br><span class="k">Esta agencia no se responsabiliza por los datos ingresados en el detalle de la operación.</span></div>
    <div class="cae"><div>CAE N° <b>${esc(f.cae)}</b></div><div class="k">Vencimiento del CAE ${esc(f.vto)}</div></div></div>
  <div class="ver">Podés verificar este comprobante en serviciosweb.arca.gob.ar/genericos/comprobantes/cae.aspx</div>
</div>`;
}
const FACT_CSS = `@page{size:A4;margin:12mm}
.fx{font-family:Inter,"Segoe UI",Roboto,Arial,sans-serif;color:#1a1a1a;font-size:10.5pt;line-height:1.45;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.fx *{box-sizing:border-box} .fx b{font-weight:600} .fx .k{color:#6b6b6b} .fx .r{text-align:right;white-space:nowrap}
.fx .lab{font-size:8pt;letter-spacing:.08em;text-transform:uppercase;color:#6b6b6b}
.fx .prueba{border:2px solid #c00;color:#c00;text-align:center;font-weight:700;padding:4px;margin-bottom:6px;letter-spacing:.1em}
.fx .orig{text-align:center;font-size:8.5pt;letter-spacing:.35em;font-weight:600;border-bottom:1.5px solid #1a1a1a;padding-bottom:4px}
.fx .cab{display:grid;grid-template-columns:1fr 24mm 1fr;align-items:center;border-bottom:1.5px solid #1a1a1a}
.fx .emi{display:flex;gap:10px;align-items:center;padding:10px 0} .fx .emi img{width:16mm;height:16mm;object-fit:contain}
.fx .marca{font-size:18pt;font-weight:700;letter-spacing:.01em}
.fx .letra{align-self:stretch;border-left:1.5px solid #1a1a1a;border-right:1.5px solid #1a1a1a;text-align:center;padding:6px 0;display:flex;flex-direction:column;justify-content:center}
.fx .letra b{font-size:30pt;font-weight:700;line-height:1} .fx .letra small{font-size:7.5pt;color:#444;margin-top:2px}
.fx .cmp{padding:10px 0 10px 14px} .fx .cmp .tit{font-size:17pt;font-weight:700;letter-spacing:.06em} .fx .cmp .num{font-size:12pt;font-weight:600;margin:2px 0}
.fx .dos{display:grid;grid-template-columns:1.2fr 1fr;gap:4px 18px;padding:8px 0} .fx .ln{border-bottom:1px solid #1a1a1a}
.fx .cli .nom{font-size:11.5pt;font-weight:600}
.fx table{width:100%;border-collapse:collapse;margin-top:10px}
.fx th{font-size:8pt;letter-spacing:.06em;text-transform:uppercase;color:#444;font-weight:600;text-align:left;padding:6px 6px;border-bottom:1.5px solid #1a1a1a;border-top:1.5px solid #1a1a1a}
.fx td{padding:6px;border-bottom:1px solid #e3e3e0;vertical-align:top} .fx td.cod{color:#6b6b6b;font-size:9pt}
.fx tr{break-inside:avoid} .fx thead{display:table-header-group}
.fx .pie{display:grid;grid-template-columns:1fr 70mm;gap:14px;margin-top:14px;align-items:end;break-inside:avoid}
.fx .leyes{font-size:9pt;border-top:1px solid #1a1a1a;padding-top:6px}
.fx .tot div{display:flex;justify-content:space-between;padding:2px 0} .fx .tot{border-top:1px solid #1a1a1a;padding-top:4px}
.fx .tot .t{border-top:1.5px solid #1a1a1a;margin-top:4px;padding-top:6px;font-size:14pt;font-weight:700}
.fx .arca{display:flex;gap:12px;align-items:center;margin-top:14px;border-top:1px solid #1a1a1a;padding-top:10px;break-inside:avoid}
.fx .arca .qr{width:26mm;height:26mm;flex:none} .fx .arca .txt{flex:1;font-size:8pt} .fx .arca .cae{text-align:right;font-size:11pt}
.fx .ver{text-align:center;font-size:8pt;color:#6b6b6b;margin-top:8px}`;

/* ---------- demo (?demo): respuestas inventadas, no llama al script ---------- */
let factDemoN = 1;
function factDemoVarias(x){                                            // v3.99: demo de varias compras a cuenta
  const movs = (typeof ccVis !== "undefined" ? ccVis : []).filter(m => x.ventaIds.includes(m.id)), tot = movs.reduce((a, m) => a + m.monto, 0);
  const r = factDemo({ventaId: x.ventaIds[0], receptor: x.receptor, cliente: x.cliente});
  const neto = Math.round(tot / 1.21 * 100) / 100;
  return {...r, venta: x.ventaIds.join(","), ventas: x.ventaIds, total: tot, neto, iva: Math.round((tot - neto) * 100) / 100, alic: [{pct: 21, imp: Math.round((tot - neto) * 100)}],
    items: movs.map(m => ({cod: "", nombre: "Compra del " + fechaAR(m.fecha), cat: "", cant: 1, sub: m.monto}))};
}
const FACT_DEMO_CLI = [{nombre: "ESCUELA 45", doc: "30627393713"}, {nombre: "MINISTERIO DE EDUCACION", doc: "30627393713"}, {nombre: "PINTURERIA", doc: "20271210028"}, {nombre: "LAURA CRESPO", doc: "22435226"}];
let factDemoNC = 0;
function factDemo(x){
  if(x.ventaIds) return factDemoVarias(x);
  if(x.sucursales) return {ok: true, sucursales: ["FALCON", "DEPOSITO"], fv: "1.3"};
  if(x.buscar != null){ const q = norm(x.buscar).split(/\s+/).filter(Boolean);
    return {ok: true, clientes: FACT_DEMO_CLI.filter(c => x.exacto ? norm(c.nombre) === norm(x.buscar) : q.every(p => norm(c.nombre).includes(p)))}; }
  if(x.notaCredito){ const f = facts[x.ventaId]; if(!f) return {ok: true, sinFactura: true}; const n = ++factDemoNC;
    return {...f, tipo: f.letra === "A" ? "NC A" : "NC B", codigo: f.letra === "A" ? "003" : "008", nro: n, numero: "00005-" + String(n).padStart(8, "0"), asociada: f.tipo + " " + f.numero, repetida: false}; }
  if(x.consultar){ const d = String((x.receptor || {}).doc || "");
    if(d === "30667076370") return {ok: false, sinConstancia: true, error: "ARCA no tiene constancia de ese CUIT: La CUIT registra pendiente la constitución del domicilio fiscal electrónico (RG 4280/18)"};   // v4.03 demo
    if(d.length === 7 || d.length === 8) return {ok: true, receptor: {docTipo: 96, docNro: +d, cond: 5, tipo: 6, letra: "B", nombre: (x.receptor || {}).nombre || ""}};
    return d === "30560632718" ? {ok: true, receptor: {docTipo: 80, docNro: 30560632718, cond: 4, tipo: 6, letra: "B", nombre: "MUTUAL METALURGICA SAN NICOLAS", dom: "OLLEROS 74 Piso:P.B, SAN NICOLAS, BUENOS AIRES"}}
      : {ok: true, receptor: {docTipo: 80, docNro: +d, cond: 1, tipo: 1, letra: "A", nombre: "EMPRESA DE PRUEBA S.A.", dom: "AV. SIEMPRE VIVA 123, SAN NICOLAS, BUENOS AIRES"}}; }
  const s = ventaDe(x.ventaId) || {total: 0}, rm = x.receptor && x.receptor.manual ? {docTipo: 80, docNro: +x.receptor.doc, cond: x.receptor.cond, letra: FACT_MAN[x.receptor.cond][0], nombre: x.receptor.nombre} : null;
  const rc = rm || (x.receptor ? factDemo({consultar: true, receptor: x.receptor}).receptor : {docTipo: 99, docNro: 0, cond: 5, letra: "B"});
  const tipo = rc.letra === "A" ? 1 : 6, neto = Math.round(s.total / 1.21 * 100) / 100, n = ++factDemoN;
  const qr = {ver: 1, fecha: "2026-12-18", cuit: 30718519361, ptoVta: 5, tipoCmp: tipo, nroCmp: n, importe: s.total, moneda: "PES", ctz: 1, tipoDocRec: rc.docTipo, nroDocRec: rc.docNro || 0, tipoCodAut: "E", codAut: 86518580057128};
  return {ok: true, venta: x.ventaId, sucursal: cfg.suc, tipo: rc.letra === "A" ? "Factura A" : "Factura B", letra: rc.letra, codigo: rc.letra === "A" ? "001" : "006", pv: 5, nro: n,
    numero: "00005-" + String(n).padStart(8, "0"), cae: "86518580057128", vto: "28/12/2026", fecha: "20261218", total: s.total, neto, iva: Math.round((s.total - neto) * 100) / 100,
    alic: [{pct: 21, imp: Math.round((s.total - neto) * 100)}], docTipo: rc.docTipo, docNro: rc.docNro || 0, cond: rc.cond, receptor: (x.receptor && x.receptor.nombre) || rc.nombre || "Consumidor final", dom: rc.dom || "", cliente: x.cliente || "",
    ambiente: "homo", qr: "https://www.afip.gob.ar/fe/qr/?p=" + btoa(JSON.stringify(qr))};
}

/* =====================================================================
   v3.98 · ↩️ CORREGIR FACTURA (NC sin anular) y 🧾 MARCAS EN VENTAS DE HOY
   ===================================================================== */
let corrOcupado = false;
async function factCorregir(id){
  if(corrOcupado) return; const f = facts[id] || (factRem[id] && factRem[id].fact); if(!f) return;
  corrOcupado = true; toast(`🧾 Haciendo la nota de crédito de ${f.tipo} ${f.numero}…`, 8000);
  let r; try{ r = await factPost({notaCredito: true, corregir: true, ventaId: id, receptor: {doc: "1"}}); } finally{ corrOcupado = false; }
  if(!(r.ok && /^NC/.test(r.tipo || ""))){ toast(`❌ No se hizo la nota de crédito: ${r.error || (r.sinFactura ? "la planilla no encuentra la factura" : "probá de nuevo")}`, 8000); return; }
  ncCorr[id] = {...r, emitida: Date.now(), hora: hm(new Date())}; guardar("notasCorreccion", ncCorr);
  (r.ventas && r.ventas.length ? r.ventas : [id]).forEach(v => {          // v3.99: una factura de varias compras libera todas
    delete facts[v]; delete factRem[v];
    if(typeof ccFact !== "undefined"){ ccFact[v] = {factura: "", fecha: ""}; }
  });
  guardar("facturas", facts); if(typeof ccFact !== "undefined") guardar("ccfact", ccFact); try{ if(!$("#tab-ctacte").hidden) renderCCDet(); }catch(e){}
  renderUltima(); try{ renderVentas(); }catch(e){}
  cerrarTicket(); factMostrarDoc(id, ncCorr[id], "La venta quedó sin factura: facturala de nuevo con F2 (o 🧾 en la última venta).");
  toast(`🧾 Salió la ${r.tipo} ${r.numero} · la venta sigue, ahora se puede facturar de nuevo`, 6000);
}
function factMostrarDoc(id, d, nota){                                    // una NC suelta (de corrección): ver e imprimir
  tkId = id; $("#tkWa").hidden = true; $("#tkFact") && ($("#tkFact").hidden = true);
  $("#tkBody").innerHTML = `<h2>🧾 ${esc(d.tipo)} ${esc(d.numero)}</h2>
    <div class="note">Anula ${esc(d.asociada || "la factura")} · ${esc(d.receptor || "Consumidor final")}</div>
    <div style="font-size:26px;font-weight:700;margin:10px 0">${/^NC/.test(d.tipo) ? "−" : ""}${moneyC(d.total)}</div>
    <div class="note">CAE ${esc(d.cae)} · vence ${esc(d.vto)}</div>${nota ? `<p class="note"><b>${esc(nota)}</b></p>` : ""}`;
  $("#tkPrint").innerHTML = "Imprimir / PDF <kbd>Enter</kbd>"; $("#tkPrint").onclick = () => imprimirFactura(id, d);
  $("#tkOverlay").hidden = false; $("#tkPrint").focus();
}

// estado fiscal de una venta: lo de esta PC + lo que dijo el script
function factEstado(id){
  const R = factRem[id] || {};
  if(ncs[id]) return {k: "nc", d: ncs[id]};
  const anulada = f => R.nc && R.nc.asociada === f.tipo + " " + f.numero;   // la corrigieron desde otra PC
  if(facts[id] && !anulada(facts[id])) return {k: "fact", d: facts[id]};
  if(factCola.some(x => x.id === id)) return {k: "pend", letra: ""};
  if(R.fact) return {k: "fact", d: R.fact, rem: true};
  if(R.nc && ventaDe(id)?.anulada) return {k: "nc", d: R.nc, rem: true};   // NC de corrección con la venta en pie: no se marca (está para facturar)
  return null;
}
function factMarcar(){
  if(!factOn()) return;
  document.querySelectorAll("#gridV .vcard").forEach(c => {
    const tk = c.querySelector("[data-tk]"); if(!tk) return;
    const id = tk.dataset.tk, e = factEstado(id), vt = c.querySelector(".vt > span"); c.classList.remove("fact", "fact-pend"); c.querySelector(".fx")?.remove();
    if(!vt) return;                                                      // la etiqueta va al lado de "Total": no agrega renglones
    if(!e) return;
    if(e.k === "pend"){ c.classList.add("fact-pend"); vt.insertAdjacentHTML("afterend", `<span class="fx pd" title="Sin conexión: se reintenta sola"><i>⏳</i>factura pendiente</span>`); return; }
    c.classList.add("fact");
    const letra = e.k === "nc" ? "NC " + e.d.letra : e.d.letra;
    vt.insertAdjacentHTML("afterend", `<button class="fx" type="button" data-fx="${esc(id)}" title="Ver e imprimir"><i>${esc(letra)}</i>${esc(e.d.numero)}</button>`);
  });
}
const _renderVentas398 = renderVentas;
renderVentas = function(){ _renderVentas398(); factMarcar(); factRefrescar(); };
async function factRefrescar(forzar){                                   // qué está facturado hoy (también desde la otra PC / la beta)
  if(DEMO || !cfg.url || !factOn() || $("#tab-ventas").hidden) return;
  if(!forzar && Date.now() - factRemTs < 30000) return; factRemTs = Date.now();
  const r = await factPost({facturadas: true, sucursal: cfg.suc});
  if(!r.ok || !Array.isArray(r.facturadas)) return;
  const m = {};
  r.facturadas.forEach(x => {                                            // orden de la hoja: lo último manda
    const e = m[x.venta] = m[x.venta] || {};
    if(/^NC/.test(x.tipo)){ e.nc = {tipo: x.tipo, numero: x.numero, letra: x.letra, asociada: x.asociada}; if(e.fact && x.asociada === e.fact.tipo + " " + e.fact.numero) e.fact = null; }
    else e.fact = {tipo: x.tipo, numero: x.numero, letra: x.letra};
  });
  factRem = m; factMarcar();
}
document.getElementById("gridV")?.addEventListener("click", async e => {
  const b = e.target.closest("[data-fx]"); if(!b) return;
  const id = b.dataset.fx, st = factEstado(id); if(!st) return;
  if(!st.rem){ if(st.k === "nc" && ncs[id]) factMostrar(id); else factMostrar(id); return; }
  const r = await factPost({ver: true, ventaId: id});                   // facturada en otra PC: se trae completa (no emite nada)
  if(!r.ok){ toast(r.error || "No se pudo traer la factura", 5000); return; }
  if(r.factura){ facts[id] = {...r.factura, hora: ""}; guardar("facturas", facts); factMostrar(id); }
  else if(r.nc){ const s = ventaDe(id); if(s && s.anulada){ ncs[id] = r.nc; guardar("notasCredito", ncs); factMostrar(id); } else factMostrarDoc(id, r.nc); }
});

/* =====================================================================
   v3.99 · 📒 VARIAS COMPRAS A CUENTA EN UNA FACTURA (la abre cuentas.js)
   lista: [{id, fecha, monto, sucursal, otra}] · otra = de otra sucursal (se ve, no se elige: la factura esa sucursal)
   ===================================================================== */
function fcAbrirVarias(lista, cliente, elegidas){
  if(!factOn()) return;
  fcMulti = {lista, cliente}; fcId = "CC"; fcRec = {docTipo: 99, cond: 5, letra: "B"};
  const sel = new Set(elegidas && elegidas.length ? elegidas : lista.filter(x => !x.otra).map(x => x.id));
  $("#fcVentas").innerHTML = lista.map(x => `<label class="${x.otra ? "otra" : ""}"><input type="checkbox" data-cc="${esc(x.id)}" ${x.otra ? "disabled" : sel.has(x.id) ? "checked" : ""}>
      <span>${esc(fechaAR(x.fecha))}${x.otra ? ` · <span class="suc-chip">${esc(SUC_LBL(x.sucursal))}</span> la factura ${esc(SUC_LBL(x.sucursal))}` : ""}</span><span class="m">${money(x.monto)}</span></label>`).join("")
    + `<div class="tot"><span>Total a facturar</span><span id="fcVtot"></span></div>`;
  $("#fcVentas").hidden = false; fcVtot();
  $("#fcSub").textContent = `📒 Cuenta corriente · ${cliente}`;
  $("#fcDoc").value = ""; $("#fcErr").hidden = true; fcCliente = ""; fcListaVer([]); fcPintar(); $("#fcOverlay").hidden = false; $("#fcDoc").focus();
  fcPrecargar("CC", cliente);
}
const fcElegidas = () => [...document.querySelectorAll("#fcVentas input[data-cc]:checked")].map(i => i.dataset.cc);
function fcVtot(){ const ids = fcElegidas(), t = fcMulti ? fcMulti.lista.filter(x => ids.includes(x.id)).reduce((a, x) => a + x.monto, 0) : 0;
  $("#fcVtot").textContent = `${money(t)} · ${ids.length} compra${ids.length === 1 ? "" : "s"}`; }
$("#fcVentas").addEventListener("change", fcVtot);
async function fcEmitirVarias(){
  if(fcOcupado) return;
  const ids = fcElegidas(); if(!ids.length){ fcErr("Tildá al menos una compra."); return; }
  if(!fcRec && fcMan){ fcErr("Elegí la condición frente al IVA del cliente."); return; }   // v4.03
  if(!fcRec){ fcErr(fcLista.length ? "Elegí un cliente de la lista (↑ ↓ y Enter)." : "Esperá a que ARCA traiga los datos del CUIT."); return; }
  if(fcRec.manual && !fcManOk()) return;
  const rec = fcRecEnvio(fcCliente || fcMulti.cliente);
  fcOcupado = true; $("#fcOk").textContent = "Facturando…"; fcErr("");
  let r; try{ r = await factPost({ventaIds: ids, receptor: rec, cliente: fcMulti.cliente}); } finally{ fcOcupado = false; $("#fcOk").innerHTML = "Facturar <kbd>Enter</kbd>"; }
  if(!r.ok){ fcErr((r.pendiente ? "⏳ " : "") + (r.error || "No se pudo facturar") + (r.pendiente ? " · probá de nuevo en un rato" : "")); return; }
  const vs = r.ventas && r.ventas.length ? r.ventas : ids, f = {...r, emitida: Date.now(), cajero: cfg.turno ? cfg.turno.cajero : "", hora: hm(new Date())};
  vs.forEach(v => { facts[v] = f; if(typeof ccFact !== "undefined") ccFact[v] = {factura: `${r.letra} ${r.numero}`, fecha: ymd(new Date())}; });
  guardar("facturas", facts); if(typeof ccFact !== "undefined") guardar("ccfact", ccFact);
  fcCerrar(); try{ renderCCDet(); }catch(e){}
  if(r.repetida) toast(`Esas compras ya tenían ${r.tipo} ${r.numero}`, 4000); else toast(`🧾 Salió la ${r.tipo} ${r.numero} · ${vs.length} compra${vs.length === 1 ? "" : "s"}`, 5000);
  factMostrar(vs[0]);
}

/* =====================================================================
   v4.03 · ✋ CUIT SIN CONSTANCIA → condición elegida a mano (el script solo la acepta si ARCA no dio la constancia)
   ===================================================================== */
function fcManual(doc, motivo){
  const mem = fcManMem[doc] || {};
  fcMan = {doc, cond: mem.cond || 0};
  fcPintar(`<div class="fc-man"><b>✋ ARCA no da los datos de este CUIT</b><div class="note">${esc(motivo || "")}</div>
    <div class="note" style="margin-top:6px">Preguntale al cliente su condición frente al IVA:</div>
    <div class="fc-conds">${Object.keys(FACT_MAN).map(c => `<button class="btn sm" type="button" data-cond="${c}" aria-pressed="${+c === fcMan.cond}">${FACT_MAN[c][1]} · <b>${FACT_MAN[c][0]}</b></button>`).join("")}</div>
    <input id="fcNom" maxlength="80" autocomplete="off" placeholder="Nombre o razón social" value="${esc(mem.nombre || fcCliente || fcVentaCli || "")}">
    <div class="note">Queda registrado que la condición la elegiste vos.</div></div>`);
  if(fcMan.cond) fcManSet(fcMan.cond);
}
function fcManSet(c){
  if(!fcMan) return; fcMan.cond = +c;
  document.querySelectorAll("#fcCli [data-cond]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.cond === fcMan.cond));
  const [letra, txt] = FACT_MAN[fcMan.cond];
  fcRec = {docTipo: 80, docNro: +fcMan.doc, cond: fcMan.cond, letra, tipo: letra === "A" ? 1 : 6, nombre: ($("#fcNom") || {}).value || "", manual: true, condTxt: txt};
}
function fcManOk(){
  const nom = (($("#fcNom") || {}).value || "").trim();
  if(!fcMan || !fcMan.cond){ fcErr("Elegí la condición frente al IVA del cliente."); return false; }
  if(nom.length < 3){ fcErr("Escribí el nombre o la razón social del cliente."); $("#fcNom") && $("#fcNom").focus(); return false; }
  fcRec.nombre = nom; fcManMem[fcMan.doc] = {cond: fcMan.cond, nombre: nom}; guardar("fcManual", fcManMem);
  return true;
}
// lo que viaja al script: consumidor final = null · DNI con nombre · CUIT (con la condición si fue a mano)
function fcRecEnvio(nombre){
  if(fcRec.docTipo === 99) return null;
  if(fcRec.manual) return {doc: String(fcRec.docNro), cond: fcRec.cond, nombre: fcRec.nombre, manual: true};
  return {doc: String(fcRec.docNro), ...(fcRec.docTipo === 96 && nombre ? {nombre} : {})};
}
$("#fcCli").addEventListener("click", e => { const b = e.target.closest("[data-cond]"); if(b){ fcErr(""); fcManSet(b.dataset.cond); $("#fcNom") && $("#fcNom").focus(); } });
$("#fcCli").addEventListener("input", e => { if(e.target.id === "fcNom" && fcRec && fcRec.manual) fcRec.nombre = e.target.value; });
