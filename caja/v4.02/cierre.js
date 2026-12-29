/* CAJA · DA BOX · cierre.js (v3.97: anularVenta aparte) · 13–14 · ventas de hoy (ticket y anulación) y cierre de caja
   Se carga desde caja-rapida.html / caja-beta.html en orden: nucleo → venta → ticket → barra → presupuestos → copias → cierre → conexion → reloj → arranque.
   Todo comparte el mismo ámbito (antes era un solo bloque adentro del HTML). */
"use strict";
/* =====================================================================
   13. VENTAS DE HOY (de esta PC: ticket y anulación)
   ===================================================================== */
let filtro = "todas";
/* Falcon (2 PC): "Ventas de hoy" muestra también las de la otra PC (leídas de la planilla) para consultar y anular.
   Cambiar el medio, solo en la PC donde se hizo la venta. Si la otra PC anuló una venta de esta, acá se marca anulada. */
let remotas = [];
async function cargarRemotas(){
  if(DEMO || !cfg.url || ((PCS_POR_SUC[cfg.suc] || 1) < 2 && !BETA)){ remotas = []; return; }
  try{
    const r = await api("ventasSuc", {sucursal:cfg.suc, pc:BETA ? "-beta-" : (cfg.pc||"")});   // v3.93c: la beta trae TODAS las de la sucursal (también las de caja-rápida de esta misma PC) para poder facturarlas if(!r || r.error || !Array.isArray(r.ventas)) return;   // script anterior a v3.32
    remotas = r.ventas.map(v => { const m = String(v.descTxt || "").match(/^(\S+)\s+([\d.,]*)%(?:\s*·\s*(.*))?/);   // v3.57: lo necesario para el ticket
      return {...v, remota:true, fecha:ymd(new Date(v.ts)), sucursal:cfg.suc, ...(m ? {descTipo:m[1], descPct:m[2], descMotivo:m[3] || ""} : {}),
        items:(v.items || []).map(i => ({...i, precio: i.precio || (i.cant ? Math.round((i.sub || 0) / i.cant) : 0)}))}; })
      .filter(v => !sales.some(s => s.id === v.id));                     // v3.93c: las de esta beta ya están (no repetir)
    let cambio = false; (r.anuladas || []).forEach(id => { const s = sales.find(x => x.id === id); if(s && !s.anulada){ s.anulada = true; cambio = true; } });
    if(cambio) guardar("sales", sales);
    if(!$("#tab-ventas").hidden) renderVentas();
  }catch(e){}
}
const corte = () => Math.max(cfg.cierreRemoto || 0, ...cierres.filter(c => c.sucursal===cfg.suc).map(c => c.hasta));
$("#filtros").addEventListener("click", e => { const b=e.target.closest("button"); if(!b) return; filtro=b.dataset.f; renderVentas(); });
function renderVentas(){
  const hoy = ymd(new Date()), pend = new Set(queue.map(o => o.id)), c = corte();
  const todas = [...sales.filter(s => s.fecha===hoy && s.sucursal===cfg.suc && (s.pc||"")===(cfg.pc||"")), ...remotas.filter(s => s.fecha===hoy)].sort((a,b) => b.ts-a.ts);
  const cuenta = k => todas.filter(s => k==="todas" || usaMedio(s, k)).length;
  $("#filtros").innerHTML = [["todas","Todas"], ...MEDIOS.map(m => [m.k, m.l])].map(([k,l]) => `<button data-f="${k}" aria-pressed="${k===filtro}">${l} · ${cuenta(k)}</button>`).join("");
  const lista = todas.filter(s => filtro==="todas" || usaMedio(s, filtro));
  const estado = s => s.anulada ? `<span class="pill bad">Anulada</span>` : s.remota ? `<span class="pill">${BETA && (s.pc || "") === (cfg.pc || "") ? "caja rápida" : "otra PC"}</span>` : pend.has(s.id) ? `<span class="pill warn">Sin enviar</span>` : cfg.url ? `<span class="pill ok">Enviada</span>` : "";
  $("#gridV").innerHTML = lista.map(s => {
    const its = s.items.slice(0,4).map(i => `<div class="l"><span>${i.cant!=1 ? i.cant+" × " : ""}${esc(i.nombre)}</span><span>${money(i.sub != null ? i.sub : subt(i))}</span></div>`).join("");
    const mas = s.items.length > 4 ? `<div class="mas">+${s.items.length-4} más</div>` : "";
    return `<div class="card vcard${s.anulada?" anul":""}">
      <div class="order-h" style="padding:0;border:0"><div class="badge">${esc(nro(s))}</div><div><b>${esc(medioVenta(s))}</b>${s.medioOrig ? `<span class="antes">antes ${esc(medioL(s.medioOrig))}</span>` : ""}<span>${s.hora} · ${esc(s.cajero)}${s.cliente ? " · 📒 " + esc(s.cliente) : ""}</span></div>${estado(s)}</div>
      <div class="its">${its}${mas}${s.desc ? `<div class="l"><span>Descuento ${esc(descVenta(s))} ${descPctTxt(s)}</span><span>−${money(s.desc)}</span></div>` : ""}</div>
      <div class="vt"><span>Total</span><b>${money(s.total)}</b></div>
      <div class="bar2">${s.remota && s.pc ? `<span class="pc-tag">PC ${esc(s.pc)}</span>` : ""}<button class="btn soft sm" data-tk="${esc(s.id)}">Ticket</button>${s.anulada || s.ts <= c ? "" : `${s.remota ? "" : `<button class="btn sm" data-md="${esc(s.id)}">Cambiar medio</button>`}<button class="btn danger sm" data-an="${esc(s.id)}">Anular</button>`}</div>
    </div>`; }).join("") || `<div class="empty">🌱 Todavía no hay ventas hoy.</div>`;
}
$("#gridV").addEventListener("click", e => {
  const tk = e.target.closest("[data-tk]"); if(tk){ abrirTicket(tk.dataset.tk); return; }
  const md = e.target.closest("[data-md]"); if(md){ abrirMedio(md.dataset.md); return; }
  const b = e.target.closest("[data-an]"); if(!b) return;
  dobleToque(b, "¿Seguro?", () => anularVenta(b.dataset.an));
});
function anularVenta(id){                                             // v3.97: aparte, para que factura.js haga antes la nota de crédito
  const s = sales.find(x => x.id === id) || remotas.find(x => x.id === id); if(!s || s.anulada) return; s.anulada = true; s.anulTs = Date.now(); s.anulPor = cfg.turno ? cfg.turno.cajero : "";
  if(!s.remota) guardar("sales", sales); encolar("anulacion", s.id, {cajero: s.anulPor, ts: s.anulTs}); renderVentas(); toast(`Venta ${nro(s)} anulada${s.remota ? " (de la otra PC)" : ""}`);
}

