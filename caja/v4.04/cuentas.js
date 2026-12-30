/* CAJA · DA BOX · cuentas.js (v4.04 · 30/12) · 14 · 📒 extras de la cuenta corriente
   Va después de factura.js. No cambia saldos ni movimientos: solo mira, imprime y abre la factura.
   · 👁 "ver" en cada compra: el ticket completo (v4.01), de cualquier día y sucursal, sin PIN para mirar; con ✏️ Modificar (PIN) y 🧾 Ver factura
   · sucursal como etiqueta (Somisa, Moreno…) en las compras de otra sucursal (la arma venta.js)
   · 🧾 Facturar compras (N): las compras a cuenta sin factura de ESTA sucursal en una sola factura (Falcon y Depósito
     comparten punto de venta). Las de otra sucursal se ven en la lista pero no se eligen: las factura esa sucursal.
   · 🧾 en una compra: si ya tiene factura de DA BOX la abre; si no, abre la ventanita con esa compra sola.
     La marca a mano (N° de Don Gestión) queda para las sucursales que todavía no facturan.
   · 📄 Resumen: saldo y últimos movimientos del cliente, para imprimir o guardar en PDF y mandarle.
   · v4.04 · el cliente se elige UNA vez (al cobrar): después de una venta a cuenta, 📒 Cuenta corriente abre en ese cliente
     (si después elegís otro, queda el que elegiste hasta la próxima venta a cuenta) · en la última venta, "📒 Ver cuenta" lleva directo. */

document.head.insertAdjacentHTML("beforeend", `<style>
.suc-chip{display:inline-block;font-size:11px;font-weight:600;padding:1px 7px;border-radius:999px;background:var(--surface-2);color:var(--muted);border:1px solid var(--line);margin-left:4px;vertical-align:1px}
.cc-mov .vp{font-size:12px;margin-left:6px}
#fcVentas{margin:10px 0 4px;max-height:240px;overflow:auto;border:1px solid var(--line);border-radius:10px}
#fcVentas label{display:flex;gap:10px;align-items:center;padding:7px 12px;margin:0;font-size:14px;color:var(--ink);cursor:pointer;border-bottom:1px solid var(--line)}
#fcVentas label.otra{color:var(--muted);cursor:default} #fcVentas .m{margin-left:auto;font-variant-numeric:tabular-nums}
#fcVentas .tot{display:flex;justify-content:space-between;padding:8px 12px;font-weight:700;background:var(--surface-2)}
</style>`);

const PV_DE = s => { s = String(s || "").toUpperCase(); return s === "DEPOSITO" ? "FALCON" : s; };   // Depósito factura con el PV de Falcon
const ccSuc = x => String(x.sucursal || cfg.suc || "").toUpperCase();                                // compra de esta PC: no trae sucursal
const ccEsMia = x => PV_DE(ccSuc(x)) === PV_DE(cfg.suc);
const ccCompras = () => (ccVis || []).filter(x => /^compra/i.test(x.mov) && !x.anulado);
const ccSinFact = () => ccCompras().filter(x => !((factDe(x) || {}).factura));

/* ---------- 👁 ver una compra: el TICKET completo (v4.01) ----------
   De cualquier día y sucursal. Botones: Imprimir / PDF · ✏️ Modificar (PIN, compras de días anteriores) · 🧾 Ver factura */
let cvVenta = null;
async function verCompra(id){
  const m = (ccVis || []).find(x => x.id === id) || {};
  let s = ventaDe(id);
  if(!s){
    toast("Buscando la compra…", 2500);
    let v; try{ v = DEMO ? demoVentaCC(id) : await api("ventaItems", {id}); }catch(e){ v = {error: "Sin conexión: probá de nuevo en un rato"}; }
    if(!v || v.error || !(v.items || []).length){ toast((v && v.error) || "No encontré esa compra en la planilla", 5000); return; }
    s = {...v, id, medio: "ctacte", pc: "", n: v.n != null && v.n !== "" ? v.n : "—", sucursal: v.sucursal || ccSuc(m), cliente: v.cliente || ccVisCli};
  }
  cvVenta = s; tkId = null;
  const f = factDe(m) || {}, deDG = f.factura && !/^[AB] \d{5}-\d{8}$/.test(f.factura);
  const modif = /^compra/i.test(m.mov || "") && !m.anulado && m.fecha && m.fecha < ymd(new Date());
  $("#tkWa").hidden = true; $("#tkFact") && ($("#tkFact").hidden = true);
  $("#tkBody").innerHTML = ticketHTML(s) + `<div class="note" style="margin-top:8px">${esc(SUC_LBL(String(s.sucursal || "")))} · ${esc(s.cajero || m.cajero || "")}${f.factura ? ` · 🧾 ${deDG ? "Factura (Don Gestión) " : ""}${esc(f.factura)}` : ""}</div>
    <p style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">${modif ? `<button class="btn sm" type="button" id="cvMod">✏️ Modificar <span class="note">(PIN)</span></button>` : ""}
      ${f.factura && !deDG ? `<button class="btn sm soft" type="button" id="cvFact">🧾 Ver factura ${esc(f.factura)}</button>` : ""}</p>`;
  $("#cvMod") && ($("#cvMod").onclick = () => { cerrarTicket(); abrirModCC(id); });
  $("#cvFact") && ($("#cvFact").onclick = () => { cerrarTicket(); ccVerFactura(id); });
  $("#tkPrint").innerHTML = "Imprimir / PDF <kbd>Enter</kbd>";
  $("#tkPrint").onclick = () => { if(cvVenta) imprimir(ticketA4HTML(cvVenta), "Ticket " + (cvVenta.n || "") + " - " + (cvVenta.cliente || ""), TK_A4_CSS + "@page{margin:12mm}"); };
  $("#tkOverlay").hidden = false; $("#tkPrint").focus();
}

