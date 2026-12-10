/* CAJA · DA BOX · conexion.js (v3.89) · 15–17 · conexión con la planilla, encabezado y avisos, ajustes
   Se carga desde caja-rapida.html / caja-beta.html en orden: nucleo → venta → ticket → barra → presupuestos → copias → cierre → conexion → reloj → arranque.
   Todo comparte el mismo ámbito (antes era un solo bloque adentro del HTML). */
"use strict";
/* =====================================================================
   15. CONEXIÓN CON LA PLANILLA (Google Apps Script)
   Envío: la cola guarda solo {tipo,id}; el contenido se arma al enviar.
   Lectura: catálogo y totales del turno.
   ===================================================================== */
/* Google puede tardar en "despertar" el script: se espera hasta 45 s y se reintenta una vez */
const ERR_CONEXION = {
  tiempo:   "⏳ La planilla tardó en responder. Probá de nuevo en un momento.",
  clave:    "🔑 Clave incorrecta: tiene que ser igual a la del script.",
  url:      "🔗 Esa URL no responde. Puede ser una implementación archivada o vieja: copiá la URL de la implementación activa.",
  internet: "📡 Esta PC no tiene internet."
};
/* ✏️ lápiz de "cargando": aparece si la espera pasa de 0,4 s. Las consultas automáticas (cada minuto) no lo muestran */
const API_VISIBLE = new Set(["turno", "ctacte", "autorizar", "ventaItems", "faltantesSuc"]);
const FRASES_LAPIZ = ["Afilando lápices…", "Hablando con la planilla…", "Buscando en el cajón…", "Contando clips…", "Ordenando las biromes…", "Pegando con plasticola…", "Pasando en limpio…", "Sacando punta…"];
let lapizN = 0, lapizT = null, lapizF = null;
function lapiz(on){
  lapizN = Math.max(0, lapizN + (on ? 1 : -1));
  if(lapizN && !lapizT && $("#lapiz").hidden) lapizT = setTimeout(() => { lapizT = null; if(!lapizN) return; let k = Math.floor(Math.random() * FRASES_LAPIZ.length);
    $("#lapizTxt").textContent = FRASES_LAPIZ[k]; $("#lapiz").hidden = false;
    lapizF = setInterval(() => { k = (k + 1) % FRASES_LAPIZ.length; $("#lapizTxt").textContent = FRASES_LAPIZ[k]; }, 2200); }, 400);
  if(!lapizN){ clearTimeout(lapizT); lapizT = null; clearInterval(lapizF); $("#lapiz").hidden = true; }
}
async function api(accion, params={}, intento=1){
  if(DEMO) throw {tipo:"demo"};
  const vis = API_VISIBLE.has(accion) || params._vis; if(params._vis){ params = {...params}; delete params._vis; }
  if(vis && intento === 1){ lapiz(true); try{ return await api(accion, params, 1.5); } finally{ lapiz(false); } }
  if(intento === 1.5) intento = 1;
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 45000);
  try{                                                                         // v3.55: POST, con la clave y el PIN en el cuerpo (no quedan en historiales ni registros)
    const r = await fetch(cfg.url, {method:"POST", headers:{"Content-Type":"text/plain;charset=utf-8"}, body:JSON.stringify({accion, clave:cfg.clave, ...params}), signal:ctl.signal});
    if(!r.ok) throw {tipo:"url"};
    const txt = (await r.text()).trim(); if(txt === "clave incorrecta") throw {tipo:"clave"};
    let j; try{ j = JSON.parse(txt); }catch(e){ throw {tipo:"url"}; }
    if(j && j.error === "clave incorrecta") throw {tipo:"clave"};
    return j;
  }catch(e){
    const err = e && e.tipo ? e : {tipo: e && e.name === "AbortError" ? "tiempo" : navigator.onLine === false ? "internet" : "url"};
    if(intento === 1 && (err.tipo === "tiempo" || err.tipo === "url") && navigator.onLine !== false) return api(accion, params, 2);
    throw err;
  }finally{ clearTimeout(t); }
}
/* v3.44 · ENVÍO CONFIRMADO: la planilla contesta "ok" y recién ahí se saca de la cola. Si contesta otra cosa (error, planilla ocupada,
   clave mal) o no contesta, queda en la PC y se reintenta cada minuto. La planilla no duplica (reconoce cada cosa por su ID).
   Red de seguridad: si el navegador no deja leer la respuesta 3 veces seguidas (pero la planilla sí responde a las consultas),
   vuelve al envío sin confirmar de antes y lo avisa en Ajustes.
   v3.76 (caso Moreno 17/11): ese modo quedaba pegado hasta recargar y sacaba cosas de la cola sin confirmar. Ahora:
   · salta solo si las 3 fallas seguidas abarcan 2 minutos o más (un bache de Google/red no alcanza)
   · dura 15 minutos y después vuelve a probar el envío confirmado (si anda, sigue confirmado)
   · lo que se mandó sin confirmar queda anotado en la PC ("dudosos", 3 días) y, al volver el modo confirmado, se manda de nuevo
     confirmado: la planilla reconoce cada cosa por su ID y no la duplica */
