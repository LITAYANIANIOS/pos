/* CAJA · DA BOX · reloj.js (v3.89) · 17b · 🕰️ reloj fichador y 👥 cuenta del equipo
   Se carga desde caja-rapida.html / caja-beta.html en orden: nucleo → venta → ticket → barra → presupuestos → copias → cierre → conexion → reloj → arranque.
   Todo comparte el mismo ámbito (antes era un solo bloque adentro del HTML). */
"use strict";
/* =====================================================================
   17b. 🕰️ RELOJ FICHADOR Y 👥 CUENTA DEL EQUIPO (v3.85 · 5u tanda 2 · script v3.66 + fichaje.gs v1.1)
   Reloj: registro, no control (sin PIN). Se ficha tocando la tarjeta (o número + Enter). Va por la cola como todo:
   sin internet queda en la PC y la planilla usa la hora de la PC (marcada "hora PC").
   · Para abrir el turno tiene que haber alguien adentro: "¿Quién atiende?" muestra solo a los que ficharon.
   · Cerrar la caja no es fichar la salida: al cerrar, cada uno elige "Sale ahora" o "Se queda". A los que se quedan,
     la caja les pregunta "¿Seguís ahí?" cada 10 min (Configuración); sin respuesta en 15 min, salida automática
     a la hora del último "Sigo".
   · Si alguien quedó adentro de un día anterior, al abrir se pregunta a qué hora se fue (salida "declarada").
   Equipo (Empleados → Cta cte = SI, lo manda el script en "equipo"): 30 % en todo menos SUBE (también fotocopias y
   kiosco), resmas al costo × 1,3 (el script manda solo el precio de empleado, nunca el costo), con cualquier medio.
   A cuenta: sin SUBE y con tope (pasarlo pide el PIN del encargado). En el listado de cta. cte. van al final y sin
   saldo a la vista: el saldo se ve al entrar a la cuenta, y el titular lo ve en su tarjeta ("Mi cuenta").
   ===================================================================== */
const FICH = {cada:10, margen:15};                     // los pisa lo que mande la planilla (Configuración → Reloj)
let fich = leer("fich", {adentro:{}, otras:[], quedan:{}, srv:0});
let fichadas = leer("fichadas", []).filter(f => Date.now() - f.ts < 4*864e5 || queue.some(o => o.tipo === "fichada" && o.id === f.id));
let fichNoDisp = false;                                // el script contestó que no conoce el reloj (anterior a v3.66): se abre el turno como antes
function kP(n){ return norm(String(n || "").trim()); }
function sucF(){ return cfg.suc || aSuc || ""; }
function relojActivo(){ return !fichNoDisp && empleados().length > 0; }
function relojOv(){ return ["#reloj","#saleOv","#ayerOv","#seguis","#eqTope"].some(s => { const x = $(s); return x && !x.hidden; }); }
function adentro(suc){ suc = suc || sucF();
  return empleados().filter(e => { const a = fich.adentro[kP(e.nombre)]; return a && a.suc === suc; }).map(e => ({...fich.adentro[kP(e.nombre)], persona:e.nombre})); }
function renderRelojBtn(){ try{ const b = $("#relN"); if(!b) return; const n = relojActivo() ? adentro().length : 0; b.hidden = !n; b.textContent = n; $("#bReloj").hidden = fichNoDisp; }catch(e){} }   // try: renderMeta puede llamarla antes de que cargue esta sección

