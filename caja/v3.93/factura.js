/* CAJA · DA BOX · factura.js (v3.93b · 18/12: el PDF sale con el nombre de la factura) · 13 · 🧾 factura electrónica de ARCA (piloto Falcon)
   Se carga desde caja-rapida.html / caja-beta.html después de conexion.js. Necesita script v3.70 + factura.gs v1.1.
   · Solo en FACT_SUCS (piloto: Falcon y el Depósito, que factura con el punto de venta de Falcon). En las demás no aparece nada.
   · F2 o 🧾 Factura en la última venta (o en el Ticket de cualquier venta) → ventanita: Enter = B a consumidor final.
   · Con CUIT, la razón social, el domicilio y la condición frente al IVA (→ letra) los trae ARCA: el cajero no elige ni escribe nada
     (una condición equivocada hace que ARCA rechace la factura · RG 5616). Con DNI: B a consumidor final.
   · Los importes salen de la planilla (hoja Ventas), no de esta PC. La misma venta nunca se factura dos veces: si ya tiene, vuelve la misma.
   · Sin conexión o con ARCA caído → ⏳ en cola: se reintenta solo cada minuto.
   · Impresión A4 con QR de ARCA y CAE. "Guardar como PDF" en la impresión = PDF para WhatsApp (el archivo sale con el nombre de la factura).
   · Una venta facturada no se puede anular desde la caja: hace falta la nota de crédito (por ahora, el encargado). */
"use strict";
const FACT_SUCS = ["FALCON", "DEPOSITO"];
const FACT_IVA0 = ["LIBROS", "LIBRO"];
const FACT_DOM = {FALCON: "Av. Falcón 296", MORENO: "Av. Moreno 125", NACION: "Nación 155", SOMISA: "Av. Central 2079"};   // como figuran en ARCA (el ticket usa los cortos)                                  // igual que factura.gs (IVA 0 %)
const FACT_COND_TXT = {1: "Responsable inscripto", 4: "IVA exento", 5: "Consumidor final", 6: "Responsable monotributo"};
const factOn = () => FACT_SUCS.includes(String(cfg.suc || "").toUpperCase());
let facts = leer("facturas", {});                                       // ventaId → factura (respuesta del script)
let factCola = leer("factCola", []);                                    // [{id, receptor, ts, error}]
let fcId = null, fcRec = null, fcConsultaT = null, fcOcupado = false;