const SINCONF_MIN = 15, SINCONF_DETECTA = 2 * 60000;
let corsFallas = 0, corsDesde = 0, sinConfHasta = 0, ultimoErrorEnvio = "";
const sinConfirmar = () => Date.now() < sinConfHasta;
let dudosos = leer("dudosos", []).filter(o => Date.now() - (o.ts || 0) < 3 * 864e5);
async function post(body){
  if(DEMO) throw new Error("demo");
  const datos = JSON.stringify({...body, clave: cfg.clave}), H = {"Content-Type":"text/plain;charset=utf-8"};
  if(sinConfirmar()){ await fetch(cfg.url, {method:"POST", mode:"no-cors", headers:H, body:datos}); return "sin confirmar"; }
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 45000);
  try{
    const r = await fetch(cfg.url, {method:"POST", headers:H, body:datos, signal:ctl.signal});
    const txt = (await r.text()).trim(); corsFallas = 0; corsDesde = 0;
    if(txt === "ok" || /^\{\s*"ok"\s*:\s*true/.test(txt)){ ultimoErrorEnvio = ""; return "ok"; }
    if(txt === "clave incorrecta"){ claveMal = true; throw {tipo:"clave"}; }
    ultimoErrorEnvio = /<html/i.test(txt) ? "la planilla dio un error" : txt.slice(0, 120);
    throw {tipo:"planilla", msg: ultimoErrorEnvio};
  }catch(e){
    if(e instanceof TypeError && navigator.onLine !== false){
      if(!corsFallas++) corsDesde = Date.now();
      if(corsFallas >= 3 && Date.now() - corsDesde >= SINCONF_DETECTA){                    // v3.76: no por un bache
        try{ await api("ping"); sinConfHasta = Date.now() + SINCONF_MIN * 60000; corsFallas = 0; corsDesde = 0;
          ultimoErrorEnvio = `no se pudo confirmar: se envía sin confirmar ${SINCONF_MIN} min y se vuelve a probar`; }catch(x){}
      }
    }
    throw e;
  }finally{ clearTimeout(t); }
}
function encolar(tipo, id, extra){ if(DEMO) return; queue.push({tipo, id, ...(extra || {})}); guardar("queue", queue); flush(); }
function payload(op){
  if(op.tipo==="venta"){ const s=sales.find(x=>x.id===op.id); return s && {...s, tipo:"venta", medio: s.pagos ? "Mixto" : medioL(s.medio), pagos: pagosTxt(s)}; }   // v3.67
  if(op.tipo==="anulacion"){ const s = sales.find(x=>x.id===op.id) || {}; return {tipo:"anulacion", id:op.id, cajero: op.cajero || s.anulPor || "", ts: op.ts || s.anulTs || 0}; }   // v3.56: quién y cuándo (S2)
  if(op.tipo==="medio"){ const s=sales.find(x=>x.id===op.id); return s && {tipo:"medio", id:s.id, medio: medioL(s.medio), cambio: s.cambio || ""}; }
  if(op.tipo==="cierre"){ const c=cierres.find(x=>x.id===op.id); return c && {...c, tipo:"cierre"}; }
  if(op.tipo==="pagoCC"){ const x=pagosCC.find(y=>y.id===op.id); return x && {...x, tipo:"pagoCC"}; }
  if(op.tipo==="pagoCCAnul") return {tipo:"pagoCCAnul", id:op.id};
  if(op.tipo==="ccFactura"){ const f = ccFact[op.id]; return f && {tipo:"ccFactura", id:op.id, factura:f.factura, fecha:f.fecha}; }
  if(op.tipo==="cliente"){ const c=((cat && cat.clientes) || []).find(y=>y.id===op.id); return c && {tipo:"cliente", nombre:c.nombre, cuit:c.cuit||"", tel:c.tel||"", sucursal:cfg.suc, cajero:cfg.turno ? cfg.turno.cajero : ""}; }
  if(op.tipo==="error"){ const x=errores.find(y=>y.id===op.id); return x && {...x, tipo:"error"}; }
  if(op.tipo==="gasto"){ const g=gastos.find(x=>x.id===op.id); return g && {...g, tipo:"gasto"}; }
  if(op.tipo==="gastoAnul") return {tipo:"gastoAnul", id:op.id};
  if(op.tipo==="faltante"){ const f=faltantes.find(x=>x.id===op.id); return f && {...f, tipo:"faltante"}; }
  if(op.tipo==="presupuesto"){ const x = presus.find(y => y.id === op.id); if(!x) return; const o = prOpciones(x), t = k => (o.find(z => z.k === k) || {}).total || "";   // v3.60
    return {tipo:"presupuesto", id:x.id, creado:x.creado, mod:x.mod, sucursal:x.suc || cfg.suc, cajero:x.cajero || (cfg.turno ? cfg.turno.cajero : ""), cliente:x.cliente, tel:x.tel || "",
            escuela:x.escuela || "", sala:x.sala || "", n:+x.n || 1, nota:x.nota, plant:x.plant || "", grupo:x.grupo || "", lista:o[0].total, efe:t("efe"), tra:t("tra"),
            descEfe:x.descEfe, descTra:x.descTra, vence:x.vence || "", vendido:x.vendido || 0, items:x.items,
            estado:x.estado || "", retira:x.retira || "", sena:x.sena ? x.sena.monto : "", senaMedio:x.sena ? MEDIO_TXT[x.sena.medio] || x.sena.medio : "",
            senaTs:x.sena ? x.sena.ts : "", senaVenta:x.sena ? x.sena.venta : "", armado:x.armado || null, avisos:x.avisos || [], dir:x.dir || ""}; }   // v3.66 · v3.78 · v3.80
  if(op.tipo==="plantilla"){ const p = plants.items.find(y => y.id === op.id); return p && {...p, tipo:"plantilla"}; }
  if(op.tipo==="faltanteEstado"){ const x=flEst[op.id]; return x && {tipo:"faltanteEstado", ids:op.id, estado:x.estado, sucursal:cfg.suc, quien:cfg.turno ? cfg.turno.cajero : ""}; }
  if(op.tipo==="ccModificar"){ const m=ccMods.find(x=>x.modId===op.id); return m && {...m, tipo:"ccModificar"}; }
  if(op.tipo==="fichada"){ const f=fichadas.find(x=>x.id===op.id); return f && {tipo:"fichada", id:f.id, persona:f.persona, sucursal:f.sucursal, pc:f.pc, mov:f.mov, clase:f.clase, ts:f.ts}; }   // v3.85 · fichaje.gs v1.1
}
/* antes de enviar se confirma que la clave sigue siendo la del script: si no, lo pendiente se queda en la PC */
const VERIFICAR_CADA = 5*60000;
async function claveOk(){
  if(!claveMal && Date.now() - verificada < VERIFICAR_CADA) return true;
  try{ await api("ping"); claveMal = false; verificada = Date.now(); return true; }   // un script viejo responde "acción desconocida": la clave igual es correcta
  catch(e){ if(e && e.tipo === "clave") claveMal = true; return false; }
}
let flushing = false;
async function flush(){
  if(bloqueada || flushing || !cfg.url || !queue.length){ renderMeta(); return; }
  flushing = true;
  if(!(await claveOk())){ flushing = false; renderMeta(); return; }
  if(!sinConfirmar() && dudosos.length){                                                    // v3.76: lo mandado sin confirmar, otra vez y confirmado
    const ya = new Set(queue.map(o => o.tipo + "|" + o.id));
    dudosos.forEach(o => { if(!ya.has(o.tipo + "|" + o.id)){ const {ts, ...op} = o; queue.push(op); } });
    dudosos = []; guardar("dudosos", dudosos); guardar("queue", queue);
  }
  while(queue.length){
    const body = payload(queue[0]);
    if(!body){ queue.shift(); continue; }
    try{ const r = await post(body); const op = queue.shift(); guardar("queue", queue);
      if(r === "sin confirmar"){ dudosos.push({...op, ts: Date.now()}); dudosos = dudosos.slice(-1000); guardar("dudosos", dudosos); } }
    catch(e){ break; }
  }
  flushing = false; renderMeta(); enviarEstado();
  if(!$("#tab-ventas").hidden) renderVentas();
}
function enviarEstado(){   // avisa a la planilla quién está en esta PC y cuánto le falta enviar
  if(bloqueada || claveMal || !cfg.url || !turnoAbierto()) return;
  post({tipo:"estado", sucursal:cfg.suc, pc:cfg.pc||"", cajero:cfg.turno.cajero, turnoDesde:cfg.turno.desde, pendientes:queue.length}).catch(()=>{});
}