function fichar(persona, mov, clase, ts){
  const suc = sucF(); if(!suc) return null;
  ts = ts || Date.now();
  const pc = cfg.pc || aPc || "", f = {id:`FI-${suc.slice(0,3)}${pc}-${ts.toString(36)}${Math.random().toString(36).slice(2,5)}`, persona, sucursal:suc, pc, mov, clase:clase || "normal", ts};
  fichadas.push(f); guardar("fichadas", fichadas); encolar("fichada", f.id);
  const k = kP(persona);
  if(mov === "entra") fich.adentro[k] = {suc, desde:ts};
  else { delete fich.adentro[k]; delete fich.quedan[k]; }
  guardar("fich", fich); renderRelojBtn();
  return f;
}
/* quién está adentro según la planilla (todas las PC de la sucursal) + lo de esta PC que todavía no llegó */
async function cargarAbiertas(){
  const suc = sucF(); if(DEMO || !cfg.url || !suc) return;
  try{
    const r = await api("fich-abiertas", {sucursal:suc});
    if(!r || !Array.isArray(r.abiertas)){ if(r && /desconocida/i.test(r.error || "")){ fichNoDisp = true; renderRelojBtn(); if(!$("#apertura").hidden) renderApertura(); } return; }
    fichNoDisp = false;
    if(+r.cada > 0) FICH.cada = +r.cada; if(+r.margen > 0) FICH.margen = +r.margen;
    const nuevo = {};
    r.abiertas.forEach(a => { nuevo[kP(a.persona)] = {suc, desde:+a.desde || Date.now()}; });
    fichadas.filter(f => f.sucursal === suc && queue.some(o => o.tipo === "fichada" && o.id === f.id)).sort((a,b) => a.ts - b.ts)
      .forEach(f => { const k = kP(f.persona); if(f.mov === "entra") nuevo[k] = {suc, desde:f.ts}; else delete nuevo[k]; });
    fich.adentro = nuevo; fich.otras = (r.otras || []).map(o => ({persona:o.persona, sucursal:o.sucursal}));
    Object.keys(fich.quedan).forEach(k => { if(!nuevo[k]) delete fich.quedan[k]; });
    fich.srv = Date.now(); guardar("fich", fich); renderRelojBtn();
    if(!$("#apertura").hidden) renderApertura();
    if(!$("#reloj").hidden) renderReloj();
  }catch(e){}
}