/* ---------- ventanita ---------- */
document.head.insertAdjacentHTML("beforeend", `<style>
#fcOverlay .modal{max-width:460px} #fcOverlay label{display:block;font-size:13px;color:var(--muted);margin:12px 0 4px}
#fcDoc{width:100%;font-size:18px;letter-spacing:.04em}
.fc-cli{margin-top:10px;padding:10px 12px;border-radius:10px;background:var(--surface-2, rgba(0,0,0,.04));font-size:14px;line-height:1.5}
.fc-cli b{font-weight:600} .fc-letra{display:inline-block;min-width:26px;text-align:center;border:1.5px solid currentColor;border-radius:6px;font-weight:700;margin-right:6px}
.fc-err{color:var(--bad);font-size:13px;margin-top:8px} .ultima .fc-st{font-weight:500}
</style>`);
document.body.insertAdjacentHTML("beforeend", `<div class="overlay" id="fcOverlay" hidden><div class="modal" role="dialog" aria-modal="true" aria-label="Factura">
  <h2 id="fcTit">🧾 Factura</h2><div class="note" id="fcSub"></div>
  <label for="fcDoc">DNI o CUIT del cliente <span class="note">(vacío = consumidor final)</span></label>
  <input id="fcDoc" inputmode="numeric" autocomplete="off" maxlength="13" placeholder="Vacío, DNI o CUIT">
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
  $("#fcDoc").value = ""; $("#fcErr").hidden = true; fcPintar(); $("#fcOverlay").hidden = false; $("#fcDoc").focus();
}
function fcCerrar(){ $("#fcOverlay").hidden = true; fcId = null; clearTimeout(fcConsultaT); if(!$("#tab-venta").hidden) focusQ(); }
function fcPintar(msg){
  const r = fcRec || {};
  let h;
  if(msg) h = msg;
  else if(r.docTipo === 80) h = `<span class="fc-letra">${r.letra}</span><b>${esc(r.nombre)}</b><br>${esc(FACT_COND_TXT[r.cond] || "")} · CUIT ${esc(r.docNro)}<br><span class="note">${esc(r.dom || "")}</span>`;
  else if(r.docTipo === 96) h = `<span class="fc-letra">B</span>Consumidor final · DNI ${esc(r.docNro)}`;
  else h = `<span class="fc-letra">B</span>Consumidor final`;
  $("#fcCli").innerHTML = h;
}
function fcErr(t){ $("#fcErr").textContent = t; $("#fcErr").hidden = !t; }
const cuitOk = c => { const m = [5,4,3,2,7,6,5,4,3,2]; let s = 0; for(let i = 0; i < 10; i++) s += +c[i] * m[i]; let d = 11 - s % 11; d = d === 11 ? 0 : d === 10 ? 9 : d; return d === +c[10]; };
$("#fcDoc").addEventListener("input", () => {
  const d = $("#fcDoc").value.replace(/\D/g, ""); fcErr(""); clearTimeout(fcConsultaT);
  if(!d){ fcRec = {docTipo: 99, cond: 5, letra: "B"}; fcPintar(); return; }
  if(d.length === 7 || d.length === 8){ fcRec = {docTipo: 96, docNro: d, cond: 5, letra: "B"}; fcPintar(); return; }
  fcRec = null;
  if(d.length !== 11){ fcPintar(`<span class="note">DNI: 7 u 8 números · CUIT: 11 números</span>`); return; }
  if(!cuitOk(d)){ fcPintar(`<span class="note">Ese CUIT no es válido: revisá los números</span>`); return; }
  fcPintar(`<span class="note">🔎 Buscando en ARCA…</span>`);
  fcConsultaT = setTimeout(() => fcConsultar(d), 250);
});
async function fcConsultar(d){
  const r = await factPost({consultar: true, receptor: {doc: d}});
  if($("#fcDoc").value.replace(/\D/g, "") !== d) return;                // ya escribió otra cosa
  if(r.ok && r.receptor){ fcRec = r.receptor; fcPintar(); }
  else { fcRec = null; fcPintar(`<span class="note">${esc(r.error || "No se pudo consultar")}${r.pendiente ? " · con CUIT no se puede facturar sin ARCA: probá en un rato" : ""}</span>`); }
}
async function fcEmitir(){
  if(fcOcupado || !fcId) return;
  if(!fcRec){ fcErr("Esperá a que ARCA traiga los datos del CUIT (o borrá el número para consumidor final)."); return; }
  const id = fcId, rec = fcRec.docTipo === 99 ? null : {doc: String(fcRec.docNro)};
  fcOcupado = true; $("#fcOk").textContent = "Facturando…"; fcErr("");
  let r = await factEnviar(id, rec);
  fcOcupado = false; $("#fcOk").innerHTML = "Facturar <kbd>Enter</kbd>";
  if(r.ok){ fcCerrar(); factListo(id, r); return; }
  if(r.pendiente){ factEncolar(id, rec, r.error); fcCerrar(); toast("⏳ " + (r.error || "Sin respuesta") + " · la factura queda en cola y se reintenta sola", 5000); renderUltima(); return; }
  fcErr(r.error || "No se pudo facturar");
}
$("#fcOk").onclick = fcEmitir;
$("#fcCancel").onclick = fcCerrar;
$("#fcOverlay").addEventListener("keydown", e => {
  if(e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); fcCerrar(); }
  else if(e.key === "Enter"){ e.preventDefault(); e.stopPropagation(); fcEmitir(); }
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
async function factEnviar(id, rec){                                     // la venta recién cobrada puede no haber llegado: se espera un poco
  for(let i = 0; i < 4; i++){
    if(i){ if(typeof flush === "function") flush(); await new Promise(ok => setTimeout(ok, 3000)); }
    const r = await factPost({ventaId: id, receptor: rec});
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
function factEncolar(id, receptor, error){ if(!factCola.some(x => x.id === id)){ factCola.push({id, receptor, ts: Date.now(), error: error || ""}); guardar("factCola", factCola); } }
let factReintentando = false;
async function factReintentar(){
  if(factReintentando || !factCola.length || DEMO) return;
  factReintentando = true;
  try{
    for(const x of [...factCola]){
      const r = await factPost({ventaId: x.id, receptor: x.receptor});
      if(r.ok){ factListo(x.id, r); toast(`🧾 Salió la factura de la venta ${nro(ventaDe(x.id) || {n: "?"})}: ${r.tipo} ${r.numero}`, 5000); }
      else if(!r.pendiente){ x.error = r.error || "Rechazada"; x.rechazada = true; guardar("factCola", factCola); renderUltima(); }
      else { x.error = r.error || ""; guardar("factCola", factCola); }
    }
  } finally { factReintentando = false; }
}
setInterval(factReintentar, 60000);
setTimeout(factReintentar, 8000);

/* ---------- última venta y ticket ---------- */
const _renderUltimaSinFactura = renderUltima;
renderUltima = function(){
  _renderUltimaSinFactura();
  const box = $("#ultima"); if(box.hidden || !factOn()) return;
  const s = sales.find(x => x.id === ultimaId); if(!s || s.items.some(esSenaI)) return;
  const f = facts[s.id], c = factCola.find(x => x.id === s.id);
  const h = f ? `<button class="btn sm soft" data-fv="${esc(s.id)}" type="button">🧾 ${esc(f.tipo)} ${esc(f.numero)}</button>`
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
  b.onclick = () => { const id = tkId; cerrarTicket(); factAbrir(id); };
  const _abrir = abrirTicket;
  abrirTicket = function(id){ _abrir(id); const s = ventaDe(id); b.hidden = !factOn() || !s || s.anulada || s.items.some(esSenaI); b.textContent = s && facts[id] ? `🧾 ${facts[id].tipo} ${facts[id].numero}` : "🧾 Factura"; };
}
document.addEventListener("keydown", e => {                             // F2 = factura de la última venta (solo en Venta, sin nada abierto)
  if(e.key !== "F2" || !factOn() || $("#tab-venta").hidden || !$("#cobro").hidden || document.querySelector(".overlay:not([hidden])")) return;
  e.preventDefault(); ultimaId ? factAbrir(ultimaId) : toast("Todavía no hay ventas");
});
document.getElementById("gridV")?.addEventListener("click", e => {      // una venta facturada no se anula desde la caja
  const b = e.target.closest("[data-an]"); if(!b || !facts[b.dataset.an]) return;
  e.stopImmediatePropagation(); e.preventDefault();
  toast(`Esa venta tiene ${facts[b.dataset.an].tipo} ${facts[b.dataset.an].numero}: para anularla hace falta una nota de crédito. Avisale al encargado.`, 6000);
}, true);

/* ---------- vista e impresión ---------- */
function factMostrar(id){
  const f = facts[id]; if(!f) return;
  tkId = id; $("#tkWa").hidden = true; $("#tkFact") && ($("#tkFact").hidden = true);
  $("#tkBody").innerHTML = `<h2>🧾 ${esc(f.tipo)} ${esc(f.numero)}</h2>
    <div class="note">${esc(f.receptor || "Consumidor final")}${f.docTipo === 80 ? " · CUIT " + esc(f.docNro) : f.docTipo === 96 ? " · DNI " + esc(f.docNro) : ""}</div>
    <div style="font-size:26px;font-weight:700;margin:10px 0">${moneyC(f.total)}</div>
    <div class="note">CAE ${esc(f.cae)} · vence ${esc(f.vto)}${f.ambiente !== "prod" ? " · ⚠️ PRUEBA (homologación): no vale" : ""}</div>
    <div class="note">Para mandarla por WhatsApp: Imprimir → destino "Guardar como PDF".</div>`;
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
function imprimirFactura(id){
  const f = facts[id], s = ventaDe(id); if(!f) return;
  const nombre = `Factura ${f.letra} ${f.numero} - LITA Y AÑAÑOS`, antes = document.title;
  document.title = nombre;                                              // v3.93b: Chrome nombra el PDF con el título de la página, no con el del iframe
  const fr = document.createElement("iframe");
  fr.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  fr.srcdoc = `<!doctype html><html lang="es-AR"><head><meta charset="utf-8"><title>${esc(nombre)}</title><style>body{margin:0}${FACT_CSS}</style></head><body>${facturaHTML(f, s)}</body></html>`;
  const volver = () => { document.title = antes; setTimeout(() => fr.remove(), 500); };
  fr.onload = () => { const w = fr.contentWindow; w.onafterprint = volver; setTimeout(() => { w.focus(); w.print(); }, 300); setTimeout(() => { if(document.title === nombre) document.title = antes; }, 120000); };
  document.body.appendChild(fr);
}
function facturaHTML(f, s){
  const A = f.letra === "A", suc = String(f.sucursal || (s && s.sucursal) || "FALCON").toUpperCase(), sucF = suc === "DEPOSITO" ? "FALCON" : suc;
  const info = TK_INFO.sucursales[sucF] || {}, logo = new URL(LOGO_URL, location.href).href;   // comun/logo.png (el mismo de los presupuestos)
  const items = s ? prodsV(s) : [];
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
    <div class="cmp"><div class="tit">FACTURA</div><div class="num">N° ${esc(f.numero)}</div><div class="k">Fecha de emisión ${fecha} ${esc(f.hora || "")}</div></div>
  </div>
  <div class="dos ln">
    <div><div><span class="k">Razón social</span> ${esc(TK_INFO.razon)}</div><div><span class="k">Sucursal</span> ${esc(SUC_LBL(sucF))}</div>
      <div><span class="k">Domicilio comercial</span> ${esc(FACT_DOM[sucF] || info.dir || "")}, San Nicolás de los Arroyos, Buenos Aires</div><div><span class="k">Condición frente al IVA</span> Responsable inscripto</div></div>
    <div><div><span class="k">CUIT</span> ${esc(TK_INFO.cuit)}</div><div><span class="k">Ingresos brutos</span> 20282765692</div><div><span class="k">Inicio de actividades</span> 23/07/2024</div>
      <div><span class="k">Punto de venta</span> ${String(f.pv).padStart(5, "0")}</div></div>
  </div>
  <div class="dos ln cli">
    <div><div class="lab">Cliente</div><div class="nom">${esc(f.receptor || "Consumidor final")}</div>${f.dom ? `<div><span class="k">Domicilio</span> ${esc(f.dom)}</div>` : ""}</div>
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
function factDemo(x){
  if(x.consultar){ const d = String((x.receptor || {}).doc || "");
    return d === "30560632718" ? {ok: true, receptor: {docTipo: 80, docNro: 30560632718, cond: 4, tipo: 6, letra: "B", nombre: "MUTUAL METALURGICA SAN NICOLAS", dom: "OLLEROS 74 Piso:P.B, SAN NICOLAS, BUENOS AIRES"}}
      : {ok: true, receptor: {docTipo: 80, docNro: +d, cond: 1, tipo: 1, letra: "A", nombre: "EMPRESA DE PRUEBA S.A.", dom: "AV. SIEMPRE VIVA 123, SAN NICOLAS, BUENOS AIRES"}}; }
  const s = ventaDe(x.ventaId) || {total: 0}, rc = x.receptor ? factDemo({consultar: true, receptor: x.receptor}).receptor : {docTipo: 99, docNro: 0, cond: 5, letra: "B"};
  const tipo = rc.letra === "A" ? 1 : 6, neto = Math.round(s.total / 1.21 * 100) / 100, n = ++factDemoN;
  const qr = {ver: 1, fecha: "2026-12-18", cuit: 30718519361, ptoVta: 5, tipoCmp: tipo, nroCmp: n, importe: s.total, moneda: "PES", ctz: 1, tipoDocRec: rc.docTipo, nroDocRec: rc.docNro || 0, tipoCodAut: "E", codAut: 86518580057128};
  return {ok: true, venta: x.ventaId, sucursal: cfg.suc, tipo: rc.letra === "A" ? "Factura A" : "Factura B", letra: rc.letra, codigo: rc.letra === "A" ? "001" : "006", pv: 5, nro: n,
    numero: "00005-" + String(n).padStart(8, "0"), cae: "86518580057128", vto: "28/12/2026", fecha: "20261218", total: s.total, neto, iva: Math.round((s.total - neto) * 100) / 100,
    alic: [{pct: 21, imp: Math.round((s.total - neto) * 100)}], docTipo: rc.docTipo, docNro: rc.docNro || 0, cond: rc.cond, receptor: rc.nombre || "Consumidor final", dom: rc.dom || "",
    ambiente: "homo", qr: "https://www.afip.gob.ar/fe/qr/?p=" + btoa(JSON.stringify(qr))};
}