/* =====================================================================
   16. ENCABEZADO Y AVISOS
   ===================================================================== */
function renderMeta(){
  const caj = cfg.turno ? cfg.turno.cajero : "—";
  $("#wAv").innerHTML = cfg.turno ? avatarDe(caj) : ""; $("#wCaj").textContent = caj;
  $("#wSuc").textContent = cfg.suc ? `${SUC_LBL(cfg.suc)}${cfg.pc ? " · PC "+cfg.pc : ""}${cfg.turno ? " · desde "+hm(new Date(cfg.turno.desde)) : ""}` : "";
  { const n = cfg.turno && cfg.turno.cajero, ok = !!n && esEq(n); $("#wCC").hidden = !ok; if(ok) $("#wCC").textContent = `👛 Mi cuenta: ${money(saldoCC(n))}`; }   // v3.85: solo el titular, en su tarjeta
  renderRelojBtn();
  $("#hoy").textContent = new Date().toLocaleDateString("es-AR",{weekday:"long",day:"numeric",month:"long"}).replace(/^./, c => c.toUpperCase());
  const ms = $("#mSync");
  $("#demoBar").hidden = !DEMO; $("#pruebaBar").hidden = !PRUEBA; $("#betaBar").hidden = !BETA; $("#betaVer").textContent = VERSION.split(" ").pop();   // v3.52: la beta dice qué versión es $("#bNota").hidden = !turnoAbierto();
  if(DEMO){ ms.className="pill warn"; ms.textContent="🎓 Demo"; }
  else if(espacioLleno){ ms.className="pill bad"; ms.textContent="Navegador lleno"; }
  else if(claveMal){ ms.className="pill bad"; ms.textContent="🔑 Clave incorrecta"; }
  else if(!cfg.url){ ms.className="pill warn"; ms.textContent="Sin planilla"; }
  else if(queue.length){ ms.className="pill warn"; ms.textContent=queue.length+" sin enviar"; ms.title = ultimoErrorEnvio ? "Último intento: " + ultimoErrorEnvio + ". Se reintenta cada minuto." : ""; }
  else { ms.className="pill ok"; ms.textContent="Planilla al día"; }
  const av = [];
  if(!LS && !DEMO) av.push("Este navegador no guarda datos: es solo para probar.");
  if(claveMal) av.push("🔑 La clave de la planilla cambió: las ventas se siguen guardando en esta PC pero no se envían. Avisá al encargado (Ajustes → Conexión).");
  if(queue.length >= 5 && ultimoErrorEnvio && !claveMal) av.push(`⚠ Hay ${queue.length} cosas sin enviar (${ultimoErrorEnvio}). Quedan guardadas en esta PC y se reintenta cada minuto.`);
  if(sinConfirmar()) av.push(`ℹ️ La planilla no confirma los envíos: se mandan sin confirmar y en unos minutos se vuelve a probar${dudosos.length ? ` (${dudosos.length} se van a reenviar confirmados)` : ""}. Si sigue así toda la tarde, avisá al encargado.`);
  if(!cat) av.push("Catálogo de PRUEBA: falta conectar la planilla (Ajustes → Conexión).");
  else if(Date.now() - cat.fecha > 864e5) av.push(`Catálogo guardado del ${new Date(cat.fecha).toLocaleDateString("es-AR")}: sin conexión con la planilla, los precios pueden estar viejos.`);
  $("#aviso").hidden = !av.length; $("#aviso").textContent = av.join(" ");
}