/* ---------- el reloj ---------- */
let rlModo = "turno", rlPide = null, rlPideT = 0, rlSello = null, rlSelloT = null;
function abrirReloj(modo){
  if(!relojActivo()){ toast(fichNoDisp ? "El reloj necesita el script v3.66 en la planilla" : "La lista del equipo aparece cuando la caja se conecta a la planilla"); return; }
  if(!sucF()){ toast("Primero elegí la sucursal"); return; }
  rlModo = modo || "turno"; rlPide = null; $("#rlMsg").textContent = ""; $("#rlNum").value = ""; $("#rlHora").textContent = hm(new Date());
  renderReloj(); $("#reloj").hidden = false; setTimeout(() => $("#rlNum").focus(), 30);
  cargarAbiertas();
}
function cerrarReloj(){
  $("#reloj").hidden = true; rlPide = null; cerrarElige();
  if(!$("#apertura").hidden){ renderApertura(); setTimeout(() => ($("#aEmp button[aria-pressed=true]") ? $("#bAbrir") : $("#aEmp button") || $("#aReloj")).focus(), 30); }
  else if(turnoAbierto()) focusQ();
  setTimeout(revisarAyer, 200);
}
function renderReloj(){
  const suc = sucF(), ad = {}, otras = {};
  adentro(suc).forEach(a => ad[kP(a.persona)] = a);
  (fich.otras || []).forEach(o => otras[kP(o.persona)] = o.sucursal);
  const pc = cfg.pc || aPc; $("#rlSuc").textContent = SUC_LBL(suc) + (pc ? " · PC " + pc : "");
  $("#rlAviso").hidden = !(rlModo === "porton" && !Object.keys(ad).length);
  $("#rlRack").innerHTML = empleados().map((e, i) => { const k = kP(e.nombre), a = ad[k], o = !a && otras[k];
    return `<button class="rl-card${a ? " in" : ""}${o ? " otra" : ""}${rlPide === k ? " pide" : ""}" data-n="${esc(e.nombre)}" type="button" aria-pressed="${!!a}">`
      + `<span class="n">${i + 1}</span><span class="av56">${avatarDe(e.nombre)}</span><b>${esc(e.nombre)}</b>`
      + `<small>${a ? (a.desde < inicioHoy() ? "adentro desde ayer" : "entró " + hm(new Date(a.desde))) : o ? "está en " + esc(SUC_LBL(o)) : "afuera"}</small>`
      + `${rlSello && rlSello.k === k ? `<span class="rl-sello">${rlSello.t}</span>` : ""}</button>`; }).join("");
  if(!$("#reloj").hidden && !$("#reloj").contains(document.activeElement)) $("#rlNum").focus();   // el cursor no se pierde al redibujar
}
function sello(k, t){ rlSello = {k, t}; renderReloj(); clearTimeout(rlSelloT); rlSelloT = setTimeout(() => { rlSello = null; if(!$("#reloj").hidden) renderReloj(); }, 1600); }
const FICH_PAUSA = 2 * 60000;                          // v3.86: después de fichar, esa tarjeta no acepta otro cambio por 2 min (toques por error)
function tocarTarjeta(nombre){
  const k = kP(nombre), a = fich.adentro[k] && fich.adentro[k].suc === sucF(), h = hm(new Date());
  const ult = fichadas.filter(f => kP(f.persona) === k).reduce((m, f) => Math.max(m, f.ts), 0);
  if(ult && Date.now() - ult < FICH_PAUSA && Date.now() >= ult){
    rlPide = null; renderReloj();
    $("#rlMsg").textContent = `⏳ ${nombre} ya fichó a las ${hm(new Date(ult))}. Para que no haya toques por error, la tarjeta se puede volver a tocar en ${Math.ceil((FICH_PAUSA - (Date.now() - ult)) / 60000)} min.`;
    return; }
  if(!a){
    const o = (fich.otras || []).find(x => kP(x.persona) === k);
    rlPide = null; fichar(nombre, "entra"); sello(k, "ENTRÓ " + h);
    if(o) fich.otras = fich.otras.filter(x => kP(x.persona) !== k);                          // v3.88: 🔀 la planilla cierra solo el turno de allá (traslado)
    $("#rlMsg").textContent = `¡Hola, ${nombre}! Entrada ${h}` + (o ? ` · venís de ${SUC_LBL(o.sucursal)}: tu turno allá se cerró a esta hora` : "");
    if(rlModo === "porton" && !$("#apertura").hidden){ aEmp = nombre; setTimeout(() => { if(!$("#reloj").hidden) cerrarReloj(); }, 1200); }
    return;
  }
  const desde = fich.adentro[k].desde;
  if(desde < inicioHoy()){ rlPide = null; preguntarSalida(nombre, desde, "ayer"); return; }       // v3.87: quedó adentro de otro día → hora de esa salida + entrada ahora
  if(Date.now() - desde >= RL_CORTE){ rlPide = null; elegirSalida(nombre, desde); return; }       // v3.87: horario cortado: ¿se va o vuelve del corte?
  if(rlPide !== k || Date.now() - rlPideT > 4000){                // la salida se confirma: un toque de más no te saca
    rlPide = k; rlPideT = Date.now(); $("#rlMsg").textContent = `¿${nombre} se va? Tocá de nuevo (o Enter) para fichar la salida.`; renderReloj(); return; }
  rlPide = null; fichar(nombre, "sale"); sello(k, "SALIÓ " + h);
  $("#rlMsg").textContent = `¡Chau, ${nombre}! Salida ${h}`;
  if(cfg.turno && kP(cfg.turno.cajero) === k) toast(`${nombre}: fichaste la salida. Si sigue atendiendo otra persona, tocá "Cambiar cajero"`, 6000);
}
/* v3.87 · horario cortado: si alguien está adentro hace más de 4 h y toca su tarjeta, elige "Me voy ahora" o "Vuelvo del corte"
   (se olvidó de fichar al mediodía: se pide la hora aproximada de esa salida y queda fichada la entrada de ahora) */