/* ---------- 🧾 facturar compras a cuenta ---------- */
function ccFacturarVarias(elegidas){
  const l = ccSinFact().slice().sort((a, b) => a.ts - b.ts).map(x => ({id: x.id, fecha: x.fecha, monto: x.monto, sucursal: ccSuc(x), otra: !ccEsMia(x)}));
  if(!l.some(x => !x.otra)){ toast("No hay compras de esta sucursal sin facturar"); return; }
  fcAbrirVarias(l, ccVisCli, elegidas);
}
async function ccVerFactura(id){
  if(facts[id]){ factMostrar(id); return; }
  const r = await factPost({ver: true, ventaId: id});                    // facturada en otra PC: se trae (no emite nada)
  if(r.ok && r.factura){ facts[id] = {...r.factura, hora: ""}; guardar("facturas", facts); factMostrar(id); }
  else toast(r.error || "No encontré esa factura en la planilla", 5000);
}
const _facturarDG = facturar;                                            // venta.js: marca a mano con el N° de Don Gestión
facturar = function(id){
  const x = (ccVis || []).find(m => m.id === id), f = x ? factDe(x) || {} : {};
  if(!factOn() || !x || !ccEsMia(x)) return _facturarDG(id);             // sucursal que todavía no factura: como antes
  if(f.factura && /^[AB] \d{5}-\d{8}$/.test(f.factura)) return ccVerFactura(id);
  if(f.factura) return _facturarDG(id);                                  // marcada a mano (Don Gestión): se corrige como antes
  ccFacturarVarias([id]);
};

/* ---------- 📄 resumen de cuenta ---------- */
function resumenCC(){
  const c = clientesCC().find(x => x.nombre === ccSel); if(!c) return;
  const efecto = x => /^pago/i.test(x.mov) ? -x.monto : x.monto;          // compra +, pago −, ajuste con su signo
  const movs = (ccVis || []).filter(x => !x.anulado).slice().sort((a, b) => a.ts - b.ts), sd = saldoCC(c.nombre);
  let corre = sd - movs.reduce((a, x) => a + efecto(x), 0);
  const ini = corre, hoy = new Date(), info = (TK_INFO.sucursales[PV_DE(cfg.suc)] || {});
  const filas = movs.map(x => { corre += efecto(x); const e = efecto(x), f = factDe(x) || {};
    return `<tr><td>${esc(fechaAR(x.fecha))}</td><td>${/^pago/i.test(x.mov) ? `Pago${x.medio ? " · " + esc(medioL(x.medio)) : ""}` : /^ajuste/i.test(x.mov) ? "Ajuste" + (x.nota ? " · " + esc(x.nota) : "") : "Compra" + (f.factura ? " · Factura " + esc(f.factura) : "")}</td>
      <td>${esc(SUC_LBL(ccSuc(x)))}</td><td class="r">${e > 0 ? money(e) : ""}</td><td class="r">${e < 0 ? money(-e) : ""}</td><td class="r">${money(corre)}</td></tr>`; }).join("");
  const logo = new URL(LOGO_URL, location.href).href, nombre = `Resumen de cuenta - ${c.nombre} - ${fechaAR(ymd(hoy)).replace(/\//g, "-")}`;
  const html = `<div class="rs"><div class="cab"><div class="emi"><img src="${esc(logo)}" alt="" onerror="this.remove()"><div><b>LITA Y AÑAÑOS</b><div class="k">${esc(info.dir || "")}${info.tel ? " · " + esc(info.tel) : ""}</div></div></div>
      <div class="tit">RESUMEN DE CUENTA<div class="k">${esc(fechaAR(ymd(hoy)))} ${hm(hoy)}</div></div></div>
    <div class="cli"><span class="k">Cliente</span> <b>${esc(c.nombre)}</b></div>
    <table><tr><th>Fecha</th><th>Movimiento</th><th>Sucursal</th><th class="r">Compras</th><th class="r">Pagos</th><th class="r">Saldo</th></tr>
      <tr class="ini"><td></td><td>Saldo anterior</td><td></td><td></td><td></td><td class="r">${money(ini)}</td></tr>${filas}</table>
    <div class="sd"><span>${sd > 0 ? "Saldo a pagar" : sd < 0 ? "Saldo a favor" : "Saldo"}</span><b>${money(Math.abs(sd))}</b></div>
    <p class="k">Últimos ${movs.length} movimientos. Ante cualquier diferencia, comunicate con nosotros.</p></div>`;
  const css = `@page{size:A4;margin:14mm}body{margin:0;font:12px/1.45 Inter,ui-sans-serif,"Segoe UI",Arial,sans-serif;color:#1d1d1b}
    .cab{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:1.5px solid #1d1d1b;padding-bottom:10px}
    .emi{display:flex;gap:10px;align-items:center}.emi img{height:44px}.emi b{font-size:16px}.tit{text-align:right;font-weight:700;font-size:16px;letter-spacing:.04em}
    .k{color:#777;font-size:11px;font-weight:400;letter-spacing:0}.cli{margin:14px 0 10px;font-size:13px}
    table{width:100%;border-collapse:collapse}th{text-align:left;font-size:10px;color:#777;text-transform:uppercase;letter-spacing:.06em;border-bottom:1px solid #ccc;padding:6px 4px}
    td{padding:6px 4px;border-bottom:1px solid #eee}.r{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}tr.ini td{color:#777}
    .sd{display:flex;justify-content:flex-end;gap:24px;align-items:baseline;margin:16px 0 6px;border-top:1.5px solid #1d1d1b;padding-top:10px}.sd b{font-size:20px}`;
  const antes = document.title, fr = document.createElement("iframe");
  document.title = nombre;                                                // Chrome nombra el PDF con el título de la página
  fr.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  fr.srcdoc = `<!doctype html><html lang="es-AR"><head><meta charset="utf-8"><title>${esc(nombre)}</title><style>${css}</style></head><body>${html}</body></html>`;
  const volver = () => { document.title = antes; setTimeout(() => fr.remove(), 500); };
  fr.onload = () => { const w = fr.contentWindow; w.onafterprint = volver; setTimeout(() => { w.focus(); w.print(); }, 300); setTimeout(() => { if(document.title === nombre) document.title = antes; }, 120000); };
  document.body.appendChild(fr);
}