/* =====================================================================
   17. AJUSTES
   ===================================================================== */
$("#ver").textContent = VERSION;
function aplicarTema(t){
  if(t==="claro") document.documentElement.dataset.theme="light";
  else if(t==="oscuro") document.documentElement.dataset.theme="dark";
  else delete document.documentElement.dataset.theme;
  try{ LS && LS.setItem("caja.tema", t); }catch(e){}
  document.querySelectorAll("#segTema button").forEach(b => b.setAttribute("aria-pressed", b.dataset.t === t));
}
aplicarTema((LS && LS.getItem("caja.tema")) || "auto");
$("#segTema").addEventListener("click", e => { const b=e.target.closest("button"); if(b) aplicarTema(b.dataset.t); });
function renderAjustes(){
  $("#sUrl").value=cfg.url; $("#sClave").value=cfg.clave;
  $("#syncMsg").textContent = queue.length ? `${queue.length} envíos pendientes.` : "No hay nada pendiente de enviar.";
  const kb = LS ? Math.round(Object.keys(LS).filter(k=>k.startsWith("caja.")).reduce((a,k)=>a+(LS.getItem(k)||"").length,0)/1024) : 0;
  $("#datosInfo").textContent = `Recordatorios: ${((cat && cat.avisos) || []).length} en la planilla, ${avisosHoy().length} para hoy · ${cfg.suc || "—"}${cfg.pc ? " · PC "+cfg.pc : ""} · catálogo: ${cat ? cat.items.length+" productos" : "de prueba"} · script ${cat && cat.version ? "v"+cat.version : "viejo o sin conectar"} · descuentos: ${descTxt()} · ${sales.length} ventas y ${cierres.length} cierres guardados (${DIAS_GUARDADO} días) · ${kb} KB de ~5000 KB.`;
}
$("#bSave").onclick = async () => {
  if(DEMO){ toast("🎓 En la demo no se conecta la planilla"); return; }
  const url = $("#sUrl").value.trim();
  if(url && !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)){ toast("La URL no parece de Apps Script (…/exec)"); return; }
  cfg.url = url; cfg.clave = $("#sClave").value.trim(); guardar("cfg", cfg);
  if(!url){ renderMeta(); renderAjustes(); return; }
  $("#syncMsg").textContent = "Probando conexión… (puede tardar hasta un minuto)";
  try{
    const r = await api("catalogo", {_vis:1});
    if(r.error){ $("#syncMsg").textContent = "La planilla respondió: "+r.error; return; }
    cat = catDe(r); guardar("catalog", cat); indexCatalog(); renderAvisos(); renderLinks();
    claveMal = false; verificada = Date.now();
    $("#syncMsg").textContent = `✓ Conectado. Catálogo: ${r.items.length} productos · ${(r.empleados||[]).length} empleados · ${(r.links||[]).length} links · ` +
      (r.version ? `script v${r.version} · descuentos: ${descTxt()}.` : `⚠ la planilla responde con un script VIEJO: en Apps Script → Implementar → Administrar implementaciones → ✏️ (la de esta misma URL) → Versión: Nueva versión.`);
    cat.version = r.version || ""; guardar("catalog", cat); flush(); renderMeta();
  }catch(e){ if(e && e.tipo === "clave"){ claveMal = true; renderMeta(); } $("#syncMsg").textContent = ERR_CONEXION[e && e.tipo] || "No se pudo conectar."; }
};
$("#bSync").onclick = async () => { await flush(); renderAjustes(); };
/* reenviar todo: vuelve a mandar ventas, anulaciones, cambios de medio, cierres y faltantes guardados en esta PC.
   La planilla reconoce cada cosa por su ID, así que lo que ya estaba no se duplica. */