const RL_CORTE = 4 * 3600000;
let rlElige = null;
function elegirSalida(nombre, desde){
  rlElige = nombre;
  $("#rlEligeTxt").textContent = `${nombre}: entraste a las ${hm(new Date(desde))}.`;
  $("#rlElige").hidden = false; $("#rlMsg").textContent = ""; setTimeout(() => $("#rlEligeSale").focus(), 30);
}
function cerrarElige(){ rlElige = null; $("#rlElige").hidden = true; }
$("#rlElige").addEventListener("click", e => { const b = e.target.closest("button[data-e]"); if(!b || !rlElige) return;
  const n = rlElige, k = kP(n), desde = (fich.adentro[k] || {}).desde; cerrarElige();
  if(b.dataset.e === "no"){ $("#rlMsg").textContent = ""; $("#rlNum").focus(); return; }
  if(b.dataset.e === "sale"){ fichar(n, "sale"); sello(k, "SALIÓ " + hm(new Date())); $("#rlMsg").textContent = `¡Chau, ${n}! Salida ${hm(new Date())}`;
    if(cfg.turno && kP(cfg.turno.cajero) === k) toast(`${n}: fichaste la salida. Si sigue atendiendo otra persona, tocá "Cambiar cajero"`, 6000); return; }
  if(desde) preguntarSalida(n, desde, "corte");
});
/* salida que no se fichó (de ayer o del mediodía) + la entrada de ahora */
function preguntarSalida(nombre, desde, modo){
  const d = new Date(desde);
  ayP = {persona:nombre, desde, modo, salteado:(ayP && ayP.salteado) || {}};
  $("#ayTit").textContent = modo === "corte" ? `🔁 ¿A qué hora te fuiste al mediodía, ${nombre}?` : `🕰️ ¿A qué hora te fuiste, ${nombre}?`;
  $("#ayTxt").textContent = (modo === "corte" ? `Entraste a las ${hm(d)} y no fichaste la salida del corte.` : `Entraste el ${fechaAR(ymd(d))} a las ${hm(d)} y no fichaste la salida.`)
    + " Poné la hora aproximada: la entrada de ahora queda fichada.";
  $("#ayHora").value = ""; $("#ayErr").hidden = true; $("#ayDespues").textContent = "Cancelar"; $("#ayerOv").hidden = false; setTimeout(() => $("#ayHora").focus(), 30);
}
$("#bReloj").onclick = () => abrirReloj("turno");
$("#aReloj").onclick = () => abrirReloj("porton");
$("#rlListo").onclick = cerrarReloj;
$("#rlRack").addEventListener("click", e => { const b = e.target.closest(".rl-card"); if(b) tocarTarjeta(b.dataset.n); });
document.addEventListener("keydown", e => {   // en captura: anda aunque el cursor haya quedado afuera (al redibujar las tarjetas)
  if($("#reloj").hidden || !$("#ayerOv").hidden) return;
  e.stopPropagation();
  if(e.key === "Escape"){ e.preventDefault(); if(rlElige){ cerrarElige(); $("#rlNum").focus(); return; } cerrarReloj(); return; }
  if(/^\d$/.test(e.key) && e.target.id !== "rlNum"){ e.preventDefault(); const n = $("#rlNum"); n.value = (n.value + e.key).slice(-2); n.focus(); return; }
  if(e.key === "Enter" && e.target.id !== "rlNum"){ if(e.target.closest && e.target.closest(".rl-card, #rlListo, #rlElige")) return; e.preventDefault(); $("#rlNum").focus(); }
  if(e.key === "Enter" && (e.target.id === "rlNum" || document.activeElement === $("#rlNum"))){
    e.preventDefault(); const v = $("#rlNum").value.trim(); $("#rlNum").value = "";
    if(!v){ if(rlPide){ const p = empleados().find(x => kP(x.nombre) === rlPide); if(p) tocarTarjeta(p.nombre); } return; }
    const p = empleados()[+v - 1];
    if(!p){ $("#rlMsg").textContent = `No hay tarjeta ${v}.`; return; }
    tocarTarjeta(p.nombre);
  }
}, true);
setInterval(() => { if(!$("#reloj").hidden) $("#rlHora").textContent = hm(new Date()); }, 1000);