/* cambiar el medio de pago (ej.: se cobró como efectivo y era transferencia). Solo antes del cierre.
   En la planilla queda el medio nuevo y, en "Cambio de medio", el anterior, quién y a qué hora. */
let mdId = null, mdSel = null;
function abrirMedio(id){
  const s = sales.find(x => x.id === id); if(!s || s.anulada || s.ts <= corte()) return;
  if(s.medio === "ctacte"){ toast("Venta a cuenta corriente: para cobrarla de otra forma, anulala y cargala de nuevo", 6000); return; }
  if(s.pagos){ toast("Venta pagada con dos medios: para cambiarla, anulala y cargala de nuevo", 6000); return; }   // v3.67
  if(s.desc && /^(efectivo|transferencia)$/.test(s.descTipo || "efectivo")){ toast("Esta venta tuvo descuento por medio de pago: para cobrarla con otro medio, anulala y cargala de nuevo", 6000); return; }
  mdId = id; mdSel = s.medio;
  $("#mdInfo").textContent = `Venta ${nro(s)} · ${s.hora} · ${money(s.total)} · cobrada como ${medioL(s.medio)}`;
  renderMedioSel(); $("#mdOverlay").hidden = false;
}
function renderMedioSel(){
  $("#mdMedios").innerHTML = MEDIOS.filter(m => m.k !== "ctacte").map(m => `<button data-m="${m.k}" aria-pressed="${m.k===mdSel}">${m.l}<kbd>${m.tecla}</kbd></button>`).join("");
  $("#mdOk").disabled = !mdId || (sales.find(x => x.id === mdId) || {}).medio === mdSel;
}
function cerrarMedio(){ $("#mdOverlay").hidden = true; mdId = null; }
$("#mdMedios").addEventListener("click", e => { const b = e.target.closest("button"); if(!b) return; mdSel = b.dataset.m; renderMedioSel(); });
$("#mdCancel").onclick = cerrarMedio;
$("#mdOk").onclick = () => {
  const s = sales.find(x => x.id === mdId); if(!s || s.medio === mdSel) return cerrarMedio();
  if(!s.medioOrig) s.medioOrig = s.medio;
  if(s.medioOrig === mdSel) delete s.medioOrig;                      // volvió al original
  s.medio = mdSel;
  const quien = cfg.turno ? cfg.turno.cajero : "";
  s.cambio = s.medioOrig ? `Antes: ${medioL(s.medioOrig)} · ${quien} ${hm(new Date())}` : `Corregido y vuelto a ${medioL(mdSel)} · ${quien} ${hm(new Date())}`;
  if(s.pagaCon && mdSel !== "efectivo") s.pagaCon = null;
  guardar("sales", sales); encolar("medio", s.id);
  cerrarMedio(); renderVentas(); toast(`Venta ${nro(s)}: ahora ${medioL(mdSel)}`);
};