$("#bReenviar").onclick = e => {
  if(DEMO){ toast("🎓 En la demo no se envía nada"); return; }
  if(!cfg.url){ toast("Primero conectá la planilla"); return; }
  dobleToque(e.currentTarget, "Tocá de nuevo para reenviar todo", () => {
    const ya = new Set(queue.map(o => o.tipo + "|" + o.id)), n0 = queue.length;
    const sumar = (tipo, id) => { if(!ya.has(tipo + "|" + id)){ queue.push({tipo, id}); ya.add(tipo + "|" + id); } };
    sales.forEach(s => sumar("venta", s.id));
    sales.forEach(s => { if(s.anulada) sumar("anulacion", s.id); if(s.cambio) sumar("medio", s.id); });
    cierres.forEach(c => sumar("cierre", c.id));
    faltantes.forEach(f => sumar("faltante", f.id));
    ccMods.forEach(m => sumar("ccModificar", m.modId));
    Object.keys(flEst).forEach(k => sumar("faltanteEstado", k));
    errores.forEach(x => sumar("error", x.id));
    pagosCC.forEach(x => { sumar("pagoCC", x.id); if(x.anulado) sumar("pagoCCAnul", x.id); });
    ((cat && cat.clientes) || []).forEach(c => { if(c.id) sumar("cliente", c.id); });   // clientes creados en esta PC
    gastos.forEach(g => { sumar("gasto", g.id); if(g.anulado) sumar("gastoAnul", g.id); });
    fichadas.forEach(f => sumar("fichada", f.id));   // v3.85
    verificada = 0; guardar("queue", queue); renderAjustes(); flush();
    toast(`🔁 ${queue.length - n0} envíos en camino. Dejá la caja abierta unos minutos.`, 5000);
  });
};
$("#bWipe").onclick = e => {
  if(queue.length){ toast(`Hay ${queue.length} envíos pendientes: primero enviá`); return; }
  dobleToque(e.currentTarget, "Tocá de nuevo para borrar", () => {
    sales=[]; cierres=[]; ultimaId=null; guardar("sales", sales); guardar("cierres", cierres); renderAjustes(); renderCart(); toast("Ventas de esta PC borradas");
  });
};