/* ---------- portón al abrir el turno + salida de ayer sin fichar ---------- */
async function portonApertura(){
  if(!relojActivo() || !aSuc) return;
  await cargarAbiertas();
  if($("#apertura").hidden || !$("#reloj").hidden || !relojActivo()) return;
  if(!adentro(aSuc).length) abrirReloj("porton"); else revisarAyer();
}
let ayP = null;
function revisarAyer(){
  if(!relojActivo() || !$("#ayerOv").hidden || !$("#reloj").hidden || !$("#saleOv").hidden) return;
  const x = adentro().find(a => a.desde < inicioHoy() && !fich.quedan[kP(a.persona)] && !(ayP && ayP.salteado && ayP.salteado[kP(a.persona)]));
  if(!x) return;
  const d = new Date(x.desde), c = cierres.filter(c => c.sucursal === sucF() && c.hasta && ymd(new Date(c.hasta)) === ymd(d)).pop();
  ayP = {...x, modo:"apertura", salteado:(ayP && ayP.salteado) || {}};
  $("#ayTit").textContent = `🕰️ ¿A qué hora se fue ${x.persona}?`;
  $("#ayTxt").textContent = `Entró el ${fechaAR(ymd(d))} a las ${hm(d)} y no fichó la salida. Poné la hora aproximada de ese día.`;
  $("#ayHora").value = c ? hm(new Date(c.hasta)) : ""; $("#ayErr").hidden = true; $("#ayerOv").hidden = false; setTimeout(() => $("#ayHora").focus(), 30);
}
$("#ayOk").onclick = () => {
  const m = /^(\d{1,2}):(\d{2})$/.exec($("#ayHora").value), err = t => { $("#ayErr").textContent = t; $("#ayErr").hidden = false; };
  if(!m || !ayP) return err("Poné la hora (por ejemplo 20:30).");
  const d = new Date(ayP.desde); d.setHours(+m[1], +m[2], 0, 0);
  if(d.getTime() <= ayP.desde) return err(`Tiene que ser después de las ${hm(new Date(ayP.desde))}.`);
  if(d.getTime() >= Date.now()) return err("Esa hora todavía no pasó.");
  fichar(ayP.persona, "sale", "declarada", d.getTime()); $("#ayerOv").hidden = true; $("#ayDespues").textContent = "Más tarde";
  if(ayP.modo === "corte" || ayP.modo === "ayer"){                         // v3.87: tocó su tarjeta al volver → entrada de ahora
    const n = ayP.persona; ayP = {salteado:ayP.salteado}; fichar(n, "entra"); sello(kP(n), "ENTRÓ " + hm(new Date()));
    $("#rlMsg").textContent = `¡Hola, ${n}! Salida ${hm(d)} guardada y entrada ${hm(new Date())}`; $("#rlNum").focus(); return; }
  toast(`🕰️ Salida de ${ayP.persona} guardada (${hm(d)})`);
  if(!$("#apertura").hidden) renderApertura();
  setTimeout(revisarAyer, 200);
};
$("#ayDespues").onclick = () => { const desdeReloj = ayP && (ayP.modo === "corte" || ayP.modo === "ayer"); $("#ayDespues").textContent = "Más tarde"; $("#ayerOv").hidden = true;
  if(desdeReloj){ ayP = {salteado:ayP.salteado}; $("#rlMsg").textContent = "No se fichó nada."; $("#rlNum").focus(); return; }
  if(ayP) ayP.salteado[kP(ayP.persona)] = 1; setTimeout(revisarAyer, 200); };
$("#ayerOv").addEventListener("keydown", e => { e.stopPropagation(); if(e.key === "Enter"){ e.preventDefault(); $("#ayOk").click(); } if(e.key === "Escape"){ e.preventDefault(); $("#ayDespues").click(); } });

/* ---------- al cerrar la caja: Sale ahora / Se queda ---------- */
let saleSel = {}, saleTras = null;
async function preguntarSalidas(despues){
  if(relojActivo() && cfg.url && !DEMO) await cargarAbiertas();   // v3.88: si alguien se fue a otra sucursal, ya no aparece
  const l = relojActivo() ? adentro() : [];
  if(!l.length){ despues(); return; }
  saleSel = {}; saleTras = despues;
  $("#saleLista").innerHTML = l.map(a => `<div class="sale-fila" data-n="${esc(a.persona)}"><span><span class="av32">${avatarDe(a.persona)}</span><b>${esc(a.persona)}</b><small>entró ${hm(new Date(a.desde))}</small></span>`
    + `<span class="seg"><button type="button" data-v="sale" aria-pressed="false">🚪 Sale ahora</button><button type="button" data-v="queda" aria-pressed="false">⏳ Se queda</button></span></div>`).join("");
  $("#saleErr").hidden = true; $("#saleOv").hidden = false; setTimeout(() => { const b = $("#saleLista button"); if(b) b.focus(); }, 30);
}
$("#saleLista").addEventListener("click", e => { const b = e.target.closest("button[data-v]"); if(!b) return; const f = b.closest(".sale-fila");
  saleSel[f.dataset.n] = b.dataset.v; f.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); $("#saleErr").hidden = true; });