/* =====================================================================
   14. CIERRE DE CAJA
   Arqueo ciego: primero se cuenta, después se compara.
   Los totales salen de la planilla y suman todas las PC de la sucursal.
   Sin conexión, usa solo las ventas de esta PC y lo deja anotado.
   ===================================================================== */
const CIN = ["#cFondo"];   // v3.91 (5x): sin campo de lote   // los gastos no se escriben: vienen de 💸 Gasto
let comparaciones = 0, difInicial = null, base = null;   // base = totales del sistema usados en la comparación
$("#tBilletes").innerHTML = `<tr><th>Billete</th><th>Cantidad</th><th class="r">Subtotal</th></tr>` +
  BILLETES.map(b => `<tr><td>${money(b)}</td><td><input id="b${b}" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="0"></td><td class="r" id="s${b}">—</td></tr>`).join("") +
  `<tr><td>Monedas y otros</td><td><input id="bOtros" class="mon" inputmode="numeric" autocomplete="off" placeholder="$ 0"></td><td class="r" id="sOtros">—</td></tr>
   <tfoot><tr><td colspan="2">Total efectivo contado</td><td class="r" id="sEfe">$ 0</td></tr></tfoot>`;
$("#tBilletes").addEventListener("input", e => {
  if(e && e.target && /^b\d+$/.test(e.target.id) && /\D/.test(e.target.value)) e.target.value = e.target.value.replace(/\D/g, "");   // v3.52: cantidad de billetes = número entero
  BILLETES.forEach(b => { const c=toNum($("#b"+b).value); $("#s"+b).textContent = c ? money(c*b) : "—"; });
  const o = toNum($("#bOtros").value); $("#sOtros").textContent = o ? money(o) : "—";
  $("#sEfe").textContent = money(contarEfectivo());
});
function cobrosTxt(c){
  const k = c.cobros || {}, t = (k.efectivo||0) + (k.postnet||0) + (k.transf||0);
  return t ? ` Cobros de cuenta corriente: ${money(t)} (efectivo ${money(k.efectivo||0)}, ya sumados en lo esperado).` : "";
}
function descTurnoTxt(){   // descuentos dados en esta PC desde el último cierre
  const v = sales.filter(s => s.sucursal===cfg.suc && (s.pc||"")===(cfg.pc||"") && !s.anulada && s.desc && s.ts > Math.max(corte(), inicioHoy()));
  return v.length ? ` Descuentos (esta PC): ${money(v.reduce((a,s) => a + s.desc, 0))} en ${v.length} venta${v.length>1?"s":""}.` : "";
}
function contarEfectivo(){ return BILLETES.reduce((a,b) => a + toNum($("#b"+b).value)*b, 0) + toNum($("#bOtros").value); }
const opcional = s => $(s).value.trim() === "" ? null : toNum($(s).value);