/* ---------- botones en el detalle del cliente ---------- */
const _renderCCDet399 = renderCCDet;
renderCCDet = async function(){
  await _renderCCDet399();
  const bar = document.querySelector("#ccDet .bar2"); if(!bar || bar.querySelector("#ccResumen")) return;
  const n = factOn() ? ccSinFact().filter(ccEsMia).length : 0;
  bar.insertAdjacentHTML("beforeend", (n ? `<button class="btn" id="ccFactVarias" type="button" title="Las compras a cuenta sin factura de esta sucursal, en una sola factura">🧾 Facturar compras (${n})</button>` : "")
    + `<button class="btn" id="ccResumen" type="button" title="Saldo y movimientos para mandarle al cliente">📄 Resumen</button>`);
};
document.getElementById("ccDet").addEventListener("click", e => {
  const vp = e.target.closest("[data-vp]"); if(vp){ verCompra(vp.dataset.vp); return; }
  if(e.target.closest("#ccFactVarias")){ ccFacturarVarias(); return; }
  if(e.target.closest("#ccResumen")){ resumenCC(); return; }
});

/* ---------- v4.04 · 📒 el cliente de la última venta a cuenta ---------- */
let ccUltVista = null;                                                   // la última venta a cuenta que ya se tomó (para no pisar lo que elija el cajero)
function ccIr(cliente){
  if(!cliente) return;
  ccSel = cliente; showTab("ctacte"); try{ renderCC(); }catch(e){}
}
const _renderUltima404 = renderUltima;
renderUltima = function(){
  _renderUltima404();
  const s = sales.find(x => x.id === ultimaId), box = $("#ultima");
  if(!s || box.hidden || s.medio !== "ctacte" || !s.cliente || s.anulada) return;
  if(ccUltVista !== s.id){ ccUltVista = s.id; if($("#tab-ctacte").hidden) ccSel = s.cliente; }   // Cuenta corriente ya abre en este cliente
  if(box.querySelector("[data-ccir]")) return;
  const b = `<button class="btn sm soft" data-ccir="${esc(s.cliente)}" type="button" title="Abrir la cuenta corriente de ${esc(s.cliente)}">📒 Ver cuenta</button>`;
  const tk = box.querySelector("[data-tk]"); if(tk) tk.insertAdjacentHTML("beforebegin", b); else box.insertAdjacentHTML("beforeend", b);
};
$("#ultima").addEventListener("click", e => { const b = e.target.closest("[data-ccir]"); if(b) ccIr(b.dataset.ccir); });