$("#saleOk").onclick = () => {
  const filas = [...document.querySelectorAll("#saleLista .sale-fila")], falta = filas.filter(f => !saleSel[f.dataset.n]);
  if(falta.length){ $("#saleErr").textContent = `Falta elegir para ${falta.map(f => f.dataset.n).join(" y ")}.`; $("#saleErr").hidden = false; return; }
  const ahora = Date.now(), quedan = [];
  filas.forEach(f => { const n = f.dataset.n; if(saleSel[n] === "sale") fichar(n, "sale", "normal", ahora); else { fich.quedan[kP(n)] = {persona:n, sigo:ahora, preg:0}; quedan.push(n); } });
  guardar("fich", fich); $("#saleOv").hidden = true;
  if(quedan.length) toast(`⏳ ${quedan.join(" y ")}: la caja les va a preguntar cada ${FICH.cada} min si siguen. Al irse, fichen la salida en 🕰️`, 7000);
  const t = saleTras; saleTras = null; if(t) t();
};
$("#saleOv").addEventListener("keydown", e => { e.stopPropagation(); if(e.key === "Enter" && !e.target.closest(".seg")){ e.preventDefault(); $("#saleOk").click(); } });

/* ---------- "¿Seguís ahí?" a los que se quedaron ---------- */
let sgP = null;
function revisarQuedan(){
  const ahora = Date.now();
  Object.entries(fich.quedan).forEach(([k, q]) => {
    if(!fich.adentro[k] || q.sigo < inicioHoy()){ delete fich.quedan[k]; return; }   // de otro día: lo resuelve "¿a qué hora se fue?"
    if(q.preg && ahora - q.preg >= FICH.margen * 60000){                            // no contestó: salida automática a la hora del último "Sigo"
      fichar(q.persona, "sale", "automatica", q.sigo);
      if(sgP === k){ $("#seguis").hidden = true; sgP = null; }
      toast(`🕰️ ${q.persona} no contestó: salida automática a las ${hm(new Date(q.sigo))}`, 7000);
    }
  });
  guardar("fich", fich);
  if(sgP || !$("#saleOv").hidden) return;
  const k = Object.keys(fich.quedan).find(x => !fich.quedan[x].preg && ahora - fich.quedan[x].sigo >= FICH.cada * 60000);
  if(!k) return;
  const q = fich.quedan[k]; q.preg = ahora; sgP = k; guardar("fich", fich);
  $("#sgTit").textContent = `¿Seguís ahí, ${q.persona}?`;
  $("#sgTxt").textContent = `La caja ya se cerró. Si te vas, tocá "Me voy" y queda fichada la salida. Si nadie contesta en ${FICH.margen} min, la salida queda a las ${hm(new Date(q.sigo))}.`;
  $("#seguis").hidden = false; setTimeout(() => $("#sgSigo").focus(), 30);
}
$("#sgSigo").onclick = () => { const q = fich.quedan[sgP]; if(q){ q.sigo = Date.now(); q.preg = 0; guardar("fich", fich); toast(`👍 Sigue ${q.persona}`); } $("#seguis").hidden = true; sgP = null; };
$("#sgMeVoy").onclick = () => { const q = fich.quedan[sgP]; if(q){ fichar(q.persona, "sale"); toast(`🚪 ¡Chau, ${q.persona}! Salida ${hm(new Date())}`); } $("#seguis").hidden = true; sgP = null; };
$("#seguis").addEventListener("keydown", e => { e.stopPropagation(); if(e.key === "Enter" && e.target.id !== "sgMeVoy"){ e.preventDefault(); $("#sgSigo").click(); } });
setInterval(revisarQuedan, 30000);

/* ---------- 👥 cuenta del equipo ---------- */
function EQ(){ return cat && cat.equipo && Array.isArray(cat.equipo.personas) ? cat.equipo : null; }
function esEq(n){ const e = EQ(); return !!(e && n && e.personas.some(p => kP(p) === kP(n))); }
function ES_SUBE(l){ return /^SUBE$/i.test(String(l.cat || "").trim()); }
/* 30 % sobre el precio de lista en todo (también copias y kiosco) menos SUBE; si un combo ya baja más, queda el combo.
   Resmas: el precio de empleado que manda el script (costo × 1,3); sin costo cargado, el tope de siempre (15 %) */