function baseLocal(){
  const desde = Math.max(corte(), inicioHoy()), v = sales.filter(s => s.sucursal===cfg.suc && !s.anulada && s.ts > desde);
  const porMedio = {efectivo:0, postnet:0, transf:0, qrnacion:0, ctacte:0}; v.forEach(s => pagosDe(s).forEach(x => porMedio[x.m] = (porMedio[x.m] || 0) + x.monto));   // v3.67: cada parte a su medio
  const sube = v.reduce((a,s) => a + s.items.filter(i => i.cat==="SUBE").reduce((x,i)=>x+subt(i),0), 0);
  return {desde, ventas:v.length, porMedio, sube, gastos: gastosCajaLocal(), cobros: cobrosLocal(desde), pcs:[], origen:"solo esta PC"};
}
async function baseSistema(){   // pide a la planilla los totales de la sucursal; si falla, usa esta PC
  if(cfg.url){
    await flush();
    try{
      const r = await api("turno", cerrandoPend ? rangoPend() : {sucursal:cfg.suc, hoy:inicioHoy(), pc:cfg.pc||""});
      if(cerrandoPend) r.hasta = rangoPend().hasta;
      if(r.error) throw 0;
      if(r.ultimoCierre > (cfg.cierreRemoto||0)){ cfg.cierreRemoto = r.ultimoCierre; guardar("cfg", cfg); }
      return {...r, cobros: r.cobros || cobrosLocal(r.desde), gastos: r.gastos != null ? r.gastos : gastosCajaLocal(), control: controlEnvios(r), origen: queue.length ? "planilla (esta PC con envíos pendientes)" : "planilla"};
    }catch(e){}
  }
  if(cerrandoPend){ toast("Sin conexión: las ventas de días anteriores se cierran cuando vuelva internet"); cerrandoPend = false; setTimeout(() => showTab("venta"), 0); }
  return baseLocal();
}
/* compara las ventas de esta PC con las que tiene la planilla; las que faltan se vuelven a mandar */
function controlEnvios(r){
  if(!Array.isArray(r.idsPc)) return null;                 // script viejo: no se puede controlar
  const remotos = new Set(r.idsPc), pend = new Set(queue.map(o => o.id));
  const locales = sales.filter(s => s.sucursal===cfg.suc && (s.pc||"")===(cfg.pc||"") && s.ts > r.desde && (!r.hasta || s.ts <= r.hasta));
  const faltan = locales.filter(s => !remotos.has(s.id) && !pend.has(s.id));
  faltan.forEach(s => { queue.push({tipo:"venta", id:s.id}); if(s.anulada) queue.push({tipo:"anulacion", id:s.id}); });
  if(faltan.length){ guardar("queue", queue); flush(); }
  return {total: locales.length, faltan: faltan.length};
}
function renderControl(b){
  const c = b.control, el = $("#cControl");
  if(DEMO){ el.className = "pill warn"; el.textContent = "🎓 Demo: en la caja real acá se controla que todas las ventas hayan llegado a la planilla"; }
  else if(b.origen === "solo esta PC"){ el.className = "pill warn"; el.textContent = "Sin conexión: no se pudo controlar que las ventas hayan llegado a la planilla"; }
  else if(!c){ el.className = "pill"; el.textContent = "Control de envíos: actualizá el script para usarlo"; }
  else if(c.faltan){ el.className = "pill warn"; el.textContent = `${c.faltan} venta${c.faltan>1?"s":""} de esta PC no habían llegado a la planilla: se reenviaron. Tocá "Comparar" de nuevo en un minuto.`; }
  else { el.className = "pill ok"; el.textContent = `Las ${c.total} ventas de esta PC están en la planilla`; }
}
function renderPcs(b){
  const ahora = Date.now();
  const chips = (b.pcs||[]).map(p => {
    const min = Math.round((ahora - p.ts)/60000), mal = p.pendientes > 0 || min > MIN_SIN_SEÑAL;
    return `<span class="pill ${mal?"warn":"ok"}">${p.pc ? "PC "+esc(p.pc) : "Caja"} · ${esc(p.cajero)} · ${p.pendientes>0 ? p.pendientes+" sin enviar" : "al día"}${min > MIN_SIN_SEÑAL ? " · sin señal hace "+min+" min" : ""}</span>`;
  }).join("");
  $("#cPcs").innerHTML = chips;
}
async function renderCierre(){
  if(esperas.length) toast(`⏸ Hay ${esperas.length} venta${esperas.length > 1 ? "s" : ""} en espera sin cobrar: no entran en el cierre. Cobralas o vacialas antes de cerrar.`, 7000);
  if(!cerrandoPend && !DEMO){                                        // primero se cierran las ventas que quedaron de otro día (si no, el cierre de hoy da 0)
    await buscarPendiente(false);
    if(pend){ cerrandoPend = true; $("#cPend").hidden = false; toast("🌙 Primero cerrá las ventas que quedaron de otro día", 6000); }
  }
  if(cerrandoPend && pend) $("#cPendTxt").innerHTML = `🌙 <b>Primero cerrá las ventas que quedaron sin cierre:</b> ${esc(pendTxt(pend))}. Contá toda la caja.`;
  $("#cTurno").textContent = "Buscando ventas…";
  base = await baseSistema();
  $("#cTurno").textContent = base.hasta && base.ultima ? `ventas del ${fechaAR(ymd(new Date(base.ultima)))} · ${base.ventas}` : `desde ${hm(new Date(base.desde))} · ${base.ventas} ventas`;
  renderPcs(base); renderControl(base);
  $("#cGastos").value = base.gastos ? money(base.gastos) : "";
  const gt = gastosTurno().filter(g => !g.anulado), gc = gt.filter(g => g.origen === "caja"), gr = gt.filter(g => g.origen === "reserva");
  $("#cGastosInfo").innerHTML = (gc.length ? `💸 Gastos de caja: ${gc.map(g => `${esc(g.concepto)} ${money(g.monto)}`).join(" · ")}. ` : "Los gastos se anotan con 💸 Gasto (F9) y se suman solos. ")
    + (gr.length ? `Reserva (no entra en el cierre): ${money(gr.reduce((a,g) => a + g.monto, 0))}. ` : "") + `<button class="link" id="cGastoAdd" type="button" style="display:inline;padding:0">＋ Anotar gasto</button>`;
  if(!$("#cFondo").value && cfg.fondoSig) $("#cFondo").value = money(cfg.fondoSig);   // cambio de turno: el fondo que quedó
  const u = cierres.filter(c => c.sucursal===cfg.suc).sort((a,b) => b.hasta-a.hasta)[0];
  $("#cUltimo").innerHTML = u ? `Cierre anterior en esta PC: ${fechaAR(u.fecha)} ${hm(new Date(u.hasta))} · ${esc(u.cajero)} · <button class="btn sm" id="bReimp">👁 Ver cierre anterior</button> <button class="btn sm" id="bRecop">Copiar</button>` : "";
}
$("#cGastosInfo").addEventListener("click", e => { if(e.target.id === "cGastoAdd") abrirGasto(); });
$("#cUltimo").addEventListener("click", e => {
  const u = cierres.filter(c => c.sucursal===cfg.suc).sort((a,b) => b.hasta-a.hasta)[0]; if(!u) return;
  if(e.target.id==="bReimp") verCierreAnterior(u);
  if(e.target.id==="bRecop") copiar(cierreTexto(u), "Cierre copiado");
});
function cobrosLocal(desde){   // pagos de cuenta corriente recibidos en esta sucursal desde el último cierre
  const c = {efectivo:0, postnet:0, transf:0};
  pagosCC.filter(x => x.sucursal===cfg.suc && !x.anulado && x.mov !== "Ajuste" && x.ts > desde).forEach(x => c[x.medio] += x.monto);   // los ajustes no son plata
  return c;
}
function armarCierre(){
  const ahora = new Date(), sis = {efectivo:0, postnet:0, transf:0, qrnacion:0, ctacte:0, ...base.porMedio}, cob = {efectivo:0, postnet:0, transf:0, ...(base.cobros || {})};
  const fondo = toNum($("#cFondo").value), gastos = toNum($("#cGastos").value);
  const efeContado = contarEfectivo(), esperado = fondo + sis.efectivo + cob.efectivo - gastos;
  const lote = null;   // v3.91 (5x): el lote ya no se anota; el encargado controla Payway venta por venta en el panel
  const billetes = BILLETES.filter(b => toNum($("#b"+b).value)).map(b => `${b}x${toNum($("#b"+b).value)}`).join(" ") + (toNum($("#bOtros").value) ? ` otros:${toNum($("#bOtros").value)}` : "");
  return {
    id: "C-"+cfg.suc.slice(0,3)+(cfg.pc||"")+"-"+ahora.getTime().toString(36), fecha: base.hasta && base.ultima ? ymd(new Date(base.ultima)) : ymd(ahora), desde: base.desde, hasta: base.hasta || ahora.getTime(),
    sucursal: cfg.suc, cajero: cfg.turno.cajero, ventas: base.ventas, totalVentas: sis.efectivo+sis.postnet+sis.transf+sis.qrnacion+sis.ctacte, ctacte: sis.ctacte, cobros: cob,
    fondo, gastos, retiro: Math.max(0, efeContado - fondo), sube: base.sube || 0,
    efectivo: {sistema: sis.efectivo, esperado, contado: efeContado, dif: efeContado - esperado},
    postnet:  {sistema: sis.postnet + cob.postnet, lote, dif: null},   // no se compara acá: el lote no incluye el QR pagado con transferencia (se controla en el panel)
    transf:   {sistema: sis.transf + cob.transf},
    qrnacion: {sistema: sis.qrnacion},   // v3.96: aparte de Payway; lo controla el encargado
    billetes, comparaciones, difInicial, obs: (base.hasta ? `Ventas después del cierre (cobró ${(base.cajeros || []).join(" y ")}; contó ${cfg.turno.cajero} el ${fechaAR(ymd(ahora))}). ` : "") + $("#cObs").value.trim(), origen: base.origen
  };
}
const qrN = c => (c.qrnacion && c.qrnacion.sistema) || 0;   // v3.96 (los cierres viejos no lo tienen)
const difTxt = d => d==null ? "sin controlar" : Math.round(d)===0 ? "OK" : (d>0 ? "sobra " : "falta ") + money(Math.abs(d));
const difCls = d => d==null ? "dif-nc" : Math.round(d)===0 ? "dif-ok" : "dif-mal";
function bloquearConteo(on){ [...CIN, ...BILLETES.map(b=>"#b"+b), "#bOtros"].forEach(s => $(s).readOnly = on); $("#bComparar").disabled = on; }
function renderResultado(){
  const c = armarCierre();
  const fila = (n, sis, cont, d) => `<tr><td>${n}</td><td class="r">${money(sis)}</td><td class="r">${cont==null?"—":money(cont)}</td><td class="r ${difCls(d)}">${difTxt(d)}</td></tr>`;
  $("#tCierre").innerHTML = `<tr><th>Medio</th><th class="r">Sistema</th><th class="r">Contado</th><th class="r">Diferencia</th></tr>` +
    fila("Efectivo", c.efectivo.esperado, c.efectivo.contado, c.efectivo.dif) +
    `<tr><td>Postnet / QR</td><td class="r">${money(c.postnet.sistema)}</td><td class="r">—</td><td class="r dif-nc">lo controla el encargado</td></tr>` +
    `<tr><td>Transferencia</td><td class="r">${money(c.transf.sistema)}</td><td class="r">—</td><td class="r dif-nc">lo controla el encargado</td></tr>` +
    (qrN(c) ? `<tr><td>QR Nación</td><td class="r">${money(qrN(c))}</td><td class="r">—</td><td class="r dif-nc">lo controla el encargado</td></tr>` : "") +
    (c.ctacte ? `<tr><td>Cuenta corriente (queda debiendo)</td><td class="r">${money(c.ctacte)}</td><td class="r">—</td><td class="r dif-nc">no entra plata</td></tr>` : "") +
    `<tr><td><b>Ventas del turno</b></td><td class="r"><b>${money(c.totalVentas)}</b></td><td class="r">${c.ventas} ventas</td><td></td></tr>`;
  const cuadra = Math.round(c.efectivo.dif)===0 && (c.postnet.dif==null || Math.round(c.postnet.dif)===0);
  $("#cEsperado").textContent = (cuadra ? "🎉 Todo cuadra. " : "") + `Efectivo esperado = fondo ${money(c.fondo)} + ventas en efectivo ${money(c.efectivo.sistema)} − gastos ${money(c.gastos)}. A retirar: ${money(c.retiro)} (queda el fondo de ${money(c.fondo)}).` + (c.sube ? ` SUBE vendido en el turno: ${money(c.sube)}.` : "") + cobrosTxt(c) + descTurnoTxt();
  const o = $("#cOrigen"); o.textContent = c.origen==="planilla" ? "Todas las PC" : c.origen==="solo esta PC" ? "Sin conexión: solo esta PC" : "Esta PC tiene envíos pendientes";
  o.className = "pill " + (c.origen==="planilla" ? "ok" : "warn");
}
/* Enter pasa al campo siguiente, como en Excel: fondo → billetes → monedas → Comparar (v3.91: sin lote) */
const ORDEN_CIERRE = ["#cFondo", ...BILLETES.map(b => "#b"+b), "#bOtros"];
ORDEN_CIERRE.forEach((sel, i) => $(sel).addEventListener("keydown", e => {
  if(e.key !== "Enter") return; e.preventDefault();
  const sig = ORDEN_CIERRE[i+1];
  if(sig){ $(sig).focus(); $(sig).select(); } else $("#bComparar").click();
}));
$("#bComparar").onclick = async () => {
  $("#bComparar").disabled = true; $("#bComparar").textContent = "Buscando ventas de todas las PC…";
  base = await baseSistema(); renderPcs(base); renderControl(base);
  $("#cTurno").textContent = base.hasta && base.ultima ? `ventas del ${fechaAR(ymd(new Date(base.ultima)))} · ${base.ventas}` : `desde ${hm(new Date(base.desde))} · ${base.ventas} ventas`;
  $("#bComparar").textContent = "Comparar con el sistema";
  comparaciones++; if(comparaciones === 1) difInicial = Math.round(armarCierre().efectivo.dif);   // queda la diferencia del primer conteo
  bloquearConteo(true); $("#cResultado").hidden = false; renderResultado();
  $("#cLoteBox").hidden = !((base.porMedio || {}).postnet > 0); $("#cLoteBox").classList.remove("falta");   // v3.96: solo si hubo Postnet / QR
};
$("#bCorregir").onclick = () => { bloquearConteo(false); $("#cResultado").hidden = true; $("#cFondo").focus(); };
/* El ticket del cierre sale SOLO al confirmar: no existe un ticket de una caja sin cerrar (incidente 17/10). Reimprimir: "Último cierre" abajo. */
function faltaLote(){   // v3.96: sin cierre de lote, Payway no paga las tarjetas
  if($("#cLoteBox").hidden || $("#cLote").checked) return false;
  $("#cLoteBox").classList.add("falta"); toast("💳 Primero hacé el cierre de lote en el posnet y marcá la casilla", 5000); $("#cLote").focus(); return true;
}
$("#cLote").onchange = () => $("#cLoteBox").classList.remove("falta");
$("#bConfCierre").onclick = e => faltaLote() || dobleToque(e.currentTarget, !cerrandoPend && base && base.ventas === 0 ? "⚠️ No hay ventas en este turno: tocá de nuevo solo si es correcto" : "Tocá de nuevo para cerrar la caja", () => {
  const c = armarCierre();
  cierres.push(c); guardar("cierres", cierres); encolar("cierre", c.id);
  imprimir(cierreHTML(c), "Cierre " + c.sucursal);
  [...CIN, ...BILLETES.map(b=>"#b"+b), "#bOtros", "#cObs"].forEach(s => $(s).value = ""); $("#cLote").checked = false;
  $("#tBilletes").dispatchEvent(new Event("input"));
  comparaciones = 0; difInicial = null; bloquearConteo(false); $("#cResultado").hidden = true;
  if(cerrandoPend){                                                   // cierre de ventas viejas: el turno de hoy sigue abierto
    cfg.fondoSig = c.fondo; guardar("cfg", cfg); cerrandoPend = false; pend = null; base = null; $("#bPend").hidden = true;
    toast("🌙 Listo: esas ventas quedaron cerradas. Seguís con tu turno."); showTab("venta"); return;
  }
  cfg.turno = null; cfg.fondoSig = c.fondo; guardar("cfg", cfg);   // el cierre termina el turno; el fondo queda para el próximo
  toast("Cierre guardado" + (cfg.url ? " y enviado a la planilla" : ""));
  preguntarSalidas(abrirApertura);   // v3.85: cerrar la caja no es fichar la salida
});
function cierreTexto(c){
  return [
    `CIERRE DE CAJA · ${c.sucursal}`,
    `${fechaAR(c.fecha)} · ${hm(new Date(c.desde))} a ${hm(new Date(c.hasta))} · Cajero: ${c.cajero}`,
    `Ventas: ${c.ventas} · Total: ${money(c.totalVentas)} · Datos: ${c.origen}`, "",
    `EFECTIVO`, `  Fondo ${money(c.fondo)} + ventas ${money(c.efectivo.sistema)} − gastos ${money(c.gastos)}`,
    `  Esperado ${money(c.efectivo.esperado)} · Contado ${money(c.efectivo.contado)} · ${difTxt(c.efectivo.dif).toUpperCase()}`,
    `  RETIRO ${money(c.retiro)}` + (c.sube ? ` · SUBE ${money(c.sube)}` : ""),
    `POSTNET / QR`, `  Sistema ${money(c.postnet.sistema)} (lo controla el encargado)`,
    `TRANSFERENCIAS  ${money(c.transf.sistema)} (las controla el encargado)`,
    qrN(c) ? `QR NACIÓN  ${money(qrN(c))} (lo controla el encargado)` : "",
    c.ctacte ? `CUENTA CORRIENTE  ${money(c.ctacte)} (queda debiendo)` : "",
    cobrosTxt(c).trim(),
    c.billetes ? `BILLETES  ${c.billetes}` : "", c.obs ? `Obs: ${c.obs}` : ""
  ].filter(Boolean).join("\n");
}
/* v3.52: el cierre anterior primero se VE (con aviso rojo) y recién ahí se imprime, marcado "REIMPRESIÓN" (pasó que imprimieran el de ayer como si fuera el de hoy) */
function verCierreAnterior(c){
  tkId = null; $("#tkWa").hidden = true;
  $("#tkBody").innerHTML = `<div class="tk-aviso">⚠️ Este es el cierre ANTERIOR (${fechaAR(c.fecha)} ${hm(new Date(c.hasta))} · ${esc(c.cajero)}), no el de hoy. Imprimilo solo si lo necesitás de nuevo.</div>` + cierreHTML(c, true);
  $("#tkPrint").onclick = () => { imprimir(cierreHTML(c, true), "Reimpresión cierre " + c.sucursal); cerrarTicket(); };
  $("#tkPrint").textContent = "🖨️ Imprimir reimpresión";
  $("#tkOverlay").hidden = false; $("#tkClose").focus();   // el foco en Cerrar: Enter no imprime sin querer
}
function cierreHTML(c, reimp){
  const l = (a,b) => `<div class="tk-l"><span>${a}</span><span>${b}</span></div>`;
  return `<div class="tk">${reimp ? `<div style="text-align:center;font-weight:800;letter-spacing:.2em;border:2px dashed #000;padding:4px;margin-bottom:6px">REIMPRESIÓN</div>` : ""}<div class="tk-h"><b>Cierre de caja</b><small>${esc(NEGOCIO)} · ${esc(c.sucursal)}</small></div>
    <div class="tk-m"><span>${fechaAR(c.fecha)} ${hm(new Date(c.desde))}–${hm(new Date(c.hasta))}</span><span>${esc(c.cajero)}</span></div>
    <div style="border:2px solid #000;text-align:center;padding:6px;margin:6px 0;font-size:20px;font-weight:800">RETIRO ${money(c.retiro)}</div>
    <div class="tk-i">${l("Ventas", c.ventas)}${l("Total vendido", money(c.totalVentas))}${l("Datos", esc(c.origen))}
    <div class="tk-s">Efectivo</div>${l("Fondo inicial", money(c.fondo))}${l("Ventas efectivo", money(c.efectivo.sistema))}${l("Gastos", "− "+money(c.gastos))}
    ${l("Esperado", money(c.efectivo.esperado))}${l("Contado", money(c.efectivo.contado))}${l("<b>Diferencia</b>", "<b>"+difTxt(c.efectivo.dif)+"</b>")}${l("<b>Retiro</b>", "<b>"+money(c.retiro)+"</b>")}${c.sube ? l("SUBE vendido", money(c.sube)) : ""}
    ${c.billetes ? `<div class="tk-l"><span style="font-size:10px">${esc(c.billetes)}</span></div>` : ""}
    <div class="tk-s">Postnet / QR</div>${l("Sistema", money(c.postnet.sistema))}${l("Control", "encargado")}
    <div class="tk-s">Transferencias</div>${l("Sistema", money(c.transf.sistema))}${l("Control", "encargado")}
    ${qrN(c) ? `<div class="tk-s">QR Nación</div>${l("Sistema", money(qrN(c)))}${l("Control", "encargado")}` : ""}
    ${c.ctacte ? l("Cuenta corriente (debe)", money(c.ctacte)) : ""}${c.cobros && (c.cobros.efectivo + c.cobros.postnet + c.cobros.transf) ? l("Cobros cta. cte.", money(c.cobros.efectivo + c.cobros.postnet + c.cobros.transf)) : ""}
    ${c.obs ? `<div class="tk-s">Observaciones</div><div>${esc(c.obs)}</div>` : ""}</div>
    <div class="tk-f">Firma cajero: ____________________</div></div>`;
}