function descEquipo(){
  const e = EQ(); if(!e) return 0; const pct = +e.pct || 30;
  return r10(cart.reduce((a, l) => {
    if(ES_SENA(l) || l.pd || ES_SUBE(l)) return a;
    const s = subt(l), lista = l.cant * l.precio;
    if(String(l.cat || "").trim().toUpperCase() === "RESMAS"){ const pe = +((e.resmas || {})[l.cod]); return a + (pe > 0 ? Math.max(0, s - l.cant * pe) : descLinea(l, pct)); }
    const p = /kiosco/i.test(l.cat || "") ? Math.min(pct, e.kiosco != null && +e.kiosco >= 0 ? +e.kiosco : 10) : pct;   // v3.87: kiosco como mucho 10 % (margen chico; Configuración → "Empleados: kiosco %")
    return a + Math.max(0, s - lista * (1 - p / 100));
  }, 0));
}
function elegirEquipoDesc(n){ const e = EQ(); if(!e) return; descCli = {tipo:"empleado", pct:+e.pct || 30, motivo:n}; descOn = true; }
function cliEquipo(q){   // "👤 Cliente / otro": el equipo va al final, en verde azulado
  const e = EQ(); if(!e) return; const l = e.personas.filter(n => !q || norm(n).includes(q)); if(!l.length) return;
  const ul = $("#cliList"); ul.querySelectorAll("button[data-n]").forEach(b => { if(esEq(b.dataset.n)) b.closest("li").remove(); });   // v3.86: si también está en Clientes, va como equipo
  if(ul.querySelector("li.note") || !ul.querySelector("li")) ul.innerHTML = "";
  ul.insertAdjacentHTML("beforeend", `<li class="eq-sep">👥 Equipo · ${+e.pct || 30} % en todo (menos SUBE)</li>` + l.map(n =>
    `<li><button data-eq="${esc(n)}" aria-pressed="${!!(descCli && descCli.tipo === "empleado" && descCli.motivo === n)}" type="button"><span class="eq-n">${esc(n)}</span><b>${+e.pct || 30}%</b></button></li>`).join(""));
}
$("#cliList").addEventListener("click", e => { const b = e.target.closest("button[data-eq]"); if(!b) return; elegirEquipoDesc(b.dataset.eq); cerrarClientes(); updVuelto(); });
let eqTopeOk = "", etKey = "";
function abrirTopeEq(nom, nuevo, tope, tot){
  etKey = nom + "|" + tot;
  $("#etTxt").textContent = `Con esta compra, ${nom} queda debiendo ${money(nuevo)} y el tope es ${money(tope)}. Para pasarlo hace falta el PIN del encargado.`;
  $("#etPin").value = ""; $("#etErr").hidden = true; $("#eqTope").hidden = false; setTimeout(() => $("#etPin").focus(), 30);
}
$("#etOk").onclick = async () => {
  const pin = $("#etPin").value.trim(), err = m => { $("#etErr").textContent = m; $("#etErr").hidden = false; };
  if(!pin) return err("Falta el PIN del encargado.");
  $("#etOk").textContent = "Verificando…";
  try{
    const ok = DEMO ? pin === "1234" : !!(cfg.url && (await api("autorizar", {pin})).ok);
    if(!ok) return err(DEMO ? "En la demo el PIN es 1234." : cfg.url ? "PIN incorrecto (después de 5 errores se bloquea 10 minutos)." : "Sin conexión con la planilla no se puede autorizar.");
    $("#eqTope").hidden = true; eqTopeOk = etKey; confirmar(); eqTopeOk = "";
  }catch(e){ err("No se pudo verificar el PIN: revisá la conexión."); }
  finally{ $("#etOk").innerHTML = "Autorizar <kbd>Enter</kbd>"; }
};
$("#etNo").onclick = () => { $("#eqTope").hidden = true; };
$("#eqTope").addEventListener("keydown", e => { e.stopPropagation(); if(e.key === "Enter"){ e.preventDefault(); $("#etOk").click(); } if(e.key === "Escape"){ e.preventDefault(); $("#etNo").click(); } });
renderRelojBtn();
setTimeout(cargarAbiertas, 2500); setInterval(cargarAbiertas, 10 * 60000);

