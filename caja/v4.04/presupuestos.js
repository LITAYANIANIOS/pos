/* CAJA · DA BOX · presupuestos.js (v3.92 · v3.90 · v3.89) · 12e · presupuestos y listas escolares
   Se carga desde caja-rapida.html / caja-beta.html en orden: nucleo → venta → ticket → barra → presupuestos → copias → cierre → conexion → reloj → arranque.
   Todo comparte el mismo ámbito (antes era un solo bloque adentro del HTML). */
"use strict";
/* =====================================================================
   12e. PRESUPUESTOS (listas escolares, pedidos)
   Se arma con el mismo buscador de la venta. Se guarda en esta PC (últimos 80) y en la planilla (hoja Presupuestos, v3.60).
   v3.60: teléfono, escuela, sala, ×N listas iguales · 📚 plantillas por escuela + sala (hoja Plantillas listas) · buscar en todas las sucursales.
   Sale como imagen, texto para WhatsApp o impreso, y pasa a la venta con un botón.
   ===================================================================== */
const PRESU_MAX = 80;
let presus = leer("presus", []), pr = null, pFound = [], pSel = 0, prSeg = "";           // v3.74 · prSeg: el que se dejó al salir (↩ Seguir)
const cfgDesc = () => (cat && cat.config) || {};      // descuentos por defecto: hoja Configuración de la planilla
let plants = leer("plantillas", {t:0, items:[]}), prRem = [], prSyncT = null, cliSug = null;
const RETIRA = ["FALCON","NACION","MORENO","SOMISA"];                                      // v3.66: dónde retira el cliente
const MEDIO_TXT = {sin:"🤝 sin seña", efectivo:"Efectivo", postnet:"Postnet / QR", transf:"Transferencia", qrnacion:"QR Nación", ctacte:"Cta. cte.", mixto:"Dos medios"};
const armTxt = x => x.armado ? (x.armado.ok ? "✅ armado" : `⚠️ armado con ${prFaltan(x).length} faltante${prFaltan(x).length === 1 ? "" : "s"}`) : "";   // v3.78
const EST = {"":"📝 Presupuestado", "Señado":"💰 Señado", "Pagado":"💳 Pagada, sin entregar", "Entregado":"✅ Entregado", "No aceptó":"❌ No aceptó"};   // v3.60 · v3.65: cliSug
const prNuevo = () => ({id:"P-"+Date.now().toString(36), creado:Date.now(), mod:Date.now(), cliente:"", nota:"", vence:"", items:[], vendido:0,
  tel:"", escuela:"", sala:"", n:1, plant:"", grupo:"", suc:cfg.suc || "", cajero:cfg.turno ? cfg.turno.cajero : "",
  retira: RETIRA.includes(cfg.suc) ? cfg.suc : "FALCON", estado:"", sena:null,                                       // v3.66
  descEfe: +cfgDesc().descEfe || 0, descTra: +cfgDesc().descTra || 0,
  });   // v3.92: lo nuevo arranca siempre como lista (el común se elige a mano)
/* v3.90 · 📝 PRESUPUESTO COMÚN (particulares, no listas escolares): tipo "comun" + plant "COMUN" (así viaja con el script de siempre y el panel lo deja
   fuera de 📚 Listas). Usa los descuentos de la CAJA (efectivo, transferencia, monto, cantidad, cliente con % de la hoja Clientes), vale 10 días, sin seña */
const esComun = x => !!x && (x.tipo === "comun" || x.plant === "COMUN") && !String(x.escuela || "").trim();   // v3.92: con escuela es lista
const COMUN_DIAS = 10;
const prVenceDef = () => ymd(new Date(Date.now() + COMUN_DIAS * 864e5));
const prCliDesc = x => { const n = norm(String(x.cliente || "").trim()); if(!n) return null;
  const c = ((cat && cat.clientes) || []).find(c => c.pct > 0 && norm(c.nombre) === n); return c ? {pct:c.pct, nombre:c.nombre, tipo:c.tipo} : null; };
function prDescCaja(x, m){                                   // lo mismo que haría el cobro con estos productos (sin redondeo de efectivo)
  const R = reglas(), el = x.items.filter(l => !SIN_DESC(l)), base = el.reduce((a,l) => a + subt(l), 0), uds = el.reduce((a,l) => a + (+l.cant || 0), 0);
  if(!(base > 0)) return null;
  const c = prCliDesc(x), pcts = [[m === "efectivo" ? escala(R.efectivo, base) : m === "transf" ? escala(R.transferencia, base) : 0, ""],
    [escala(R.monto, base), ""], [escala(R.unidades, uds), ""], [c ? c.pct : 0, c ? c.nombre : ""]];
  return pcts.filter(p => p[0] > 0).map(([pct, cli]) => ({pct, cli, monto: r10(el.reduce((a,l) => a + descLinea(l, pct), 0))}))
    .filter(d => d.monto > 0).sort((a,b) => b.monto - a.monto)[0] || null;
}
/* precios del presupuesto: lista (tarjetas) y, si hay descuento, efectivo y transferencia. Redondeo ↑ como el catálogo */
function prOpciones(x){
  if(esComun(x)){                                                                           // v3.90
    const lista = prTotal(x), de = prDescCaja(x, "efectivo"), dt = prDescCaja(x, "transf"), dp = prDescCaja(x, "postnet");
    const pl = lista - (dp ? dp.monto : 0), ef = de ? lista - de.monto : 0, tr = dt ? lista - dt.monto : 0;
    return [{k:"lista", l: dp ? `Total (−${dp.pct}%)` : de || dt ? "Precio de lista" : "Total", det: dp ? "cualquier medio" : de || dt ? "Tarjeta de crédito o débito" : "", d: dp ? dp.pct : 0, total:pl, medio:"postnet"},
      ...(de && ef < pl ? [{k:"efe", l:`Efectivo (−${de.pct}%)`, det:"", d:de.pct, total: ef - ef % RED_EFE, medio:"efectivo"}] : []),
      ...(dt && tr < pl ? [{k:"tra", l:`Transferencia (−${dt.pct}%)`, det:"", d:dt.pct, total:tr, medio:"transf"}] : [])];
  }
  const lista = Math.round(x.items.reduce((a,l) => a + subt(l), 0) * (+x.n || 1)), e = +x.descEfe || 0, t = +x.descTra || 0;   // v3.60: × listas iguales
  const con = d => Math.ceil(lista * (1 - d/100) / REDONDEO) * REDONDEO;
  return [{k:"lista", l: e||t ? "Precio de lista" : "Total", det: !(e||t) ? "" : t ? "Tarjeta de crédito o débito" : "Tarjeta o transferencia", d:0, total:lista, medio:"postnet"},
          ...(e > 0 ? [{k:"efe", l:`Efectivo (−${e}%)`, det:"", d:e, total:con(e), medio:"efectivo"}] : []),
          ...(t > 0 ? [{k:"tra", l:`Transferencia (−${t}%)`, det:"", d:t, total:con(t), medio:"transf"}] : [])];
}
function renderPrecios(){
  const op = prOpciones(pr), por = k => op.find(o => o.k === k);
  $("#prTot").textContent = money(op[0].total); $("#prTotL").textContent = op[0].l + (op[0].det ? " · " + op[0].det.toLowerCase() : "");
  $("#prEfe").textContent = por("efe") ? money(por("efe").total) : "—";
  $("#prTra").textContent = por("tra") ? money(por("tra").total) : "—";
  if(esComun(pr)){ const ig = op[0].d ? "mismo precio" : "sin descuento";                  // v3.90: el % sale de la caja (no se escribe)
    $("#prDEc").textContent = por("efe") ? `−${por("efe").d}%` : ig; $("#prDTc").textContent = por("tra") ? `−${por("tra").d}%` : ig;
    if(!por("efe") && op[0].d) $("#prEfe").textContent = money(op[0].total); if(!por("tra") && op[0].d) $("#prTra").textContent = money(op[0].total); }
  $("#prVentaBar").innerHTML = `<button class="btn primary" data-pv="lista">🛒 Pasar a la venta<small>· el medio se elige al cobrar</small></button>`; $("#prVentaBar").hidden = !pr.items.length;   // v3.95: una línea, solo con productos   // v3.70
}
const prTotal = x => Math.round(x.items.reduce((a,l) => a + subt(l), 0) * (+x.n || 1));
const prUna = x => Math.round(x.items.reduce((a,l) => a + subt(l), 0));
/* v3.78 · 📦 armado: l.fa = {e:"despues"|"reemp"|"saca", q: unidades que faltan (del total, con las ×N listas)} · l.reemp = agregado como reemplazo */
const FA_TXT = {despues:"⏳ se entrega después", reemp:"🔁 se reemplaza", saca:"➖ se saca"};
const prUds = (x, l) => (+l.cant || 0) * (+x.n || 1);                                      // unidades de la línea en todo el presupuesto
const prEntrega = (x, l) => Math.max(0, prUds(x, l) - (l.fa ? +l.fa.q || 0 : 0));          // lo que se lleva al retirar
const prFaltan = x => x.items.filter(l => l.fa && +l.fa.q > 0);               // v3.60: total de UNA lista
const prVacio = x => !x.items.length && !x.cliente.trim() && !x.nota.trim() && !String(x.tel || "").trim();
/* v3.60: escuela · sala · N listas · nota (para WhatsApp, imagen e impresión) */
const prDet = x => [[x.escuela, x.sala].map(s => String(s || "").trim()).filter(Boolean).join(" · "), (+x.n || 1) > 1 ? `${x.n} listas iguales` : "", String(x.nota || "").trim()].filter(Boolean).join(" · ");
function prGuardar(){                                   // se guarda solo, en cada cambio
  pr.mod = Date.now();
  presus = presus.filter(x => x.id !== pr.id);
  if(!prVacio(pr)) presus.unshift(pr);
  presus = presus.slice(0, PRESU_MAX);
  guardar("presus", presus); renderGuardados(); prSync();
}
/* v3.60: a la planilla, 5 s después del último cambio (por la cola: si no hay internet sale cuando vuelva) */
function prSync(){
  if(DEMO || !pr || prVacio(pr)) return;
  const id = pr.id; clearTimeout(prSyncT);
  const x = pr;
  prSyncT = setTimeout(() => { if(queue.some(q => q.tipo === "presupuesto" && q.id === id)) flush(); else encolar("presupuesto", id); cliLocal(x); }, 5000);   // v3.65: cliLocal
}
function prAbrir(x){
  cliSug = null;                                                                            // v3.65
  pr = x ? JSON.parse(JSON.stringify(x)) : prNuevo();
  $("#prCli").value = pr.cliente; $("#prNota").value = pr.nota; $("#prVence").value = pr.vence;
  $("#prTel").value = pr.tel || ""; $("#prEsc").value = pr.escuela || ""; $("#prSala").value = pr.sala || ""; $("#prN").value = pr.n || 1;
  $("#pq").value = ""; pFound = []; renderPResults(); renderPresu(); $("#pq").focus();
}
/* precios que cambiaron en el catálogo desde que se armó */
function prCambios(){
  return pr.items.map((l,i) => { if(l.libre || l.abierto) return null;
    const p = pool.find(x => x.cod === l.cod && !x._open); return p && p.precio !== l.precio ? {i, precio:p.precio} : null; }).filter(Boolean);
}
function renderPresu(){
  if(!pr) pr = prNuevo();                                                                   // v3.74: ya no retoma el último solo (se ofrece ↩ Seguir)
  if(pr.cliente !== $("#prCli").value && document.activeElement !== $("#prCli")) $("#prCli").value = pr.cliente;
  if(pr.nota !== $("#prNota").value && document.activeElement !== $("#prNota")) $("#prNota").value = pr.nota;
  ["tel","escuela","sala","plant","grupo"].forEach(k => { if(pr[k] == null) pr[k] = ""; }); if(!(+pr.n >= 1)) pr.n = 1;   // v3.60: presupuestos de antes
  [["#prTel","tel"],["#prEsc","escuela"],["#prSala","sala"]].forEach(([id,k]) => { if(document.activeElement !== $(id)) $(id).value = pr[k]; });
  if(document.activeElement !== $("#prN")) $("#prN").value = pr.n;
  if(!RETIRA.includes(pr.retira) && pr.retira !== "ENVIO") pr.retira = RETIRA.includes(pr.suc) ? pr.suc : "FALCON"; if(pr.estado == null) pr.estado = pr.vendido ? "Entregado" : "";   // v3.66: presupuestos de antes
  $("#prRet").value = pr.retira; $("#prDirL").hidden = pr.retira !== "ENVIO";             // v3.80
  if(document.activeElement !== $("#prDir")) $("#prDir").value = pr.dir || "";
  $("#prVence").value = pr.vence; $("#prSinFecha").hidden = !pr.vence;
  if(pr.descEfe == null){ pr.descEfe = +cfgDesc().descEfe || 0; pr.descTra = +cfgDesc().descTra || 0; }   // presupuestos de antes
  if(document.activeElement !== $("#prDE")) $("#prDE").value = pr.descEfe || "";
  if(document.activeElement !== $("#prDT")) $("#prDT").value = pr.descTra || "";
  $("#prLines").innerHTML = (pr.items.length ? `<div class="hd"><span>Producto</span><span style="text-align:right">Cant.</span><span style="text-align:right">Precio</span><span style="text-align:right">Subtotal</span><span></span></div>` : "") +
    pr.items.map((l,i) => `<li><span class="n" title="${esc(l.nombre)}">${l.libre ? "✏️ " : ""}${l.reemp ? "🔁 " : ""}${esc(l.nombre)}<span class="cb">${conCombo(l) ? " 🏷️ combo" : ""}</span>${l.fa && +l.fa.q > 0 ? `<span class="fa${l.fa.e === "saca" ? " saca" : l.fa.e === "reemp" ? " ree" : ""}">${FA_TXT[l.fa.e]} · faltan ${l.fa.q}</span>` : ""}</span>
    <span class="step"><button class="mn" data-dec="${i}" type="button" tabindex="-1" aria-label="Uno menos">−</button><input class="qty" data-i="${i}" value="${l.cant}" inputmode="decimal" aria-label="Cantidad"><button class="mn" data-inc="${i}" type="button" tabindex="-1" aria-label="Uno más">+</button></span>
    ${l.libre || l.abierto ? `<input class="price${l.precio>0?"":" need"}" data-i="${i}" value="${l.precio||""}" placeholder="precio" inputmode="decimal" aria-label="Precio">` : `<span class="p">${money(l.precio)}</span>`}
    <span class="s">${money(subt(l))}</span><button class="x" data-i="${i}" aria-label="Quitar">✕</button></li>`).join("");
  $("#prEmpty").hidden = pr.items.length > 0;
  renderPrecios();
  const u = pr.items.reduce((a,b) => a+b.cant, 0);
  $("#prCount").textContent = pr.items.length ? `${pr.items.length} producto${pr.items.length>1?"s":""} · ${u} u.` + ((+pr.n || 1) > 1 ? ` · ×${pr.n} listas` : "") + (pr.vendido ? " · ✓ ya pasado a la venta" : "") : "Sin productos";
  $("#tab-presu").classList.toggle("comun", esComun(pr));                                  // v3.90
  $("#prTipo").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String((b.dataset.t === "comun") === esComun(pr))));
  prCliDVer();
  const ch = pr.sena ? [] : prCambios();                                                    // v3.66: señado = precio congelado
  $("#prAviso").hidden = !ch.length;
  renderEstado();
  renderPlant(); renderCli(); renderMas(); renderPlantA(); renderFoto();
  const sg = prSeg && presus.find(x => x.id === prSeg && x.id !== pr.id);                   // v3.74: ↩ Seguir con el que se dejó
  $("#prSeguir").hidden = !(sg && prVacio(pr));
  if(!$("#prSeguir").hidden) $("#prSeguir").innerHTML = `<span>Recién estabas con <b>${esc(sg.cliente || "Sin nombre")}</b>${sg.escuela || sg.sala ? " · " + esc([sg.escuela, sg.sala].filter(Boolean).join(" ")) : ""} · ${esc(sg.id)}</span><button class="btn sm" id="prSegB" type="button">↩ Seguir con ese</button>`;
  if(ch.length) $("#prAviso").innerHTML = `<span>⚠️ ${ch.length} precio${ch.length>1?"s cambiaron":" cambió"} desde el ${new Date(pr.creado).toLocaleDateString("es-AR")}</span><button class="btn sm" id="prAct">Actualizar precios</button>`;
  renderGuardados();
}
/* v3.94 · 📷 FOTO DE LA LISTA para comparar mientras se carga o se arma. Solo en memoria: al recargar la caja se va */
const fotos = new Map(), fotoMin = new Set();                                                 // v3.95: minimizada = se guarda pero no se ve
function renderFoto(){
  const u = pr && fotos.get(pr.id);
  const min = !!u && fotoMin.has(pr.id);
  $("#prFotoV").hidden = !u || min; $("#prFotoE").hidden = !!u; $("#prFotoB").hidden = !min;
  $("#tab-presu").classList.toggle("con-foto", !!u && !min);                                          // v3.95: con foto, la columna es solo la foto (foco en pasarla a presupuesto)
  if(u && $("#prFotoI").src !== u){ $("#prFotoI").src = u; $("#prFotoV").classList.remove("gr"); }
}
function fotoPoner(f){
  if(!f || !/^image\//.test(f.type)){ toast("Eso no es una imagen"); return; }
  if(!pr) return; const v = fotos.get(pr.id); if(v) URL.revokeObjectURL(v);
  fotos.set(pr.id, URL.createObjectURL(f)); fotoMin.delete(pr.id); renderFoto(); toast("📷 Foto de la lista a la vista (no se guarda)");
}
const fz = $("#prFoto");
["dragenter","dragover"].forEach(ev => fz.addEventListener(ev, e => { e.preventDefault(); fz.classList.add("sobre"); }));
["dragleave","drop"].forEach(ev => fz.addEventListener(ev, e => { e.preventDefault(); fz.classList.remove("sobre"); }));
fz.addEventListener("drop", e => { const f = [...(e.dataTransfer.files || [])].find(x => /^image\//.test(x.type)); if(f) fotoPoner(f); else toast("Arrastrá una imagen (si viene de WhatsApp Web: copiala y Ctrl+V)"); });
$("#prFotoF").addEventListener("change", e => { const f = e.target.files[0]; if(f) fotoPoner(f); e.target.value = ""; });
document.addEventListener("paste", e => {
  if($("#tab-presu").hidden) return; const it = [...(e.clipboardData ? e.clipboardData.items : [])].find(x => /^image\//.test(x.type));
  if(!it) return; e.preventDefault(); fotoPoner(it.getAsFile());
});
$("#prFotoI").onclick = () => $("#prFotoV").classList.toggle("gr");
$("#prFotoM").onclick = () => { if(pr){ fotoMin.add(pr.id); renderFoto(); } };
$("#prFotoB").onclick = () => { if(pr){ fotoMin.delete(pr.id); renderFoto(); } };
$("#prFotoX").onclick = () => { const v = pr && fotos.get(pr.id); if(v){ URL.revokeObjectURL(v); fotos.delete(pr.id); } renderFoto(); };
/* v3.94 · lo que está en «Más datos» se ve resumido en la línea (nada queda escondido) */
function renderMas(){
  const t = [!esComun(pr) && (+pr.n || 1) > 1 ? `×${pr.n} listas` : "", !esComun(pr) ? (pr.retira === "ENVIO" ? "🚚 envío" + (pr.dir ? "" : " (falta dirección)") : "retira en " + SUC_LBL(pr.retira)) : "",
             String(pr.nota || "").trim() ? "nota: " + String(pr.nota).trim().slice(0, 40) : "", pr.vence ? "válido hasta " + fechaAR(pr.vence) : ""].filter(Boolean);
  $("#prMasS").textContent = t.length ? "· " + t.join(" · ") : "· nota, listas iguales, retira en";
  if(pr.retira === "ENVIO" && !pr.dir) $("#prMas").open = true;
}
/* v3.90 · 📚 Lista escolar | 📝 Común (se recuerda el último elegido en esta PC) */
function prSetTipo(t){
  if(!pr) return; const c = t === "comun"; if(c === esComun(pr)) return;
  if(c && (pr.sena || pr.armado)){ toast("Este presupuesto ya está señado: queda como lista escolar"); return; }
  if(c){ pr.tipo = "comun"; pr.plant = "COMUN"; pr.escuela = ""; pr.sala = ""; pr.n = 1; if(!pr.vence) pr.vence = prVenceDef(); }
  else { pr.tipo = ""; if(pr.plant === "COMUN") pr.plant = ""; pr.descEfe = +cfgDesc().descEfe || 0; pr.descTra = +cfgDesc().descTra || 0; }
  if(!prVacio(pr)) prGuardar(); renderPresu(); $("#prCli").focus();
  toast(c ? `📝 Presupuesto común: descuentos de la caja · válido ${COMUN_DIAS} días · sin seña` : "📚 Lista escolar");
}
function prCliDVer(){                                                                       // v3.90: cliente con % de la hoja Clientes
  const cd = esComun(pr) && prCliDesc(pr); $("#prCliD").hidden = !cd;
  if(cd) $("#prCliD").textContent = `${/empresa/i.test(cd.tipo) ? "🏢" : "👤"} ${cd.nombre}: ${cd.pct}% de descuento`;
}
$("#prTipo").addEventListener("click", e => { const b = e.target.closest("button[data-t]"); if(b) prSetTipo(b.dataset.t); });
function renderGuardados(){
  renderPedidos();   // v3.83
  $("#prGN").textContent = presus.length;
  $("#prGuard").innerHTML = presus.map((x,i) => `<li data-i="${i}" class="${pr && x.id===pr.id ? "act" : ""}"><span class="n">${esc(x.cliente || "Sin nombre")}${x.estado && EST[x.estado] ? " " + EST[x.estado].split(" ")[0] : x.vendido ? " ✓" : ""}</span><span class="t">${money(prTotal(x))}</span><button class="x" data-del="${i}" aria-label="Borrar">✕</button>
    <span class="sub">${x.armado ? armTxt(x) + " · " : ""}${new Date(x.mod).toLocaleDateString("es-AR",{day:"2-digit",month:"2-digit"})} ${hm(new Date(x.mod))} · ${x.items.length} ítem${x.items.length===1?"":"s"}${x.tel ? " · 📞 "+esc(x.tel) : ""}${x.escuela ? " · "+esc(x.escuela) : ""}${x.sala ? " "+esc(x.sala) : ""}${(+x.n||1)>1 ? " · ×"+x.n : ""}${x.grupo ? " · 🔗" : ""}${x.nota ? " · "+esc(x.nota) : ""}${x.vendido ? " · vendido" : ""}</span></li>`).join("")
    || `<li class="sub" style="cursor:default">Todavía no hay presupuestos guardados.</li>`;
}
/* v3.94 · 📥 se ve el más viejo (el próximo a armar); el resto con «ver todos» */
let pedAb = false;
/* v3.83 · 📥 Por presupuestar: los que tienen nombre/teléfono y todavía ningún producto, el más viejo primero */
/* v3.92 · 📥 pedidos cargados en OTRAS PC (de la planilla, con el mismo pedido que 📋 Para avisar hoy). Se actualiza al entrar a Presupuestos y cada 3 min */
let pedRem = [], pedTs = 0, presRem = new Map();
/* v3.99 · los presupuestos de ESTA PC se ponen al día con la planilla: si otra PC lo presupuestó o armó, acá aparece con sus productos y precio */
function prDeRem(x){
  const y = x && presRem.get(x.id); if(!y || (+y.mod || 0) <= (+x.mod || 0)) return null;
  return {...x, ...y, suc: y.sucursal || y.suc || x.suc || "", vendido: y.vendido ? (x.vendido || Date.now()) : 0};
}
function prRefrescar(){
  let n = 0;
  presus.forEach((x,i) => { if(pr && pr.id === x.id) return; const z = prDeRem(x); if(z){ presus[i] = z; n++; } });   // el abierto no se pisa: se actualiza al volver a abrirlo
  if(n){ guardar("presus", presus); renderGuardados(); }
}
const pedEs = x => !(x.items || []).length && !x.estado && !x.vendido && !esComun(x);
async function pedCargar(forzar){
  if(DEMO || !cfg.url || (!forzar && Date.now() - pedTs < 60000)) return;
  pedTs = Date.now();
  try{ const r = await api("seguimiento", {_vis:1}); if(!r || !Array.isArray(r.presupuestos)) return;
    presRem = new Map(r.presupuestos.map(y => [y.id, y])); prRefrescar();   // v3.99
    pedRem = r.presupuestos.map(y => ({...prNuevo(), ...y, suc:y.sucursal || y.suc || "", vendido: y.vendido ? Date.now() : 0, rem:1})).filter(pedEs);
    renderPedidos(); }catch(e){}
}
setInterval(() => { if(!$("#tab-presu").hidden && document.visibilityState === "visible") pedCargar(true); }, 180000);
function renderPedidos(){
  const m = new Map(); pedRem.forEach(x => m.set(x.id, x)); presus.forEach(x => { const r = m.get(x.id); if(!r || (+x.mod || 0) >= (+r.mod || 0)) m.set(x.id, x); });   // lo de esta PC manda si es más nuevo
  const l = [...m.values()].filter(pedEs).sort((a,b) => (a.creado || a.mod) - (b.creado || b.mod));
  $("#prPedBox").hidden = !l.length;
  $("#prPedBox").classList.toggle("ab", pedAb);
  $("#prPedM").hidden = l.length < 2; $("#prPedM").textContent = pedAb ? "▴ Ver solo el próximo" : `▾ Ver los ${l.length} por orden de llegada`;
  $("#prPedL").innerHTML = l.map((x,i) => `<li data-id="${esc(x.id)}" class="${pr && x.id===pr.id ? "act" : ""}${i && !(pr && x.id===pr.id) ? " mas" : ""}"><span class="n">${esc(x.cliente || "Sin nombre")}</span><span class="t"></span><span></span>
    <span class="sub">llegó ${new Date(x.creado || x.mod).toLocaleDateString("es-AR",{day:"2-digit",month:"2-digit"})} ${hm(new Date(x.creado || x.mod))}${x.tel ? " · 📞 " + esc(x.tel) : ""}${x.escuela ? " · " + esc(x.escuela) : ""}${x.rem && x.suc ? " · 🏪 " + esc(SUC_LBL(x.suc)) : ""}</span></li>`).join("");
  $("#prPedN").hidden = !l.length; $("#prPedN").textContent = l.length;
}
$("#prPedM").onclick = () => { pedAb = !pedAb; renderPedidos(); };
$("#prPed").onclick = () => { if(!prSalir()) return; prAbrir(null); $("#prCli").focus(); toast("📥 Escribí nombre y teléfono: queda en «Por presupuestar» hasta que cargues los productos", 4500); };
$("#prPedL").addEventListener("click", e => { const li = e.target.closest("li[data-id]"); if(!li) return;
  let x = presus.find(p => p.id === li.dataset.id); const r = pedRem.find(p => p.id === li.dataset.id);
  if(!prSalir(li.dataset.id)) return;
  if(r && (!x || (+x.mod || 0) < (+r.mod || 0))){ const y = {...r}; delete y.rem; const i = presus.findIndex(p => p.id === y.id); if(i < 0) presus.unshift(y); else presus[i] = y; guardar("presus", presus); x = y; }   // v3.92: el de otra PC queda en esta
  if(x) prAbrir(x); });
function pSearch(){
  const t = parseQ($("#pq").value).text.trim();
  pFound = t ? buscar(t, false).slice(0, MAX_LISTA) : [];
  if(t) pFound.push({libre:true, nombre: t[0].toUpperCase() + t.slice(1)});
  pSel = 0; renderPResults();
}
function renderPResults(){
  const ul = $("#pResults");
  if(!$("#pq").value.trim()){ ul.innerHTML = ""; return; }
  ul.innerHTML = pFound.map((p,i) => p.libre
    ? `<li role="option" data-i="${i}" aria-selected="${i===pSel}"><span class="nom">✏️ Agregar «${esc(p.nombre)}» como ítem libre</span><span class="sub">no está en el catálogo · le ponés el precio</span></li>`
    : `<li role="option" data-i="${i}" aria-selected="${i===pSel}"><span class="nom">${esc(p.nombre)}</span><span class="sub">${esc(p.cod)}${p.cat ? " · "+esc(p.cat) : ""}${p.combo ? " · "+comboTxt(p.combo) : ""}</span>${p._open ? '<span class="open">precio abierto</span>' : `<span class="pr">${enRevision(p.cod) ? '<span class="revision">🔔 revisar</span> ' : ""}${money(p.precio)}</span>`}</li>`).join("");
  const s = ul.querySelector('[aria-selected="true"]'); if(s) s.scrollIntoView({block:"nearest"});
}
function pAgregar(p, qty){
  if(!p) return;
  const ex = !p.libre && !p._open && pr.items.find(l => l.cod === p.cod && l.nombre === p.nombre);
  if(ex) ex.cant += qty;
  else if(p.libre) pr.items.push({cod:"VAR", nombre:p.nombre, cat:"VARIOS", cant:qty, precio:0, libre:true});
  else pr.items.push({cod:p.cod, nombre:p.nombre, cat:p.cat, cant:qty, precio:p._open ? 0 : p.precio, abierto:p._open, ...(p.combo ? {combo:p.combo} : {}),
    ...(pr.armado && pr.items.some(l => l.fa && l.fa.e === "reemp") ? {reemp:1} : {})});   // v3.78
  $("#pq").value = ""; pFound = []; renderPResults(); prGuardar(); renderPresu();
  $("#prLines").scrollTop = $("#prLines").scrollHeight;
  if(!ex && (p.libre || p._open)){ const ins = document.querySelectorAll("#prLines input.price"); ins[ins.length-1].focus(); } else $("#pq").focus();
}
$("#pq").addEventListener("input", pSearch);
$("#pq").addEventListener("keydown", e => {
  if(["ArrowDown","ArrowUp","Enter","Escape"].includes(e.key)) e.stopPropagation();
  if(e.key==="ArrowDown"){ e.preventDefault(); if(pFound.length){ pSel=(pSel+1)%pFound.length; renderPResults(); } }
  else if(e.key==="ArrowUp"){ e.preventDefault(); if(pFound.length){ pSel=(pSel-1+pFound.length)%pFound.length; renderPResults(); } }
  else if(e.key==="Enter"){ e.preventDefault(); if(pFound[pSel]) pAgregar(pFound[pSel], parseQ($("#pq").value).qty); }
  else if(e.key==="Escape"){ $("#pq").value = ""; pSearch(); }
});
$("#pResults").addEventListener("mousedown", e => { const li = e.target.closest("li[data-i]"); if(!li) return; e.preventDefault(); pAgregar(pFound[+li.dataset.i], parseQ($("#pq").value).qty); });
$("#prLines").addEventListener("input", e => {
  const i = +e.target.dataset.i; if(isNaN(i)) return;
  if(e.target.classList.contains("qty")) pr.items[i].cant = toNum(e.target.value) || 0;
  if(e.target.classList.contains("price")){ pr.items[i].precio = Math.round(toNum(e.target.value)); e.target.classList.toggle("need", !(pr.items[i].precio>0)); }
  renderPrecios();
  e.target.closest("li").querySelector(".s").textContent = money(subt(pr.items[i]));
  e.target.closest("li").querySelector(".cb").textContent = conCombo(pr.items[i]) ? " 🏷️ combo" : "";
  prGuardar();
});
$("#prLines").addEventListener("keydown", e => { if(e.key==="Enter"||e.key==="Escape"){ e.preventDefault(); e.stopPropagation(); renderPresu(); $("#pq").focus(); } });
$("#prLines").addEventListener("click", e => {
  const st = e.target.closest("[data-inc],[data-dec]");                                    // v3.68: − / + con el mouse
  if(st){ const i = +(st.dataset.inc ?? st.dataset.dec), l = pr.items[i]; if(!l) return;
    if(st.dataset.dec != null && l.cant <= 1){ toast("Para sacarlo, tocá ✕"); return; }
    l.cant = Math.max(1, (+l.cant || 0) + (st.dataset.inc != null ? 1 : -1)); prGuardar(); renderPresu(); return; }
  const b = e.target.closest(".x"); if(!b) return; pr.items.splice(+b.dataset.i,1); prGuardar(); renderPresu(); $("#pq").focus(); });
$("#prCli").addEventListener("input", () => { pr.cliente = $("#prCli").value; prGuardar(); if(esComun(pr)){ prCliDVer(); renderPrecios(); } });   // v3.90
$("#prNota").addEventListener("input", () => { pr.nota = $("#prNota").value; prGuardar(); });
$("#prTel").addEventListener("input", () => { pr.tel = $("#prTel").value; prGuardar(); });
$("#prRet").addEventListener("change", () => { pr.retira = $("#prRet").value; $("#prDirL").hidden = pr.retira !== "ENVIO"; prGuardar(); renderEstado(); if(pr.retira === "ENVIO") $("#prDir").focus(); });
$("#prDir").addEventListener("input", () => { pr.dir = $("#prDir").value; prGuardar(); });   // v3.80   // v3.66                          // v3.60
$("#prEsc").addEventListener("input", () => { pr.escuela = $("#prEsc").value; prGuardar(); renderPlant(); });
$("#prSala").addEventListener("input", () => { pr.sala = $("#prSala").value; prGuardar(); renderPlant(); });
$("#prN").addEventListener("input", () => { pr.n = Math.max(1, Math.min(50, Math.round(toNum($("#prN").value)) || 1)); renderPrecios(); prGuardar(); renderPresu(); });
$("#prVence").addEventListener("change", () => { pr.vence = $("#prVence").value; prGuardar(); renderPresu(); });
[["#prDE","descEfe"],["#prDT","descTra"]].forEach(([id,k]) => $(id).addEventListener("input", () => {
  pr[k] = Math.min(90, Math.max(0, toNum($(id).value))); renderPrecios(); prGuardar(); }));
$("#prSinFecha").onclick = () => { pr.vence = ""; prGuardar(); renderPresu(); };
["#prCli","#prNota","#prTel","#prEsc","#prSala","#prN"].forEach(s => $(s).addEventListener("keydown", e => { if(e.key==="Enter"){ e.preventDefault(); $("#pq").focus(); } }));
$("#prAviso").addEventListener("click", e => {
  if(!e.target.closest("#prAct")) return;
  dobleToque(e.target.closest("#prAct"), "¿Seguro? Tocá otra vez", () => {   // v3.82: doble confirmación (ej. ALE paquete → unidad)
    const ch = prCambios(); if(!ch.length) return;
    if(!confirm("Van a cambiar estos precios:\n\n" + ch.map(c => `• ${pr.items[c.i].nombre}: ${money(pr.items[c.i].precio)} → ${money(c.precio)}`).join("\n") + "\n\nOjo: si un producto viene por paquete y se vende por unidad, NO actualices: avisale a Roman.\n\n¿Actualizar igual?")) return;
    ch.forEach(c => pr.items[c.i].precio = c.precio); pr.creado = Date.now(); prGuardar(); renderPresu(); toast("Precios actualizados"); });
});
/* v3.62: antes de dejar el presupuesto actual (queda guardado) tiene que tener nombre */
function prSalir(id){                                   // v3.63: nombre y teléfono
  if(!pr || id === pr.id || !pr.items.length) return true;
  return prCompleto("pasar a otro presupuesto");
}
function prCompleto(para){
  const sinNom = !pr.cliente.trim(), sinTel = String(pr.tel || "").replace(/\D/g, "").length < 7;
  if(!sinNom && !sinTel) return true;
  $("#prCli").classList.toggle("pr-falta", sinNom); $("#prTel").classList.toggle("pr-falta", sinTel);
  (sinNom ? $("#prCli") : $("#prTel")).focus();
  toast(`✋ Falta ${sinNom && sinTel ? "el nombre y el teléfono" : sinNom ? "el nombre" : "el teléfono"} del cliente. Completalo antes de ${para}`, 5000); return false;
}
["#prCli","#prTel"].forEach(s => $(s).addEventListener("input", () => $(s).classList.remove("pr-falta")));
$("#prNuevo").onclick = () => { if(prSalir()) prAbrir(null); };
/* v3.74 · opción C: al volver a 📝 Presupuestos arranca uno nuevo; el anterior queda en Guardados y arriba "↩ Seguir con ese".
   Si el que estaba abierto tiene productos y le falta nombre o teléfono, se queda abierto (regla v3.62) */
function presuEntrar(){
  if(pr && pr.items.length && (!pr.cliente.trim() || String(pr.tel || "").replace(/\D/g, "").length < 7)) return;
  if(pr && !prVacio(pr)){ prGuardar(); prSeg = pr.id; }
  prAbrir(null);
  if($("#prGuard").hidden && presus.length) $("#prGToggle").click();
}
$("#prSeguir").addEventListener("click", e => { if(!e.target.closest("#prSegB")) return; const x = presus.find(y => y.id === prSeg); prSeg = ""; if(x) prAbrir(x); });
/* v3.64: 💾 Guardar — para quedarse tranquilo: guarda y manda a la planilla en el momento (sin esperar los 5 s) */
$("#prGuardarB").onclick = () => {
  if(!pr || prVacio(pr)){ toast("No hay nada para guardar todavía"); return; }
  if(!prCompleto("guardar")) return;
  prGuardar(); clearTimeout(prSyncT);
  if(DEMO){ toast("💾 Guardado en esta PC (demo: no va a la planilla)"); return; }
  if(queue.some(q => q.tipo === "presupuesto" && q.id === pr.id)) flush(); else encolar("presupuesto", pr.id);
  toast("💾 Guardado en esta PC y enviado a la planilla");
};
$("#prGToggle").onclick = () => { const ab = $("#prGuard").hidden; $("#prGuard").hidden = !ab; $("#prBusBox").hidden = !ab; if(!ab) $("#prRemoto").hidden = true; $("#prGToggle").setAttribute("aria-expanded", ab); $("#prGFl").textContent = ab ? "▾" : "▸"; };
$("#prGuard").addEventListener("click", e => {
  const d = e.target.closest("[data-del]");
  if(d){ dobleToque(d, "¿Borrar?", () => { const x = presus[+d.dataset.del]; presus.splice(+d.dataset.del,1); guardar("presus", presus);
      if(pr && x && x.id === pr.id) prAbrir(null); else renderGuardados(); }); return; }
  const li = e.target.closest("li[data-i]"); if(!li || !prSalir(presus[+li.dataset.i].id)) return;
  const i = +li.dataset.i, z = prDeRem(presus[i]); if(z){ presus[i] = z; guardar("presus", presus); }   // v3.99: si otra PC lo cambió, abre lo último
  prAbrir(presus[i]);
});
function prListo(){                                    // valida antes de compartir o vender
  if(!pr.items.length){ toast("El presupuesto está vacío"); $("#pq").focus(); return false; }
  const bad = pr.items.findIndex(l => !(l.precio>0) || !(l.cant>0));
  if(bad >= 0){ toast("Falta precio o cantidad en una línea"); const li = document.querySelectorAll("#prLines li")[bad]; (li.querySelector("input.need") || li.querySelector("input.qty")).focus(); return false; }
  return true;
}
const prFecha = x => new Date(x.mod).toLocaleDateString("es-AR");
const prSuc = () => cfg.suc ? SUC_LBL(cfg.suc) : "";

/* v3.74 · logo (comun/logo.png, < 50 KB) y contacto de la sucursal donde retira, arriba y al pie */
const LOGO_URL = "comun/logo.png?v=1";
let logoImgP = null;
const logoImg = () => logoImgP || (logoImgP = new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = LOGO_URL; }));
const prContacto = x => { const k = RETIRA.includes(x.retira) ? x.retira : RETIRA.includes(cfg.suc) ? cfg.suc : "FALCON", c = TK_INFO.sucursales[k] || {};
  return {suc:SUC_LBL(k), dir:c.dir || "", tel:c.tel || "", ig:TK_INFO.instagram || ""}; };
const prContTxt = x => { const c = prContacto(x); return [`${NEGOCIO} · ${c.suc}${c.dir ? " · " + c.dir : ""}`, [c.tel ? "WhatsApp " + c.tel : "", c.ig].filter(Boolean).join(" · ")]; };
/* 👪 para compartir: sin nombre, teléfono ni nota; precios de UNA lista */
const prComp = x => ({...x, cliente:"", tel:"", nota:"", n:1});
const prAct = () => pr;

/* texto para WhatsApp */
$("#prWa").onclick = () => {
  if(!prListo()) return;
  const L = [`*${NEGOCIO.toUpperCase()}* · Presupuesto`, prFecha(pr) + (prSuc() ? ` · Sucursal ${prSuc()}` : "")];
  if(pr.cliente.trim()) L.push(`Cliente: ${pr.cliente.trim()}`);
  if(prDet(pr)) L.push(`_${prDet(pr)}_`);
  L.push("");
  pr.items.forEach(l => L.push(`${l.cant!=1 ? l.cant+" × " : ""}${l.nombre}${conCombo(l) ? " 🏷️ combo" : ""} — ${money(subt(l))}`));
  if((+pr.n || 1) > 1) L.push(`_Por lista: ${money(prUna(pr))} · ${pr.n} listas iguales_`);   // v3.60
  L.push("");
  prOpciones(pr).forEach(o => L.push(`*${o.l.toUpperCase()}: ${money(o.total)}*` + (o.det ? ` _(${o.det.toLowerCase()})_` : "")));
  if(pr.vence) L.push(`Válido hasta el ${fechaAR(pr.vence)}`);
  copiar(L.join("\n"), "Presupuesto copiado: pegalo en WhatsApp");
};

/* impresión en hoja A4 (v3.74: logo y contacto arriba y al pie · comp = 👪 para compartir) */
function prImprimir(comp){
  const x = comp ? prComp(pr) : pr, c = prContacto(x), ct = prContTxt(x);
  const filas = x.items.map(l => `<tr><td class="c">${l.cant}</td><td>${esc(l.nombre)}</td><td class="r">${money(l.precio)}</td><td class="r">${money(subt(l))}</td></tr>`).join("");
  imprimir(`<style>@page{margin:14mm}.pd tr,.pd-t,.pd-q,.pd-pie{break-inside:avoid}.pd{font-family:-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#111;font-size:12px}
    .pd-h{display:flex;justify-content:space-between;align-items:center;gap:14px;border-bottom:4px solid #FFB703;padding-bottom:10px;margin-bottom:12px}
    .pd-h .lg{display:flex;align-items:center;gap:12px}.pd-h img{width:74px;height:74px;object-fit:contain}
    .pd-h b{font-size:22px}.pd-h small{display:block;color:#555}.pd table{width:100%;border-collapse:collapse}
    .pd th{text-align:left;font-size:10px;text-transform:uppercase;letter-spacing:.06em;color:#555;border-bottom:1px solid #999;padding:5px 4px}
    .pd td{border-bottom:1px solid #ddd;padding:5px 4px}.pd .r{text-align:right;white-space:nowrap}.pd .c{text-align:center;width:40px}
    .pd-t{display:flex;justify-content:flex-end;gap:20px;font-size:18px;font-weight:700;margin-top:12px}.pd-f{margin-top:18px;color:#555;font-size:11px}
    .pd-q{margin-top:18px;border:2px solid #FFB703;background:#FFF6D6;border-radius:10px;padding:10px 14px;font-size:15px;font-weight:700;text-align:center}
    .pd-pie{display:flex;align-items:center;gap:10px;margin-top:22px;padding-top:10px;border-top:1px solid #ccc;color:#444;font-size:11px}.pd-pie img{width:34px;height:34px;object-fit:contain}</style>
    <div class="pd"><div class="pd-h"><div class="lg"><img src="${esc(new URL(LOGO_URL, location.href).href)}" alt="" onerror="this.remove()"><div><b>${esc(NEGOCIO)}</b><small>Presupuesto${comp ? " · lista escolar" : prSuc() ? " · Sucursal " + esc(prSuc()) : ""}</small><small>${esc(c.suc)}${c.dir ? " · " + esc(c.dir) : ""}${c.tel ? " · WhatsApp " + esc(c.tel) : ""}</small></div></div>
    <div style="text-align:right">${prFecha(x)}${x.cliente.trim() ? `<br><b style="font-size:14px">${esc(x.cliente.trim())}</b>` : ""}${prDet(x) ? `<br>${esc(prDet(x))}` : ""}</div></div>
    <table><tr><th class="c">Cant.</th><th>Producto</th><th class="r">Precio</th><th class="r">Subtotal</th></tr>${filas}</table>
    ${(+x.n || 1) > 1 ? `<div class="pd-t" style="font-size:14px;font-weight:600"><span>Por lista · ${x.n} listas iguales</span><span>${money(prUna(x))}</span></div>` : ""}
    ${prOpciones(x).map((o,i) => `<div class="pd-t"${i ? ' style="font-size:15px;margin-top:4px"' : ""}><span>${esc(o.l)}${o.det ? ` <small style="font-weight:400;color:#555">· ${esc(o.det.toLowerCase())}</small>` : ""}</span><span>${money(o.total)}</span></div>`).join("")}
    ${comp && c.tel ? `<div class="pd-q">¿Querés la tuya? Escribinos por WhatsApp al ${esc(c.tel)} y te la armamos.</div>` : ""}
    <div class="pd-f">${x.vence ? `Precios válidos hasta el ${fechaAR(x.vence)}. ` : ""}Presupuesto no válido como factura.</div>
    <div class="pd-pie"><img src="${esc(new URL(LOGO_URL, location.href).href)}" alt="" onerror="this.remove()"><span>${esc(ct[0])}<br>${esc(ct[1])}</span></div></div>`, (comp ? "Presupuesto para compartir " : "Presupuesto ") + (comp ? [x.escuela, x.sala].filter(Boolean).join(" ") : x.cliente || ""));
}
$("#prPrint").onclick = () => { if(prListo()) prImprimir(false); };

/* imagen (PNG) para mandar por WhatsApp: se copia, se descarga o se comparte */
let prImgBlob = null;
async function prImagen(comp){                                                               // v3.74: comp = 👪 para compartir
  await fuentesEtq(); const logo = await logoImg(), pr = comp ? prComp(prAct()) : prAct(), ct = prContTxt(pr), cto = prContacto(pr);   // pr: copia sin datos personales si es para compartir
  const W = 1080, P = 64, FT = '-apple-system,"Segoe UI",Roboto,Arial,sans-serif', ROW = 86;
  const mx = document.createElement("canvas").getContext("2d"); mx.font = `600 30px ${FT}`;   // v3.82: aclaraciones (Nota) en varias líneas
  const det = prDet({...pr, nota:""});   // la nota va aparte, en el recuadro
  const notaL = []; if(!comp && (pr.nota || "").trim()){ let ln = ""; ("📝 " + pr.nota.trim()).split(/\s+/).forEach(w => { const t = ln ? ln + " " + w : w; if(ln && mx.measureText(t).width > W-2*P-40){ notaL.push(ln); ln = w; } else ln = t; }); if(ln) notaL.push(ln); }
  if(notaL.length > 4){ notaL.length = 4; notaL[3] += " …"; }
  const cab = 250 + (pr.cliente.trim() ? 52 : 0) + (det ? 44 : 0) + (notaL.length ? notaL.length * 40 + 36 : 0);
  const ops = prOpciones(pr), H = cab + 30 + pr.items.length*ROW + 230 + (pr.vence ? 40 : 0) + (ops.length-1)*96 + 150 + (comp && cto.tel ? 120 : 0);   // v3.74: + pie con contacto
  const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
  const corta = (t, max) => { if(x.measureText(t).width <= max) return t; while(t.length > 1 && x.measureText(t+"…").width > max) t = t.slice(0,-1); return t+"…"; };
  x.fillStyle = "#ffffff"; x.fillRect(0,0,W,H);
  const gr = x.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, "#FFD34E"); gr.addColorStop(1, "#FFB703");
  x.fillStyle = gr; x.fillRect(0,0,W,190);                                 // banda amarilla con logo
  x.fillStyle = "#ffffff"; x.beginPath(); x.arc(P+60, 95, 72, 0, Math.PI*2); x.fill();   // v3.74: logo amarillo en un círculo blanco
  if(logo) x.drawImage(logo, P-2, 33, 124, 124 * logo.naturalHeight / logo.naturalWidth);
  x.fillStyle = "#111"; x.textBaseline = "middle"; x.textAlign = "left";
  x.font = `900 52px ${FAM}`; x.fillText(NEGOCIO, P+150, 78);
  x.font = `600 30px ${FAM}`; x.fillText("PRESUPUESTO", P+150, 128);
  x.textAlign = "right"; x.font = `600 26px ${FT}`; x.fillText(prFecha(pr), W-P, 78);
  if(prSuc()){ x.font = `26px ${FT}`; x.fillText("Sucursal " + prSuc(), W-P, 120); }
  let y = 245; x.textAlign = "left";
  if(pr.cliente.trim()){ x.fillStyle = "#111"; x.font = `700 38px ${FT}`; x.fillText(corta(pr.cliente.trim(), W-2*P), P, y); y += 52; }
  if(det){ x.fillStyle = "#555"; x.font = `30px ${FT}`; x.fillText(corta(det, W-2*P), P, y); y += 44; }
  if(notaL.length){ const bh = notaL.length * 40 + 20; x.fillStyle = "#FFF6D6"; x.fillRect(P, y - 26, W-2*P, bh); x.fillStyle = "#FFB703"; x.fillRect(P, y - 26, 6, bh);   // v3.82
    x.fillStyle = "#111"; x.font = `600 30px ${FT}`; notaL.forEach(t => { x.fillText(t, P + 24, y + 4); y += 40; }); y += 36; }
  y = cab + 10; x.fillStyle = "#e5e5e5"; x.fillRect(P, y, W-2*P, 2); y += 20;
  if(comp && logo){ const lw = Math.max(240, Math.min(560, H - cab - 80)), lh = lw * logo.naturalHeight / logo.naturalWidth; x.save(); x.globalAlpha = .06; x.drawImage(logo, (W-lw)/2, cab + (H - cab - lh)/2, lw, lh); x.restore(); }   // marca de agua, centrada
  pr.items.forEach(l => {                                                             // nombre / cant × precio / subtotal
    x.textAlign = "right"; x.fillStyle = "#111"; x.font = `700 32px ${FT}`; const sub = money(subt(l)); x.fillText(sub, W-P, y+ROW/2-4);
    const sw = x.measureText(sub).width;
    x.textAlign = "left"; x.font = `32px ${FT}`; x.fillText(corta(l.nombre, W-2*P-sw-30), P, y+28);
    x.fillStyle = "#777"; x.font = `24px ${FT}`; x.fillText(`${l.cant} × ${money(l.precio)}`, P, y+64);
    y += ROW; x.fillStyle = "#eeeeee"; x.fillRect(P, y-4, W-2*P, 1);
  });
  y += 30; x.fillStyle = "#37352f"; x.beginPath(); x.roundRect ? x.roundRect(P, y, W-2*P, 120, 18) : x.rect(P, y, W-2*P, 120); x.fill();
  x.fillStyle = "#fff"; x.textAlign = "left";
  if(ops[0].det){ x.font = `600 32px ${FT}`; x.fillText(ops[0].l.toUpperCase(), P+36, y+46); x.font = `24px ${FT}`; x.fillStyle = "#d9d9d6"; x.fillText(ops[0].det, P+36, y+84); }
  else { x.font = `600 34px ${FT}`; x.fillText("TOTAL", P+36, y+60); }
  x.textAlign = "right"; x.font = `900 60px ${FAM}`; x.fillStyle = "#FFD34E"; x.fillText(money(ops[0].total), W-P-36, y+62);
  y += 120;
  ops.slice(1).forEach(o => {                                                        // efectivo / transferencia con descuento
    y += 16; x.fillStyle = "#FFF3CC"; x.beginPath(); x.roundRect ? x.roundRect(P, y, W-2*P, 80, 16) : x.rect(P, y, W-2*P, 80); x.fill();
    x.fillStyle = "#111"; x.textAlign = "left"; x.font = `600 30px ${FT}`; x.fillText(o.l, P+36, y+40);
    x.textAlign = "right"; x.font = `900 44px ${FAM}`; x.fillText(money(o.total), W-P-36, y+42); y += 80;
  });
  y += 45; x.textAlign = "center"; x.fillStyle = "#777"; x.font = `24px ${FT}`;
  if(pr.vence){ x.fillStyle = "#111"; x.font = `600 26px ${FT}`; x.fillText(`Precios válidos hasta el ${fechaAR(pr.vence)}`, W/2, y); y += 40; x.fillStyle = "#777"; x.font = `24px ${FT}`; }
  x.fillText("Presupuesto no válido como factura", W/2, y);
  if(comp && cto.tel){ y += 40; x.fillStyle = "#FFF3CC"; x.beginPath(); x.roundRect ? x.roundRect(P, y, W-2*P, 96, 16) : x.rect(P, y, W-2*P, 96); x.fill();
    x.fillStyle = "#111"; x.textAlign = "center"; x.font = `700 32px ${FT}`; x.fillText(`¿Querés la tuya? WhatsApp ${cto.tel}`, W/2, y+48); y += 96; }
  y += 44; x.fillStyle = "#e5e5e5"; x.fillRect(P, y-22, W-2*P, 2);                         // v3.74: pie con logo y contacto
  if(logo){ x.drawImage(logo, P, y-4, 84, 84 * logo.naturalHeight / logo.naturalWidth); }
  x.textAlign = "left"; x.fillStyle = "#333"; x.font = `600 26px ${FT}`; x.fillText(ct[0], P+104, y+26); x.fillStyle = "#666"; x.font = `24px ${FT}`; x.fillText(ct[1], P+104, y+62);
  return new Promise(r => c.toBlob(b => r({blob:b, url:c.toDataURL("image/png")}), "image/png"));
}
let prImgComp = false;                                                                      // v3.74
const prArchivo = () => prImgComp ? "Lista " + ([pr.escuela, pr.sala].filter(Boolean).join(" ") || prFecha(pr).replace(/\//g,"-")) + ".png" : "Presupuesto " + (pr.cliente.trim() || prFecha(pr).replace(/\//g,"-")) + ".png";
async function prImgVer(comp){                                                              // v3.74: también 👪 para compartir
  if(!prListo()) return;
  if(esComun(pr)) comp = false;                                                             // v3.90: el común no tiene "para compartir"
  $("#imgModo").hidden = esComun(pr);
  prImgComp = comp;                                                                         // v3.77: un solo botón, el modo se elige adentro
  $("#imgModo").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.c === (comp ? "1" : "0"))));
  const p = prImagen(comp);
  $("#imgEst").textContent = "Armando la imagen…"; $("#imgOverlay").hidden = false;
  imgCopiar(p.then(im => im.blob));                                                         // v3.78: se copia sola (mismo clic)
  const im = await p; prImgBlob = im.blob; $("#imgPrev").src = im.url; $("#imgCopy").focus();
}
async function imgCopiar(blobP){
  try{ await navigator.clipboard.write([new ClipboardItem({"image/png": blobP})]); $("#imgEst").innerHTML = "✓ <b>Copiada</b> · pegala en WhatsApp con <kbd>Ctrl</kbd>+<kbd>V</kbd>"; }
  catch(e){ $("#imgEst").textContent = "No se copió sola: tocá 📋 Copiar (o clic derecho en la imagen → Copiar imagen)"; }
}
$("#prImg").onclick = () => prImgVer(false);
$("#imgModo").addEventListener("click", e => { const b = e.target.closest("[data-c]"); if(b && (b.dataset.c === "1") !== prImgComp) prImgVer(b.dataset.c === "1"); });

$("#imgCopy").onclick = () => { if(prImgBlob) imgCopiar(Promise.resolve(prImgBlob)); };
$("#imgClose").onclick = () => { $("#imgOverlay").hidden = true; };
$("#imgOverlay").addEventListener("click", e => { if(e.target.id === "imgOverlay") $("#imgOverlay").hidden = true; });

/* ---------- v3.60 · 📚 PLANTILLAS POR ESCUELA + SALA ----------
   Una por escuela + sala + temporada (desde septiembre se arma la del año siguiente). Se guardan en la planilla (hoja Plantillas listas)
   y las ven todas las sucursales. Al cargar una, los precios salen del catálogo de hoy. */
const SALAS = ["Maternal","Sala de 3","Sala de 4","Sala de 5","Multiedad","1º grado","2º grado","3º grado","4º grado","5º grado","6º grado"];
const DEMO_ESC = [{e:"San José", o:"", n:"Inicial y Primario"}, {e:"Jardín 920 · Normal R. Obligado", o:"920 · Jardín 920 · Normal · Rafael Obligado", n:"Inicial"},
  {e:"Escuela 43 · Dr. Maximiano Vázquez", o:"43 · EP 43 · Escuela 43", n:"Primario"},
  {e:"Escuela 49 · Rafael Obligado", o:"49 · Normal · Escuela Normal", n:"Primario"}];   // v3.65
const DEMO_CLI = [{t:"3364123456", n:"Laura Gómez", e:"San José", p:2, c:1}];
const DEMO_PLANT = [{id:"PL-demo", escuela:"San José", sala:"Sala de 4", anio:2027, usos:3, ts:Date.now(),
  items:[{cod:"7792001", nombre:"Cuaderno Rivadavia ABC tapa dura 50h", cat:"CUADERNOS ABC", cant:2, precio:6900}, {cod:"7792020", nombre:"Plasticola 40g", cat:"ADHESIVOS", cant:1, precio:1300}]}];
const plLimpio = s => norm(String(s || "")).replace(/[^a-z0-9]+/g, " ").trim();
/* v3.61: "Sala de 4 2ª sección", "2° sección", "segunda sección" → misma plantilla que "Sala de 4" */
const SECC = {"Sala de 3":"1ª sección", "Sala de 4":"2ª sección", "Sala de 5":"3ª sección"}, SECC_N = {primera:1, segunda:2, tercera:3};
const plSala = s => {
  const t = plLimpio(s).replace(/\b(primera|segunda|tercera)\b/, w => SECC_N[w]), m0 = t.match(/^sala de ([345])\b/);
  if(m0) return "sala de " + m0[1];
  const m = t.match(/^(?:(\d)\s*(?:ra|era|da|a)?\s*seccion|seccion\s*(\d)\s*(?:ra|era|da|a)?)$/), n = m && +(m[1] || m[2]);
  return n >= 1 && n <= 3 ? "sala de " + (n + 2) : t;
};
const plKey = (e, s) => plLimpio(e) + "|" + plSala(s);
const plAnio = () => { const d = new Date(); return d.getMonth() >= 8 ? d.getFullYear() + 1 : d.getFullYear(); };
function plMatch(x){
  if(!x || !String(x.escuela || "").trim() || !String(x.sala || "").trim()) return null;
  const k = plKey(x.escuela, x.sala);
  return plants.items.filter(p => plKey(p.escuela, p.sala) === k).sort((a,b) => (b.anio - a.anio) || (b.ts - a.ts))[0] || null;
}
function renderPlant(){
  const b = $("#prPlant"), p = pr && plMatch(pr);
  b.hidden = !p || p.id === pr.plant; if(b.hidden) return;
  b.innerHTML = `<span>📚 Hay plantilla de ${esc(p.escuela)} · ${esc(p.sala)} (${p.anio}) · ${p.items.length} producto${p.items.length === 1 ? "" : "s"}${p.usos ? ` · usada ${p.usos} ${p.usos === 1 ? "vez" : "veces"}` : ""}</span>
    <button class="btn sm" id="prPlantC">${pr.items.length ? "Reemplazar productos" : "Cargar"}</button>`;
}
function renderDatalists(){
  const u = a => [...new Set(a.map(s => String(s || "").trim()).filter(Boolean))].sort((x,y) => x.localeCompare(y, "es"));
  const oficiales = plants.esc || [], ofK = new Set(oficiales.map(e => plLimpio(e.e)));                             // v3.65: primero las de la hoja Escuelas
  $("#prEscL").innerHTML = oficiales.map(e => `<option value="${esc(e.e)}" label="${esc([e.o, e.n].filter(Boolean).join(" · ").slice(0, 70))}">`).join("")
    + u([...plants.items.map(p => p.escuela), ...presus.map(x => x.escuela)]).filter(s => !ofK.has(plLimpio(s))).map(s => `<option value="${esc(s)}">`).join("");
  $("#prCliL").innerHTML = ((cat && cat.clientes) || []).filter(c => c.pct > 0).map(c => `<option value="${esc(c.nombre)}" label="${esc((/empresa/i.test(c.tipo) ? "🏢 " : "👤 ") + c.pct + "%")}">`).join("")   // v3.90: clientes con % (común)
    + (plants.cli || []).slice(-1500).map(c => `<option value="${esc(c.n)}" label="${esc(c.t + (c.e ? " · " + c.e : ""))}">`).join("");
  $("#prSalaL").innerHTML = u([...SALAS, ...plants.items.map(p => p.sala)]).map(s => `<option value="${esc(s)}"${SECC[s] ? ` label="${SECC[s]}"` : ""}>`).join("");
}
async function cargarPlantillas(){
  if(DEMO){ if(!plants.items.length) plants = {t:Date.now(), items:DEMO_PLANT}; if(!plants.esc) plants.esc = DEMO_ESC; if(!plants.cli) plants.cli = DEMO_CLI; }
  else if(Date.now() - plants.t > 10*60000 && cfg.url){
    try{ const r = await api("plantillas"); if(r && Array.isArray(r.plantillas)){
      const pend = plants.items.filter(p => queue.some(q => q.tipo === "plantilla" && q.id === p.id));          // las que todavía no salieron de esta PC
      plants = {t:Date.now(), items: r.plantillas.filter(p => !pend.some(x => x.id === p.id)).concat(pend),
                esc: r.escuelas || plants.esc || [], cli: (r.clientes || []).concat((plants.cli || []).filter(c => c.local && !(r.clientes || []).some(x => x.t === c.t)))};   // v3.65
      guardar("plantillas", plants); } }catch(e){}
  }
  renderDatalists(); if(pr){ renderPlant(); renderCli(); }
}
/* ---------- v3.65 · 🏫 ESCUELA SIEMPRE ESCRITA IGUAL y 👤 CLIENTES DE LISTAS ----------
   Escuela: al salir del campo, si coincide con el nombre o con "otros nombres" de la hoja Escuelas ("920", "normal", "ep 43"),
   queda el nombre de la hoja. Si no está, queda con mayúscula inicial ("don bosco" → "Don Bosco").
   Clientes de listas (hoja aparte en la planilla, por teléfono): con el teléfono o el nombre completa lo que falte. */
const MINUS = new Set(["de","del","la","las","los","y","e"]);
const titulo = s => String(s || "").trim().replace(/\s+/g, " ").toLowerCase().split(" ").map((w,i) => i && MINUS.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
function escCanon(t){
  const k = plLimpio(t); if(!k) return "";
  let l = (plants.esc || []).filter(x => plLimpio(x.e) === k || String(x.o || "").split("·").some(a => plLimpio(a) === k));
  if(l.length > 1 && pr && pr.sala){ const ini = !/grado/i.test(pr.sala); l = l.filter(x => !x.n || (ini ? /inicial/i : /primario/i).test(x.n)); }   // "normal": jardín o primaria según la sala
  if(l.length === 1) return l[0].e;
  if(l.length > 1) return String(t).trim();                                                 // dos posibles: queda como está y la lista muestra las dos
  return t === String(t).toLowerCase() || t === String(t).toUpperCase() ? titulo(t) : String(t).trim();   // si ya tiene mayúsculas a gusto, se respeta
}
const telDig = t => String(t || "").replace(/\D/g, "");
function cliBuscar(tel){
  const d = telDig(tel); if(d.length < 7) return null; const l = plants.cli || [];
  return l.find(c => c.t === d) || l.find(c => c.t.length >= 7 && (c.t.endsWith(d) || d.endsWith(c.t))) || null;
}
//                                                        cliSug: sugerido por nombre: se usa solo si el cajero toca "Usar" (no se mete solo en el teléfono)
function renderCli(){
  const b = $("#prCliH"), c = pr && cliBuscar(pr.tel);
  if(c){ cliSug = null; b.hidden = false; b.textContent = `👤 Ya es cliente: ${c.n}${c.e ? " · " + c.e : ""} · ${c.p} presupuesto${c.p === 1 ? "" : "s"}${c.c ? " · compró" : ""}`; return; }
  if(cliSug && !telDig(pr.tel)){ b.hidden = false; b.innerHTML = `👤 ¿Es ${esc(cliSug.n)} · ${esc(cliSug.t)}? <a href="#" id="prCliUsar">Usar</a>`; return; }
  b.hidden = true;
}
function cliCompletar(c){                                // completa solo lo vacío: nunca pisa lo que escribió el cajero
  if(!c) return; let cambio = false;
  if(!pr.cliente.trim()){ pr.cliente = c.n; $("#prCli").value = c.n; cambio = true; }
  if(!telDig(pr.tel)){ pr.tel = c.t; $("#prTel").value = c.t; cambio = true; }
  if(!String(pr.escuela || "").trim() && c.e && !esComun(pr)){ pr.escuela = c.e;   // v3.92: en un común no
    $("#prEsc").value = c.e; cambio = true; }
  if(cambio){ prGuardar(); renderPlant(); toast("👤 Cliente de listas: completé los datos"); }
  renderCli();
}
function cliLocal(x){                                    // lo que se carga en esta PC se reconoce enseguida (la planilla manda en la próxima carga)
  const d = telDig(x.tel); if(d.length < 7 || !x.cliente.trim()) return;
  const l = plants.cli || (plants.cli = []), c = l.find(y => y.t === d);
  if(c){ c.n = x.cliente.trim(); if(x.escuela) c.e = x.escuela; }
  else l.push({t:d, n:x.cliente.trim(), e:x.escuela || "", p:1, c:0, local:1});
  guardar("plantillas", plants);
}
$("#prEsc").addEventListener("change", () => { const v = escCanon($("#prEsc").value); $("#prEsc").value = v; pr.escuela = v; prGuardar(); renderPlant(); });
$("#prSala").addEventListener("change", () => { const v = escCanon(pr.escuela); if(v && v !== pr.escuela){ pr.escuela = v; $("#prEsc").value = v; prGuardar(); renderPlant(); } });
$("#prTel").addEventListener("input", () => { const c = cliBuscar(pr.tel); if(c && !pr.cliente.trim()) cliCompletar(c); else renderCli(); });
$("#prCli").addEventListener("change", () => {
  if(telDig(pr.tel)) return; const k = plLimpio(pr.cliente), l = (plants.cli || []).filter(c => plLimpio(c.n) === k);
  cliSug = l.length === 1 ? l[0] : null; renderCli();
});
$("#prCliH").addEventListener("mousedown", e => { if(e.target.closest("#prCliUsar")) e.preventDefault(); });   // no saca el foco: si no, el "change" redibuja y el clic se pierde
$("#prCliH").addEventListener("click", e => { if(!e.target.closest("#prCliUsar")) return; e.preventDefault(); const c = cliSug; cliSug = null; cliCompletar(c); });

function plCargar(p){
  pr.items = JSON.parse(JSON.stringify(p.items)).map(l => {                      // precio de hoy del catálogo (si el producto sigue)
    if(l.libre || l.abierto) return l; const c = pool.find(x => x.cod === l.cod && !x._open);
    return c ? {...l, nombre:c.nombre, cat:c.cat, precio:c.precio, ...(c.combo ? {combo:c.combo} : {})} : l; });
  pr.plant = p.id; pr.creado = Date.now(); prGuardar(); renderPresu(); toast(`📚 Plantilla cargada · ${p.items.length} productos`); $("#pq").focus();
}
$("#prPlant").addEventListener("click", e => {
  const b = e.target.closest("#prPlantC"), p = plMatch(pr); if(!b || !p) return;
  pr.items.length ? dobleToque(b, "¿Reemplazar?", () => plCargar(p)) : plCargar(p);
});
function plGuardar(b){                                                                      // v3.94: antes era el 📚 de la cabecera
  if(!prListo()) return;
  if(!String(pr.escuela).trim() || !String(pr.sala).trim()){ toast("Completá escuela y sala para guardar la plantilla"); (String(pr.escuela).trim() ? $("#prSala") : $("#prEsc")).focus(); return; }
  const anio = plAnio(), m = plMatch(pr), id0 = "PL-" + plKey(pr.escuela, pr.sala).replace(/\|/g, "_").replace(/ /g, "-") + "-" + anio;
  const ya = plants.items.find(p => p.id === id0) || (m && +m.anio === anio ? m : null), id = ya ? ya.id : id0;   // v3.94: la misma plantilla aunque su N° se haya armado distinto
  const go = () => {
    const p = {id, escuela:String(pr.escuela).trim(), sala:String(pr.sala).trim(), anio, usos: ya ? ya.usos || 0 : 0, ts:Date.now(), sucursal:cfg.suc || "",
               por:cfg.turno ? cfg.turno.cajero : "", items:JSON.parse(JSON.stringify(pr.items))};
    plants.items = plants.items.filter(x => x.id !== id).concat(p); guardar("plantillas", plants);
    pr.plant = id; prGuardar(); encolar("plantilla", id); renderDatalists(); $("#prPlantA").dataset.k = ""; renderPresu();
    toast(ya ? "📚 Plantilla actualizada con esta lista" : "📚 Plantilla guardada: la ven todas las sucursales");
  };
  ya ? dobleToque(b, "¿Cambiar la plantilla para todos?", go) : go();                   // v3.94: pisar una plantilla siempre pide confirmación
}
$("#prPlantG").onclick = e => plGuardar(e.currentTarget);
function renderPlantA(){
  const b = $("#prPlantA"), ok = pr.items.length && !pr.vendido && String(pr.escuela || "").trim() && String(pr.sala || "").trim() && !esComun(pr);
  const p = ok && plMatch(pr), base = p && p.id === pr.plant;
  b.hidden = !ok || (p && !base) || (!p && !waLast(pr, "D") && pr.items.length < 10);          // v3.95: no molesta mientras se carga                                                            // hay plantilla y no se cargó: la ofrece el aviso de la izquierda
  if(b.hidden){ b.dataset.k = ""; return; }
  const k = (base ? "U" : "G") + pr.escuela + "|" + pr.sala; if(b.dataset.k === k) return; b.dataset.k = k;   // no redibujar: el doble toque se perdía
  b.innerHTML = base ? `<span>📚 Basado en la plantilla ${esc(p.escuela)} · ${esc(p.sala)}. Lo que cambies queda solo en este presupuesto.</span><button class="btn sm" id="prPlantU" type="button">Actualizar plantilla</button>`
                     : `<span>📚 Todavía no hay plantilla de ${esc(pr.escuela)} · ${esc(pr.sala)}.</span><button class="btn sm" id="prPlantU" type="button">Guardar como plantilla</button>`;
}
$("#prPlantA").addEventListener("click", e => { const b = e.target.closest("#prPlantU"); if(b) plGuardar(b); });
/* ＋ Otra lista: mismo cliente, teléfono y escuela; quedan unidas (🔗) */
$("#prOtra").onclick = () => {
  if(prVacio(pr)){ toast("Primero armá la primera lista"); return; }
  if(!prSalir()) return;
  if(!pr.grupo){ pr.grupo = pr.id; prGuardar(); }
  const b = pr, n = prNuevo(); Object.assign(n, {cliente:b.cliente, tel:b.tel, escuela:b.escuela, grupo:b.grupo});
  prAbrir(n); prGuardar(); $("#prSala").focus(); toast("🔗 Otra lista para " + (b.cliente.trim() || "el mismo cliente"));
};
/* 🔎 buscar en todas las sucursales (hoja Presupuestos) */
async function prBuscar(){
  const q = $("#prBus").value.trim();
  if(q.length < 3){ toast("Escribí al menos 3 letras o números"); $("#prBus").focus(); return; }
  if(DEMO){ toast("En la demo no hay planilla"); return; }
  try{ const r = await api("presupuestos", {q, _vis:1});
    if(r && r.error){ toast(/desconocida/.test(r.error) ? "Falta actualizar el script de la planilla (v3.58)" : r.error, 5000); return; }
    prRem = (r && r.presupuestos) || []; }
  catch(e){ toast(ERR_CONEXION[e.tipo] || "No se pudo buscar", 5000); return; }
  const ul = $("#prRemoto"); ul.hidden = false;
  ul.innerHTML = prRem.map((x,i) => `<li data-r="${i}"><span class="n">${esc(x.cliente || "Sin nombre")}${x.estado && EST[x.estado] ? " " + EST[x.estado].split(" ")[0] : x.vendido ? " ✓" : ""}</span><span class="t">${money(x.lista)}</span><span></span>
    <span class="sub">🏪 ${esc(x.sucursal ? SUC_LBL(x.sucursal) : "")} · ${new Date(x.mod).toLocaleDateString("es-AR",{day:"2-digit",month:"2-digit"})}${x.tel ? " · 📞 "+esc(x.tel) : ""}${x.escuela ? " · "+esc(x.escuela) : ""}${x.sala ? " "+esc(x.sala) : ""}${(+x.n||1)>1 ? " · ×"+x.n : ""}${x.vendido ? " · vendido" : ""}</span></li>`).join("")
    || `<li class="sub" style="cursor:default">No hay presupuestos con «${esc(q)}».</li>`;
}
$("#prBusBtn").onclick = prBuscar;
$("#prBus").addEventListener("keydown", e => { if(e.key === "Enter"){ e.preventDefault(); e.stopPropagation(); prBuscar(); } });
$("#prRemoto").addEventListener("click", e => {
  const li = e.target.closest("li[data-r]"); if(!li) return; const x = prRem[+li.dataset.r]; if(!x || !prSalir(x.id)) return;
  const loc = presus.find(y => y.id === x.id);
  prAbrir(loc && loc.mod >= x.mod ? loc : {...prNuevo(), ...x, vendido: x.vendido ? (x.vendidoTs || Date.now()) : 0});
  toast("📝 Presupuesto abierto" + (x.sucursal && x.sucursal !== cfg.suc ? " · es de " + SUC_LBL(x.sucursal) : ""));
});

/* ---------- v3.66 · 💰 SEÑA · ESTADOS · 🧾 NOTA DE PEDIDO ----------
   Seña: se cobra como una venta más (línea "Seña", categoría SEÑA, sin descuento, cualquier medio): entra al cierre y al cruce con el banco.
   Al cobrarla el presupuesto queda 💰 Señado y su precio congelado. Al retirar, "Pasar a la venta" suma todas las listas del cliente
   y resta la seña (línea en negativo): el % por medio se elige ahí, según cómo paga el saldo. Al cobrar → ✅ Entregado. */
const senaDef = () => +((cat && cat.config && cat.config.sena) || 0) || 10000;
const prDelGrupo = x => { const g = x.grupo ? presus.filter(y => y.grupo === x.grupo && !y.vendido && y.estado !== "No aceptó" && y.items.length) : [];
  return [x, ...g.filter(y => y.id !== x.id)].filter(y => y.items.length && !y.vendido); };
function prEncolar(id){ if(DEMO) return; if(queue.some(q => q.tipo === "presupuesto" && q.id === id)) flush(); else encolar("presupuesto", id); }
function prMarcar(id, cambios){
  const y = presus.find(z => z.id === id); if(!y) return;
  Object.assign(y, cambios, {mod: Date.now()}); if(pr && pr.id === id) Object.assign(pr, cambios, {mod: y.mod});
  guardar("presus", presus); prEncolar(id); if(pr) renderPresu();
}
function prTrasVenta(s, lineas){
  lineas.forEach(l => { if(l.presuSena) prMarcar(l.presuSena, {estado:"Señado", sena:{monto:Math.round(l.precio), medio:s.medio, ts:s.ts, venta:s.id}}); });
  const pos = lineas.filter(l => subt(l) > 0).reduce((a, l) => a + subt(l), 0), neg = lineas.filter(l => subt(l) < 0).reduce((a, l) => a - subt(l), 0);
  [...new Set(lineas.filter(l => l.presu).map(l => l.presu))].forEach(id => {
    const ls = lineas.filter(l => l.presu === id);
    if(ls.some(l => l.pagaYa)){                                                                // v3.95: 💳 la pagó entera y queda para armar
      const lista = ls.reduce((a, l) => a + subt(l), 0), monto = pos > 0 ? Math.round((s.total + neg) * lista / pos) : 0;
      prMarcar(id, {estado:"Pagado", pago:{monto, lista:Math.round(lista), f: lista > 0 ? monto / lista : 1, medio:s.medio, ts:s.ts || Date.now(), venta:s.id}});
      return; }
    prMarcar(id, {estado:"Entregado", vendido: s.ts || Date.now()}); prPendiente(id); });   // v3.73 · v3.78
}
/* v3.78 · lo marcado "⏳ se entrega después" pasa a un presupuesto nuevo del mismo cliente, con el precio congelado: cuando llega, se trae con F3 y se cobra */
function prPendiente(id){
  const x = presus.find(z => z.id === id); if(!x) return;
  const its = x.items.filter(l => l.fa && l.fa.e === "despues" && +l.fa.q > 0).map(l => { const {fa, reemp, ...o} = l; return {...o, cant:+l.fa.q}; });
  if(!its.length || presus.some(z => z.origen === id)) return;
  const n = {...prNuevo(), id:"P-" + Date.now().toString(36) + "p", cliente:x.cliente, tel:x.tel, escuela:x.escuela, sala:x.sala, retira:x.retira, grupo:x.grupo || x.id,
    descEfe:x.descEfe, descTra:x.descTra, items:its, origen:id, nota:`⏳ Pendiente de ${id}: lo que faltó al retirar (precio de la lista)`};
  presus.unshift(n); guardar("presus", presus); prEncolar(n.id);
  toast(`⏳ Quedó pendiente lo que faltó (${its.length} producto${its.length > 1 ? "s" : ""}): presupuesto ${n.id}. Cuando llegue, F3 y se cobra`, 8000);
}
function renderEstado(){
  if(!pr) return;
  const e = pr.estado || "", b = $("#prEst"), grp = prDelGrupo(pr);
  b.hidden = !e && !(pr.avisos || []).length; b.classList.toggle("no", e === "No aceptó");   // v3.80: también si ya se avisó
  if(!b.hidden) b.innerHTML = `<span><b>${EST[e] || e}</b>${pr.sena ? ` · ${pr.sena.medio === "sin" ? "🤝 sin seña" + (pr.sena.por ? " (autorizó " + esc(pr.sena.por) + ")" : "") : money(pr.sena.monto) + " " + esc(MEDIO_TXT[pr.sena.medio] || pr.sena.medio)} el ${new Date(pr.sena.ts).toLocaleDateString("es-AR",{day:"2-digit",month:"2-digit"})} · precio congelado` : ""}${esComun(pr) ? (pr.vence ? ` · válido hasta el ${fechaAR(pr.vence)}` : "") : pr.retira === "ENVIO" ? ` · 🚚 envío${pr.dir ? " a " + esc(pr.dir) : " (falta la dirección)"}` : ` · retira en ${esc(SUC_LBL(pr.retira))}`}${pr.avisos && pr.avisos.length ? ` · 📲 ${esc(waUlt(pr))}` : ""}</span>`;
  $("#prSena").hidden = !!(pr.sena || pr.pago || pr.vendido || e === "No aceptó" || esComun(pr));   // v3.90: común sin seña
  $("#prArm").hidden = !((pr.sena || pr.pago) && !pr.vendido);                              // v3.95: también la pagada entera                                           // v3.78: se arma lo señado
  $("#prArm").textContent = pr.armado ? (pr.armado.ok ? "✅ Armado" : "⚠️ Armado con faltantes") : "📦 Armado";
  $("#prNoAc").hidden = !!(pr.sena || pr.pago || pr.vendido);                                          // v3.68: "No aceptó" se puede deshacer
  $("#prNoAc").textContent = e === "No aceptó" ? "↩ Volver a presupuestado" : "❌ No aceptó";
  $("#prSena").textContent = `💰 Señar ${money(senaDef())}`;
  renderSig();
  const g = $("#prGrp"), otras = grp.length - 1, senaT = grp.reduce((a,x) => a + (x.sena ? +x.sena.monto || 0 : 0), 0);
  g.hidden = !(otras > 0 || senaT > 0) || !!pr.vendido;
  if(!g.hidden) g.innerHTML = `<span>${otras > 0 ? `🔗 Pasa a la venta junto con ${otras} lista${otras > 1 ? "s" : ""} más de ${esc(pr.cliente || "este cliente")} (total lista ${money(grp.reduce((a,x) => a + prTotal(x), 0))})` : ""}${otras > 0 && senaT ? " · " : ""}${senaT ? `se descuenta la seña: −${money(senaT)}` : ""}</span>`;
}
/* v3.94 · ▶ un solo botón grande con lo que toca ahora; lo demás en «⋯ Más» */
let accAb = false;
function prSigId(x){
  if(!x.items.length || x.vendido || x.estado === "No aceptó") return "";
  if(esComun(x)) return waLast(x, "D") ? "" : "prWA";
  if(!x.sena && !x.pago) return waLast(x, "D") ? "prSena" : "prWA";
  if(!x.armado) return (x.notaN || 0) > 0 ? "prArm" : "prNotaP";
  return waLast(x, "H") ? "" : "prWA";
}
function renderSig(){
  const box = $("#prSigB"), vieja = box.firstElementChild, id = prSigId(pr);
  if(vieja && vieja.id !== id){ vieja.classList.remove("sig"); $("#" + vieja.dataset.home).insertBefore(vieja, $("#" + vieja.dataset.home).children[+vieja.dataset.pos] || null); }
  if(id && !box.firstElementChild){ const b = $("#" + id), fila = b.parentElement;
    if(!fila.id) fila.id = "prAccF" + [...document.querySelectorAll("#tab-presu .pr-acc")].indexOf(fila);
    b.dataset.home = fila.id; b.dataset.pos = [...fila.children].indexOf(b); b.classList.add("sig"); b.hidden = false; box.appendChild(b); }
  $("#prVaciar").hidden = !pr.items.length || !!pr.sena || !!pr.pago || !!pr.vendido;
  $("#prNotaP").hidden = !esComun(pr) && !pr.sena && !pr.pago;                               // v3.95: la nota sirve para armar: recién con seña
  $("#prSinSena").hidden = $("#prSena").hidden;
  $("#prNoLleva").hidden = !(pr.vendido && pr.estado === "Entregado" && !esComun(pr) && !pr.armado && !pr.pago && !pr.origen);   // v3.95: ventas de antes de «¿Se lleva la lista?»                  // v3.95: con seña no se vacía (se corrige producto por producto)
  const n = pr.items.length ? [...document.querySelectorAll("#tab-presu .pr-acc .btn")].filter(b => !b.hidden).length : 0;   // vacío: no hay nada para hacer
  $("#prMasA").hidden = !n; $("#prMasA").textContent = accAb ? "▴ Menos" : "⋯ Más";
  $("#prMasA").setAttribute("aria-expanded", String(accAb)); $("#tab-presu").classList.toggle("acc-ab", accAb);
}
$("#prMasA").onclick = () => { accAb = !accAb; renderSig(); };
$("#prVaciar").onclick = e => dobleToque(e.currentTarget, "¿Sacar todos los productos?", () => {   // v3.95
  pr.items = []; pr.plant = ""; prGuardar(); accAb = false; renderPresu(); $("#pq").focus();
  toast("🗑️ Presupuesto vacío: el cliente y sus datos quedan");
});

/* ---------- v3.80 · 📲 WHATSAPP: las respuestas rápidas de siempre (las pasó Roman 26/11) con nombre y montos.
   Abre WhatsApp Web SIEMPRE en la misma pestaña ("whatsapp") para no tenerlo abierto dos veces. Lo mandado queda en pr.avisos (viaja a la planilla) ---------- */
const WA_K = {C:"Condiciones", D:"Presupuesto + imagen", E:"Cómo señar", F:"Gracias por la seña", G:"En armado", H:"Lista lista", L:"Llegó lo pendiente", R:"Recordatorio · sin seña", X:"Reintentar (no aceptó)", P:"Recordar retiro"};
const waNom = x => { const n = String(x.cliente || "").trim().split(/\s+/)[0] || ""; return n ? n[0].toUpperCase() + n.slice(1).toLowerCase() : ""; };
const waEsc = x => [x.escuela, x.sala].filter(Boolean).join(" ");
const waLast = (x, k) => Math.max(0, ...((x.avisos || []).filter(a => a.t === k).map(a => +a.ts || 0)));
const waUlt = x => { const a = (x.avisos || []).slice(-1)[0]; return a ? `${WA_K[a.t] || a.t} ${new Date(a.ts).toLocaleDateString("es-AR", {day:"2-digit", month:"2-digit"})}${a.por ? " · " + a.por.split(" ")[0] : ""}` : ""; };
const waVence = x => x.vence ? fechaAR(x.vence) : new Date((+x.creado || Date.now()) + 10 * 864e5).toLocaleDateString("es-AR", {day:"2-digit", month:"2-digit"});
function waTexto(k, x){
  if(esComun(x)){ const o = prOpciones(x), n = waNom(x);                                   // v3.90: un solo mensaje, presupuesto + imagen
    return `Hola${n ? " " + n : ""}! 👋 Te pasamos el presupuesto que nos pediste:\n${o.map(z => `${z.k === "efe" ? "💵" : z.k === "tra" ? "🏦" : "💳"} ${z.l.replace(/ \(.*\)$/, "")}: ${money(z.total)}`).join("\n")}\nLos precios son válidos hasta el ${waVence(x)}. Cuando quieras pasás por cualquiera de nuestros locales o nos escribís por acá 😊`; }
  const o = prOpciones(x), tot = c => (o.find(z => z.k === c) || {}).total, e = +x.descEfe || 0, t = +x.descTra || 0, n = waNom(x);
  const envio = x.retira === "ENVIO", c = prContacto(x), hor = ((TK_INFO.sucursales[RETIRA.includes(x.retira) ? x.retira : "FALCON"] || {}).hor || "");
  const lugar = `${hor ? "de " + hor + " " : ""}en ${c.dir || c.suc}`;
  const falt = prFaltan(x).filter(l => l.fa.e !== "saca").map(l => `${l.fa.q} ${l.nombre}`);
  if(k === "C") return `Hola${n ? " " + n : ""} ¿Cómo estás? 😌\nAntes de pasarte los detalles te contamos que:\n\nArmamos el presupuesto con TODOS LOS ELEMENTOS DE LIBRERÍA  que nos piden las maestras al MEJOR PRECIO.  📝🎨\n\nNO INCLUIMOS:\n- Elementos de MERCERÍA (Telas/cintas/totora)🧶 \n- Artículos HIGIENE (Papel H/servilletas/jabón líquido)🧻🧴\n\nTambién tenes que saber que el precio final de la lista, puede llegar a cambiar si nos falta algún artículo o si hay que realizar un cambio. Siempre que haya algún cambio te vamos a consultar si te parece bien.\n\nTU SEÑA ❄️CONGELA EL PRECIO 🧊, del presupuesto durante 30 días.\n Tenés hasta 10 DÍAS PARA SEÑAR y congelar este presupuesto, pero no te demores porque puede haber cambios de precios.`;
  if(k === "D") return `📋Este es el presupuesto de tu lista${waEsc(x) ? " (" + waEsc(x) + ")" : ""}. \nEl precio que figura es el de LISTA y podes abonarlo con T de Credito.${t ? `\n- Si abonas por 💱 transferencia  tenes un ${t}% DE DESCUENTO` : ""}${e ? `\n- Si abonas en 💵 EFECTIVO (billete) tenes un ${e}% DE DESCUENTO.` : ""}\nAsi que te quedaria en:\n💳 Lista: ${money(tot("lista"))}${t ? `\n💱 Transferencia: ${money(tot("tra"))}` : ""}${e ? `\n💵 Efectivo: ${money(tot("efe"))}` : ""}`;
  if(k === "E") return `Para congelarte el precio y comenzar a armar tu lista precisamos una seña de ${money(senaDef())} que podés transferir (Alias: LIBRE.LITA) o abonar en cualquiera de nuestros locales.\nPreparamos todo y te avisamos cuando esta lista para ${envio ? "enviártela" : "enviar o retirar"}.`;
  if(k === "F") return `Muchas gracias por confiar en nosotros! 😁\nLas listas se arman en orden de recepción así que ni bien tengamos la tuya para ${envio ? "enviarla" : "retirar o enviarla"} te escribimos por acá`;
  if(k === "G") return `Tu lista esta en proceso de armado, ni bien la tengamos preparada te avisamos por aca😀`;
  if(k === "H") return (envio ? `Hola${n ? " " + n : ""}! Tu lista ya esta armada 🙌 ¿Qué día te queda bien que te la llevemos${x.dir ? " a " + x.dir : ""}?` : `Hola! Tu lista ya esta armada para que la retires cuando quieras`)
    + (falt.length ? `\nTe contamos que nos faltó: ${falt.join(", ")}. ${x.items.some(l => l.fa && l.fa.e === "despues") ? "Te lo damos ni bien llegue." : ""}` : "")
    + (e ? `${envio || falt.length ? "\nT" : ", t"}e recordamos que el descuento del ${e}% es solo en billete.` : falt.length ? "" : ".") + (envio ? "" : `\nTe esperamos ${lugar}😀`);
  if(k === "L") return `Hola${n ? " " + n : ""}! Ya llegó lo que faltaba de tu lista 🙌 ${envio ? "Coordinamos el envío: ¿qué día te queda bien?" : `Podés pasar a retirarlo ${lugar}😀`}`;
  if(k === "R") return `Hola${n ? " " + n : ""}! ¿Pudiste ver el presupuesto de la lista${waEsc(x) ? " de " + waEsc(x) : ""}? Te recordamos que tenés hasta el ${waVence(x)} para señar y congelar el precio ❄️. Cualquier duda nos escribís por acá 😊`;
  if(k === "X") return `Hola${n ? " " + n : ""}! ¿Cómo estás? Si todavía no resolviste la lista${waEsc(x) ? " de " + waEsc(x) : ""}, podemos armártela con lo que necesites o ajustar el presupuesto. Avisanos y lo vemos 😊`;
  if(k === "P") return `Hola${n ? " " + n : ""}! Te recordamos que tu lista${waEsc(x) ? " de " + waEsc(x) : ""} ya está lista para retirar. Te esperamos ${lugar}😀`;
  return "";
}
function waSugerido(x){
  if(esComun(x)) return "D";                                                                // v3.90
  if(/^⏳ Pendiente/.test(x.nota || "")) return "L";
  if(x.armado) return waLast(x, "H") < x.armado.ts ? "H" : x.retira === "ENVIO" ? "H" : "P";
  if(x.sena) return waLast(x, "F") || x.sena.medio === "sin" ? "G" : "F";
  if(x.estado === "No aceptó") return "X";
  if(!waLast(x, "C")) return "C";
  if(!waLast(x, "D")) return "D";
  return waLast(x, "E") ? "R" : "E";
}
let waK = "D", waTodos = false;
function waRel(x){                                                                            // v3.95: los mensajes que tienen sentido en ese estado
  if(esComun(x)) return ["D"];
  if(/^⏳ Pendiente/.test(x.nota || "")) return ["L"];
  if(x.vendido) return ["L"];
  if(x.armado) return ["H","P"];
  if(x.sena || x.pago) return ["F","G"];
  if(x.estado === "No aceptó") return ["X"];
  return ["C","D","E","R"];
}
function waNum(t){
  let d = String(t || "").replace(/\D/g, "").replace(/^0+/, "");
  if(d.startsWith("549")) return d.length >= 12 ? d : "";
  if(d.startsWith("54")) d = d.slice(2);
  return d.length === 10 ? "549" + d : "";
}
function waAbrir(k){
  if(!pr || !pr.items.length){ toast("El presupuesto está vacío"); return; }
  waK = k || waSugerido(pr); waTodos = false;
  $("#waTit").textContent = `📲 WhatsApp · ${pr.cliente || "Sin nombre"}${esComun(pr) ? " · presupuesto común" : waEsc(pr) ? " · " + waEsc(pr) : ""}`;
  $("#waOverlay").hidden = false; waElegir(waK); $("#waOpen").disabled ? $("#waCopy").focus() : $("#waOpen").focus();
}
function waElegir(k){
  waK = k; const sug = waSugerido(pr);
  const rel = waRel(pr), todas = Object.keys(WA_K).filter(c => !esComun(pr) || c === "D");
  $("#waL").innerHTML = todas.filter(c => waTodos || rel.includes(c) || c === k).map(c => { const u = waLast(pr, c);
    return `<li data-k="${c}" role="option" aria-selected="${c === k}"><span>${c} · ${WA_K[c]}</span><small class="${u ? "ok" : ""}">${u ? "✓ " + new Date(u).toLocaleDateString("es-AR", {day:"2-digit", month:"2-digit"}) + " " + hm(new Date(u)) : c === sug ? "sugerido" : ""}</small></li>`; }).join("");
  if(!waTodos && todas.some(c => !(rel.includes(c) || c === k))) $("#waL").insertAdjacentHTML("beforeend", `<li class="wa-todos" data-todos="1" role="option"><span>▾ Ver todos los mensajes</span></li>`);
  $("#waTxt").value = waTexto(k, pr);
  const num = waNum(pr.tel);
  $("#waEst").innerHTML = !num ? "⚠️ El teléfono está incompleto: usá 📋 Copiar texto" : k === "D" ? "<b>Paso 1:</b> Abrir en WhatsApp y enviar el texto · <b>Paso 2:</b> 🖼️ Copiar imagen y <kbd>Ctrl</kbd>+<kbd>V</kbd> en el chat" : "";
  $("#waOpen").disabled = !num; $("#waImg").hidden = k !== "D";                              // v3.81: la imagen va aparte (si no, pisa el texto)
}
$("#waImg").onclick = () => {
  navigator.clipboard.write([new ClipboardItem({"image/png": prImagen(false).then(im => im.blob)})])
    .then(() => { $("#waEst").innerHTML = "✓ Imagen copiada: en el chat, <kbd>Ctrl</kbd>+<kbd>V</kbd> y enviar"; $("#waOverlay").hidden = true; toast("🖼️ Imagen copiada: Ctrl+V en el chat"); },
          () => { $("#waEst").textContent = "No se copió la imagen: usá 🖼️ Imagen del presupuesto"; });
};
function waAnotar(){
  pr.avisos = (pr.avisos || []).concat({t:waK, ts:Date.now(), por:cfg.turno ? cfg.turno.cajero : "", suc:cfg.suc || ""}).slice(-40);
  prGuardar(); renderPresu(); avContar();
}
$("#prWA").onclick = () => waAbrir();
$("#waX").onclick = () => { $("#waOverlay").hidden = true; };
$("#waL").addEventListener("click", e => { if(e.target.closest("[data-todos]")){ waTodos = true; waElegir(waK); return; } const li = e.target.closest("[data-k]"); if(li) waElegir(li.dataset.k); });
$("#waOpen").onclick = () => {
  const num = waNum(pr.tel); if(!num) return;
  window.open(`https://web.whatsapp.com/send?phone=${num}&text=${encodeURIComponent($("#waTxt").value)}`, "whatsapp");   // misma pestaña siempre
  waAnotar(); toast(`📲 Anotado: ${WA_K[waK]}`);
  if(waK === "D"){ waElegir("D"); $("#waEst").innerHTML = "✓ Texto en el chat: envialo. <b>Ahora:</b> 🖼️ Copiar imagen y <kbd>Ctrl</kbd>+<kbd>V</kbd>"; $("#waImg").focus(); }   // v3.81: paso 2
  else $("#waOverlay").hidden = true;
};
$("#waCopy").onclick = async () => {
  try{ await navigator.clipboard.writeText($("#waTxt").value); waAnotar(); toast(`📋 Texto copiado y anotado: ${WA_K[waK]}`); waElegir(waK); }
  catch(e){ toast("No se pudo copiar: seleccioná el texto y Ctrl+C"); }
};
$("#waOverlay").addEventListener("keydown", e => { e.stopPropagation(); if(e.key === "Escape"){ e.preventDefault(); $("#waOverlay").hidden = true; } });

/* ---------- v3.80 · 📋 PARA AVISAR HOY: lo que pide un WhatsApp (todas las sucursales con script v3.62; si no, esta PC) ---------- */
const AV_DIAS = {R:3, P:7, X:5};
function avPend(x){
  if(!x || x.vendido || !(x.items || []).length || esComun(x)) return null;               // v3.90: el común no pide seguimiento
  const ahora = Date.now(), dd = ts => Math.floor((ahora - ts) / 864e5), dtxt = n => n <= 0 ? "hoy" : n === 1 ? "ayer" : `hace ${n} días`;
  if(x.armado){ const h = waLast(x, "H");
    if(h < x.armado.ts) return {k:"H", t:`${x.armado.ok ? "Armada" : "Armada con faltantes"} ${dtxt(dd(x.armado.ts))} · sin avisar`, ts:x.armado.ts};
    if(x.retira !== "ENVIO" && ahora - h > AV_DIAS.P * 864e5 && ahora - waLast(x, "P") > AV_DIAS.P * 864e5) return {k:"P", t:`Avisada ${dtxt(dd(h))} · no retiró`, ts:h};
    return null; }
  if(x.sena) return null;
  if(x.estado === "No aceptó") return !waLast(x, "X") && ahora - (+x.mod || 0) > AV_DIAS.X * 864e5 ? {k:"X", t:`No aceptó ${dtxt(dd(+x.mod))}`, ts:+x.mod} : null;
  const d = waLast(x, "D");
  if(!d) return ahora - (+x.creado || ahora) < 15 * 864e5 ? {k:waLast(x, "C") ? "D" : "C", t:`Presupuesto sin enviar (o no anotado) · ${dtxt(dd(+x.creado || ahora))}`, ts:+x.creado || ahora} : null;
  if(ahora - d > AV_DIAS.R * 864e5 && ahora - waLast(x, "R") > AV_DIAS.R * 864e5) return {k:"R", t:`Enviado ${dtxt(dd(d))} · sin seña · vence ${waVence(x)}`, ts:d};
  return null;
}
let avL = [];
function avContar(){ const n = presus.filter(avPend).length; $("#prAVN").hidden = !n; $("#prAVN").textContent = n; }
async function avAbrir(){
  $("#avOverlay").hidden = false; $("#avL").innerHTML = ""; $("#avInfo").textContent = "🔎 Buscando…";
  let ps = null, nota = "";
  if(!DEMO && cfg.url){ try{ const r = await api("seguimiento", {_vis:1}); if(r && Array.isArray(r.presupuestos)) ps = r.presupuestos; else nota = "Falta publicar el script v3.62: se ven solo los de esta PC. "; }catch(e){ nota = "Sin conexión: se ven solo los de esta PC. "; } }
  else if(DEMO) nota = "Demo: solo los de esta PC. ";
  const m = new Map(); presus.forEach(x => m.set(x.id, x));
  (ps || []).forEach(y => { const x = {...prNuevo(), ...y, suc:y.sucursal || y.suc || "", vendido: y.vendido ? Date.now() : 0}; const l = m.get(x.id); if(!l || (+l.mod || 0) < (+x.mod || 0)) m.set(x.id, x); });
  avL = [...m.values()].map(x => ({x, p:avPend(x)})).filter(o => o.p).sort((a,b) => "HPLRDCX".indexOf(a.p.k) - "HPLRDCX".indexOf(b.p.k) || a.p.ts - b.p.ts);
  $("#avInfo").textContent = nota + (avL.length ? `${avL.length} para avisar. Tocá el botón: se abre el presupuesto con el mensaje listo.` : "Nada pendiente 🎉");
  $("#avL").innerHTML = avL.map((o,i) => `<li><span>${esc(o.x.cliente || "Sin nombre")}${waEsc(o.x) ? " · " + esc(waEsc(o.x)) : ""}</span><button class="btn sm" data-i="${i}" type="button">${o.p.k} · ${WA_K[o.p.k]}</button>
    <small>${esc(o.p.t)}${o.x.suc ? " · 🏪 " + esc(SUC_LBL(o.x.suc)) : ""}</small></li>`).join("");
}
$("#prAV").onclick = avAbrir;
$("#avX").onclick = () => { $("#avOverlay").hidden = true; };
$("#avL").addEventListener("click", e => { const b = e.target.closest("[data-i]"); if(!b) return; const o = avL[+b.dataset.i]; if(!o) return;
  const i = presus.findIndex(z => z.id === o.x.id); if(i < 0) presus.unshift(o.x); else if((+presus[i].mod || 0) < (+o.x.mod || 0)) presus[i] = o.x;
  guardar("presus", presus); $("#avOverlay").hidden = true; prSeg = ""; prAbrir(presus.find(z => z.id === o.x.id)); waAbrir(o.p.k); });
$("#avOverlay").addEventListener("keydown", e => { e.stopPropagation(); if(e.key === "Escape"){ e.preventDefault(); $("#avOverlay").hidden = true; } });
avContar();

/* ---------- v3.78 · 📦 ARMADO: se marca solo lo que falta. Lo que falta va a 📝 Faltantes (con el N° de presupuesto). Sin el paso, todo sigue como antes ---------- */
let arIt = [];
function arAbrir(){
  if(!pr || !pr.sena || pr.vendido) return;
  arIt = pr.items.map(l => ({e: l.fa ? l.fa.e : "", q: l.fa ? +l.fa.q : prUds(pr, l)}));
  $("#arTit").textContent = `📦 Armado · ${pr.cliente || "Sin nombre"}${pr.escuela || pr.sala ? " · " + [pr.escuela, pr.sala].filter(Boolean).join(" ") : ""}${(+pr.n || 1) > 1 ? ` · ×${pr.n} listas` : ""}`;
  $("#arPor").value = (pr.armado && pr.armado.por) || (cfg.turno ? cfg.turno.cajero : "");
  arRender(); $("#arOverlay").hidden = false; $("#arOk").focus();
}
function arRender(){
  $("#arList").innerHTML = pr.items.map((l,i) => { const a = arIt[i], u = prUds(pr, l);
    return `<li class="${a.e ? "falta" : ""}"><span class="n"><b>${l.reemp ? "🔁 " : ""}${esc(l.nombre)}</b><small>${u} u.</small></span>
      <span class="seg">${[["", "✔ Está"], ["despues", "⏳ Después"], ["reemp", "🔁 Reemplazo"], ["saca", "➖ Se saca"]].map(([k,t]) => `<button type="button" data-i="${i}" data-e="${k}" aria-pressed="${a.e === k}">${t}</button>`).join("")}</span>
      ${a.e ? `<span class="q">Faltan <input data-q="${i}" inputmode="numeric" value="${a.q}"> de ${u}${a.e === "reemp" ? " · después agregá el reemplazo con el buscador (queda 🔁)" : a.e === "despues" ? " · se cobra cuando llegue" : ""}</span>` : ""}</li>`; }).join("");
  const f = arIt.filter(a => a.e).length;
  $("#arRes").textContent = f ? `${f} producto${f > 1 ? "s" : ""} con faltante` : "Está todo ✔";
}
$("#prArm").onclick = arAbrir;
$("#arList").addEventListener("click", e => { const b = e.target.closest("[data-e]"); if(!b) return; const i = +b.dataset.i;
  arIt[i].e = b.dataset.e; if(arIt[i].e && !(arIt[i].q > 0)) arIt[i].q = prUds(pr, pr.items[i]); arRender();
  const q = $("#arList").querySelector(`[data-q="${i}"]`); if(q){ q.focus(); q.select(); } });
$("#arList").addEventListener("input", e => { const i = e.target.dataset.q; if(i == null) return; const u = prUds(pr, pr.items[+i]);
  arIt[+i].q = Math.max(0, Math.min(u, Math.round(toNum(e.target.value)) || 0)); });
$("#arCancel").onclick = () => { $("#arOverlay").hidden = true; };
$("#arOk").onclick = () => {
  const por = $("#arPor").value.trim(); if(!por){ toast("Escribí quién armó"); $("#arPor").focus(); return; }
  const t = new Date(), nuevos = [];
  pr.items.forEach((l,i) => { const a = arIt[i], antes = l.fa ? l.fa.e + l.fa.q : "";
    if(a.e && a.q > 0){ l.fa = {e:a.e, q:a.q}; if(antes !== a.e + a.q && a.e !== "saca") nuevos.push(l); } else delete l.fa; });
  pr.armado = {ts:t.getTime(), por, ok: !prFaltan(pr).length};
  prGuardar(); renderPresu(); $("#arOverlay").hidden = true;
  if(cfg.suc && !DEMO) nuevos.forEach((l,k) => { const f = {id:"F-"+cfg.suc.slice(0,3)+(cfg.pc||"")+"-"+(t.getTime()+k).toString(36), fecha:ymd(t), hora:hm(t), ts:t.getTime(),
    sucursal:cfg.suc, cajero:por, cod:l.cod || "", nombre:l.nombre, cant:0, nada:false,
    obs:`📚 Lista ${pr.id} · ${pr.cliente || ""} · faltan ${l.fa.q} · ${l.fa.e === "despues" ? "se entrega después" : "se reemplazó"}`};
    faltantes.push(f); encolar("faltante", f.id); });
  if(nuevos.length) guardar("faltantes", faltantes);
  setTimeout(() => waAbrir("H"), 400);                                                      // v3.80: listo para avisar
  toast(pr.armado.ok ? "✅ Armado completo" : `⚠️ Armado con faltantes${nuevos.length ? ` · ${nuevos.length} anotado${nuevos.length > 1 ? "s" : ""} en 📝 Faltantes` : ""}. Al retirar se cobra lo entregado`, 6000);
};
$("#arOverlay").addEventListener("keydown", e => { e.stopPropagation(); if(e.key === "Escape"){ e.preventDefault(); $("#arOverlay").hidden = true; } });

/* ---------- v3.78 · 📦 TOTAL A PREPARAR: suma por producto de las listas señadas sin entregar (todas las sucursales, script v3.61).
   Sin armar: todo · armado con faltantes: solo lo "⏳ después" · armado completo: nada ---------- */
let tpFilas = [], tpLst = [];
const tpTs = x => (x.sena && +x.sena.ts) || (x.pago && +x.pago.ts) || +x.mod || 9e15;
async function tpAbrir(){
  $("#tpOverlay").hidden = false; $("#tpTabla").innerHTML = ""; $("#tpInfo").textContent = "🔎 Buscando las listas señadas…";
  let ps = null, nota = "";
  if(!DEMO && cfg.url){ try{ const r = await api("preparar", {_vis:1}); if(r && Array.isArray(r.presupuestos)) ps = r.presupuestos; else nota = "Falta publicar el script v3.61: se ven solo los de esta PC. "; }catch(e){ nota = "Sin conexión: se ven solo los de esta PC. "; } }
  else nota = DEMO ? "Demo: solo los de esta PC. " : "";
  const m = new Map(); presus.filter(x => (x.sena || x.pago) && !x.vendido).forEach(x => m.set(x.id, x));
  (ps || []).forEach(y => { const l = m.get(y.id); if(!l || (+l.mod || 0) < (+y.mod || 0)) m.set(y.id, y); });
  const lst = [...m.values()].filter(x => !x.vendido && (x.sena || x.pago || x.estado === "Señado" || x.estado === "Pagado")), g = new Map();
  let sinArmar = 0, conFalt = 0;
  lst.forEach(x => {
    if(x.armado && x.armado.ok) return;
    if(x.armado) conFalt++; else sinArmar++;
    (x.items || []).forEach(l => { const u = x.armado ? (l.fa && l.fa.e === "despues" ? +l.fa.q || 0 : 0) : prUds(x, l); if(!(u > 0)) return;
      const k = (l.libre || !l.cod || l.cod === "VAR" ? "n:" + norm(l.nombre) : "c:" + l.cod), o = g.get(k) || {nombre:l.nombre, cod:l.libre ? "" : l.cod || "", u:0, listas:new Set(), desp:0};
      o.u += u; o.listas.add(x.id); if(x.armado) o.desp += u; g.set(k, o); });
  });
  tpFilas = [...g.values()].sort((a,b) => b.u - a.u || a.nombre.localeCompare(b.nombre));
  tpLst = lst.filter(x => !(x.armado && x.armado.ok)).sort((a,b) => tpTs(a) - tpTs(b));           // v3.95: la que señó primero, primero
  $("#tpLis").innerHTML = tpLst.map((x,i) => `<li data-i="${i}"><b>${i + 1}. ${esc(x.cliente || "Sin nombre")}</b>${x.pago ? ' <span class="pill">💳 pagada</span>' : ""}${x.armado ? ' <span class="pill">⏳ faltantes</span>' : ""}
    <small class="note">${esc([x.escuela, x.sala].filter(Boolean).join(" · ") || "sin escuela")}${tpTs(x) < 9e15 ? (x.pago && !x.sena ? " · pagó el " : " · señó el ") + new Date(tpTs(x)).toLocaleDateString("es-AR",{day:"2-digit",month:"2-digit"}) : ""}${x.retira ? " · retira " + esc(SUC_LBL(x.retira)) : ""}${x.sucursal ? " · 🏪 " + esc(SUC_LBL(x.sucursal)) : ""}</small></li>`).join("")
    || `<li class="note">No hay listas señadas para armar.</li>`;
  $("#tpTot").open = false;
  $("#tpInfo").textContent = nota + (lst.length ? `${sinArmar} lista${sinArmar === 1 ? "" : "s"} señada${sinArmar === 1 ? "" : "s"} sin armar${conFalt ? ` · ${conFalt} armada${conFalt === 1 ? "" : "s"} con faltantes (cuenta solo lo ⏳ después)` : ""}.` : "No hay listas señadas pendientes.");
  $("#tpTabla").innerHTML = tpFilas.length ? `<table><tr><th>Producto</th><th class="r">Unidades</th><th class="r">Listas</th></tr>${tpFilas.map(o => `<tr><td>${esc(o.nombre)}${o.cod ? ` <small class="note">${esc(o.cod)}</small>` : ""}${o.desp ? ` <small class="note">· ⏳ ${o.desp} de faltantes</small>` : ""}</td><td class="r u">${o.u}</td><td class="r">${o.listas.size}</td></tr>`).join("")}</table>` : "";
}
$("#prTP").onclick = tpAbrir;
$("#tpLis").addEventListener("click", e => {                                                  // v3.95: tocar una lista la abre
  const li = e.target.closest("li[data-i]"); if(!li) return; const x = tpLst[+li.dataset.i]; if(!x || !prSalir(x.id)) return;
  const loc = presus.find(y => y.id === x.id); $("#tpOverlay").hidden = true;
  prAbrir(loc && (+loc.mod || 0) >= (+x.mod || 0) ? loc : {...prNuevo(), ...x});
  toast("📦 Lista abierta: imprimí la 🧾 Nota de pedido y después 📦 Armado");
});
$("#tpClose").onclick = () => { $("#tpOverlay").hidden = true; };
$("#tpPrint").onclick = () => { if(!tpFilas.length) return;
  imprimir(`<style>@page{margin:12mm}tr{break-inside:avoid}body{font-family:-apple-system,"Segoe UI",Roboto,Arial,sans-serif;font-size:12px}h1{font-size:18px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin-top:8px}th{text-align:left;font-size:10px;text-transform:uppercase;color:#555;border-bottom:1px solid #999;padding:4px}td{border-bottom:1px solid #ddd;padding:5px 4px}.r{text-align:right}.c{width:26px;text-align:center;font-size:16px}</style>
    <h1>📦 Total a preparar · listas escolares</h1><div>${esc($("#tpInfo").textContent)} · ${new Date().toLocaleString("es-AR", {hourCycle:"h23"})}</div>
    <table><tr><th class="c">✔</th><th>Producto</th><th class="r">Unidades</th><th class="r">Listas</th></tr>${tpFilas.map(o => `<tr><td class="c">☐</td><td>${esc(o.nombre)}${o.cod ? ` <small>(${esc(o.cod)})</small>` : ""}</td><td class="r"><b>${o.u}</b></td><td class="r">${o.listas.size}</td></tr>`).join("")}</table>`, "Total a preparar"); };
$("#tpOverlay").addEventListener("keydown", e => { e.stopPropagation(); if(e.key === "Escape"){ e.preventDefault(); $("#tpOverlay").hidden = true; } });

$("#prSena").onclick = () => {
  if(!prListo() || !prCompleto("señar")) return;
  if(cart.length){ toast("Terminá o poné en espera (F6) la venta en curso antes de cobrar la seña", 5000); return; }
  prGuardar(); if(!$("#cobro").hidden) closeCobro();
  cart.push({cod:"SENA", nombre:`Seña lista ${pr.escuela ? pr.escuela + " " : ""}${pr.sala || ""} · ${pr.cliente.trim()}`.replace(/\s+/g, " "), cat:"SEÑA", cant:1, precio:senaDef(), open:true, presuSena:pr.id});
  showTab("venta"); renderCart(); toast("💰 Cobrá la seña con el medio que pagó (transferencia: con el comprobante). Se puede cambiar el monto", 6000);
};
$("#prNoLleva").onclick = e => dobleToque(e.currentTarget, "¿Pasarla a Pagada, sin entregar?", () => {   // v3.95
  const s = sales.find(v => v.ts === pr.vendido && !v.anulada), lista = prTotal(pr);
  const juntas = presus.filter(z => z.vendido === pr.vendido && !esComun(z)), tot = juntas.reduce((a, z) => a + prTotal(z), 0) || lista;
  const monto = s ? Math.round(s.total * lista / tot) : lista;                                // si la venta no está en esta PC: precio de lista
  prMarcar(pr.id, {estado:"Pagado", vendido:0, pago:{monto, lista, f: lista > 0 ? monto / lista : 1, medio: s ? s.medio : "", ts: pr.vendido, venta: s ? s.id : ""}});
  toast(`💳 Queda Pagada (${money(monto)}${s ? "" : ", a precio de lista"}) · ya está en 📦 Por armar`, 6000);
});
$("#prSinSena").onclick = () => {                                                            // v3.95: amigos y clientes, sin cobrar
  if(!prListo() || !prCompleto("señar")) return;
  const quien = (prompt("🤝 Sin seña: ¿quién lo autoriza? (queda anotado)", cfg.turno ? cfg.turno.cajero : "") || "").trim();
  if(!quien){ toast("Sin nombre no se marca: tiene que quedar quién lo autorizó"); return; }
  prMarcar(pr.id, {estado:"Señado", sena:{monto:0, medio:"sin", ts:Date.now(), por:quien}}); renderPresu();
  toast(`🤝 Señado sin seña (autorizó ${quien}) · precio congelado · ya está en 📦 Por armar`, 6000);
};
$("#prNoAc").onclick = e => {
  if(pr.estado === "No aceptó"){ pr.estado = ""; prGuardar(); renderPresu(); toast("↩ Volvió a 📝 Presupuestado"); return; }   // v3.68: se marcó por error
  dobleToque(e.currentTarget, "¿Seguro?", () => { pr.estado = "No aceptó"; prGuardar(); renderPresu(); toast("❌ Marcado como no aceptado · se puede deshacer"); });
};
/* 🧾 nota de pedido: para quien arma (letra grande, casillas, 🎨 en lo que va por color: se mira la foto del WhatsApp) */
const VA_COLOR = n => /colou?r|surtid|pastel|fluo|metaliz|glitter|v\/c|varios/i.test(n || "");
$("#prNotaP").onclick = () => {
  if(!prListo()) return;
  const N = +pr.n || 1, colores = pr.items.filter(l => VA_COLOR(l.nombre)).length;
  const ahora = Date.now(), reimp = (pr.notaN || 0) > 0;                                     // v3.68: fecha de impresión y REIMPRESIÓN
  const y = presus.find(z => z.id === pr.id); [pr, y].forEach(o => { if(o){ o.notaN = (o.notaN || 0) + 1; o.notaTs = ahora; } }); guardar("presus", presus);
  const fh = new Date(ahora).toLocaleString("es-AR", {day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit", hourCycle:"h23"});
  const filas = pr.items.map(l => `<tr><td class="ck">☐</td><td class="ck">☐</td><td class="q">${l.cant * N}${N > 1 ? `<small>${l.cant} × ${N}</small>` : ""}</td><td>${esc(l.nombre)}</td><td class="co">${VA_COLOR(l.nombre) ? "🎨 ver foto" : ""}</td></tr>`).join("");
  imprimir(`<style>@page{margin:12mm}.np tr{break-inside:avoid}.np{font-family:-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#111;font-size:15px}
    .np-h{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:5px solid #111;padding-bottom:8px;margin-bottom:10px}
    .np-id{font-size:30px;font-weight:900;letter-spacing:.02em}.np-h small{display:block;font-size:13px;color:#444}
    .np-dat{display:grid;grid-template-columns:1fr 1fr;gap:4px 18px;font-size:16px;margin-bottom:10px}.np-dat b{font-size:19px}
    .np-av{border:2px solid #111;padding:6px 10px;margin:8px 0;font-size:15px;font-weight:700}
    .np table{width:100%;border-collapse:collapse}.np th{text-align:left;font-size:11px;text-transform:uppercase;color:#444;border-bottom:2px solid #111;padding:6px 4px}
    .np td{border-bottom:1px solid #bbb;padding:8px 4px;vertical-align:middle}.np .ck{width:34px;font-size:22px;text-align:center}.np-re{display:inline-block;border:2px solid #111;padding:1px 6px;margin-left:8px;font-size:13px;font-weight:900}.np .q{width:70px;font-size:20px;font-weight:800;text-align:center}
    .np .q small{display:block;font-size:10px;font-weight:400;color:#555}.np .co{width:110px;font-weight:700;white-space:nowrap}
    .np-f{display:flex;gap:28px;margin-top:26px;font-size:15px}.np-f span{flex:1;border-bottom:1px solid #111;padding-bottom:4px}
    .np-wrap{width:100%;border-collapse:collapse}.np-wrap>tbody>tr>td,.np-wrap>tfoot>tr>td{padding:0;border:0}.np-esp{height:30mm}
    .np-pie{position:fixed;left:50%;right:0;bottom:0;height:26mm;border-top:2px dashed #111;border-left:2px dashed #111;text-align:center;font-family:-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#111}
    .np-pie small{position:absolute;left:0;right:0;top:-14px;font-size:10px;color:#555}.np-pie .gir{padding-top:3mm}.np-pie i{font-style:normal;display:block;font-size:12px;color:#333}.np-pie b{display:block;font-size:32px;font-weight:900;letter-spacing:.03em;line-height:1.05}.np-pie span{display:block;font-size:15px;font-weight:800;line-height:1.15}.np-pie .gir{padding-left:16mm;padding-right:3mm}.np-pie img{position:absolute;left:3mm;top:50%;transform:translateY(-50%);width:12mm;height:12mm;object-fit:contain}.np-dob{position:fixed;left:50%;top:0;bottom:26mm;border-left:1px dashed #bbb}.np-lg{width:16mm;height:16mm;object-fit:contain;margin-right:10px;vertical-align:middle}</style>
    <div class="np-dob"></div><div class="np-pie"><small>✂ doblar por la línea · después al medio a lo largo</small><img src="${esc(new URL(LOGO_URL, location.href).href)}" alt="" onerror="this.remove()"><div class="gir"><b>${esc(String(pr.id).slice(-4).toUpperCase())}</b><span>${esc(pr.cliente)}</span><i>${[pr.escuela, pr.sala].filter(Boolean).map(esc).join(" · ")}${pr.escuela || pr.sala ? " · " : ""}${pr.retira === "ENVIO" ? "🚚 ENVÍO" : esc(SUC_LBL(pr.retira || "FALCON").toUpperCase())} · ${esc(pr.id)}</i></div></div>
    <table class="np-wrap"><tfoot><tr><td><div class="np-esp"></div></td></tr></tfoot><tbody><tr><td>
    <div class="np"><div class="np-h"><div style="display:flex;align-items:center"><img class="np-lg" src="${esc(new URL(LOGO_URL, location.href).href)}" alt="" onerror="this.remove()"><div><div class="np-id">${esc(pr.id)}</div><small>NOTA DE PEDIDO · ${esc(NEGOCIO)} · impresa el ${fh}${reimp ? `<span class="np-re">REIMPRESIÓN</span>` : ""}</small></div></div>
      <div style="text-align:right;font-size:18px"><b>${pr.retira === "ENVIO" ? "🚚 ENVÍO" + (pr.dir ? " · " + esc(pr.dir.toUpperCase()) : "") : "RETIRA EN " + esc(SUC_LBL(pr.retira || "FALCON").toUpperCase())}</b><small>${pr.sena ? `Seña ${money(pr.sena.monto)} · ${esc(MEDIO_TXT[pr.sena.medio] || pr.sena.medio)}` : "SIN SEÑA"}</small></div></div>
    <div class="np-dat"><span>Cliente: <b>${esc(pr.cliente)}</b></span><span>Tel: <b>${esc(pr.tel || "")}</b></span>
      <span>Escuela: <b>${esc(pr.escuela || "")}</b></span><span>Sala/grado: <b>${esc(pr.sala || "")}</b></span>
      ${N > 1 ? `<span style="grid-column:1/-1">Listas iguales: <b>${N}</b> (las cantidades ya están multiplicadas)</span>` : ""}
      ${pr.nota ? `<span style="grid-column:1/-1">Nota: <b>${esc(pr.nota)}</b></span>` : ""}</div>
    ${colores ? `<div class="np-av">🎨 ${colores} producto${colores > 1 ? "s van" : " va"} por color: mirá la foto que mandó el cliente por WhatsApp.</div>` : ""}
    <div style="font-size:13px;margin:4px 0 6px">Tildá <b>✔</b> lo que pusiste y <b>✖</b> lo que falta. Si algo se pasó a otro pedido, anotá al lado <b>"pasado a P-…"</b>.</div>
    <table><tr><th style="text-align:center">✔ Está</th><th style="text-align:center">✖ Falta</th><th style="text-align:center">Cant.</th><th>Producto</th><th>Color</th></tr>${filas}</table>
    <div class="np-f"><span>Armó (nombre):</span><span>Controló (nombre):</span></div></div>
    </td></tr></tbody></table>`, "Nota de pedido " + pr.id);   // v3.82: pie con N° · v4.02: pie solo en la mitad derecha (al doblar a lo largo queda afuera), logo a color, titular grande
};

/* pasa a la venta: se suma a lo que haya en la venta actual */
/* lista, efectivo o transferencia: los precios de cada línea bajan el % elegido y el cobro arranca en ese medio */
$("#prVentaBar").addEventListener("click", e => {
  const b = e.target.closest("[data-pv]"); if(!b || !prListo()) return;
  if(pr.vendido){ if(!confirm("Este presupuesto ya figura como vendido. ¿Pasarlo a la venta otra vez?")) return; pr.vendido = 0; }   // v3.73: los marcados por error (v3.66–3.72)
  prGuardar(); prAVenta(presus.find(z => z.id === pr.id) || pr);
});
/* v3.70–3.74 · pasa a la venta todas las listas del cliente (🔗) a precio de lista, con su % por medio y − seña.
   otros: listas del mismo grupo que vinieron de la planilla (📥 Traer). Se suma a lo que haya en la venta actual */
function prAVenta(base, otros = [], lleva){
  [base, ...otros].forEach(y => { const i = presus.findIndex(z => z.id === y.id); if(i < 0) presus.unshift(y); else if((+presus[i].mod || 0) < (+y.mod || 0)) presus[i] = y; });
  base = presus.find(z => z.id === base.id) || base;
  if(!$("#cobro").hidden) closeCobro();
  const enCarro = new Set(cart.filter(l => l.presu).map(l => l.presu));                    // v3.73: no se suma dos veces la misma lista
  const todas = prDelGrupo(base).filter(x => !enCarro.has(x.id)), senas = [];
  if(!todas.length){ if(pr && pr.id === base.id) prAbrir(null); showTab("venta"); renderCart(); toast("Esa lista ya está en la venta"); return; }
  const mal = todas.find(x => x.items.some(l => !(l.precio > 0) || !(l.cant > 0)));        // línea sin precio: se abre para completarla
  if(mal){ guardar("presus", presus); showTab("presu"); prAbrir(mal); prListo(); return; }
  const pag = todas.filter(x => x.pago && x.estado === "Pagado");                            // v3.95: 💳 ya pagadas: se entregan, no se cobran de nuevo
  if(pag.length){
    const sin = pag.find(x => !x.armado && !x.origen);   // lo pendiente que llegó se entrega directo if(sin){ showTab("presu"); prAbrir(sin); toast("💳 Esta lista está pagada pero todavía no se armó: primero 🧾 Nota de pedido y 📦 Armado", 7000); return; }
    pag.forEach(prEntregarPagada); const resto = todas.filter(x => !pag.includes(x));
    if(!resto.length){ guardar("presus", presus); if(pr && pag.some(x => x.id === pr.id)) prAbrir(null); renderPresu(); return; }
    return prAVenta(resto[0], resto.slice(1), lleva);
  }
  if(lleva === undefined && todas.some(x => !esComun(x) && !x.armado)){                      // v3.95: lista sin armar → ¿se la lleva o la deja pagada?
    $("#llTxt").textContent = `${todas.map(x => x.cliente || "Sin nombre").filter((v,i,a) => a.indexOf(v) === i).join(", ")} · ${todas.length > 1 ? todas.length + " listas" : [todas[0].escuela, todas[0].sala].filter(Boolean).join(" ") || "lista"} · todavía no se armó.`;
    $("#llSi").onclick = () => { $("#llOverlay").hidden = true; prAVenta(base, otros, true); };
    $("#llNo").onclick = () => { $("#llOverlay").hidden = true; prAVenta(base, otros, false); };
    $("#llOverlay").hidden = false; $("#llNo").focus(); return;
  }
  todas.forEach(x => {
    const pd = esComun(x) ? undefined : {efectivo: +x.descEfe || 0, transf: +x.descTra || 0};   // v3.70: el % viaja con cada línea · v3.90: común = descuentos de la caja
    const cd = esComun(x) && prCliDesc(x); if(cd && !descCli){ descCli = {tipo:"cliente", pct:cd.pct, motivo:cd.nombre}; descOn = true; }
    const ya = lleva === false && !esComun(x) && !x.armado;                                  // v3.95: se paga todo, se arma después
    cart.push(...x.items.filter(l => prEntrega(x, l) > 0).map(l => ({cod:l.cod, nombre:l.nombre, cat:l.cat, cant:prEntrega(x, l), precio:Math.round(l.precio), open:false, presu:x.id, ...(pd ? {pd} : {}), ...(ya ? {pagaYa:1} : {}),
      ...(l.combo ? {combo:l.combo} : {})})));                                               // v3.78: lo que falta no se cobra
    if(x.sena && x.sena.monto > 0) senas.push({cod:"SENA", nombre:`Seña ya pagada${x.sena.ts ? " el " + new Date(x.sena.ts).toLocaleDateString("es-AR", {day:"2-digit", month:"2-digit"}) : ""}${x.sena.medio ? " · " + (MEDIO_TXT[x.sena.medio] || x.sena.medio) : ""}${x.escuela || x.sala ? " (" + [x.escuela, x.sala].filter(Boolean).join(" ") + ")" : ""}`, cat:"SEÑA", cant:1, precio:-Math.round(x.sena.monto), open:false, presu:x.id});
    x.mod = Date.now();                                                                      // v3.73: vendido se marca al cobrar (prTrasVenta)
  });
  cart.push(...senas); medioPreset = null;                                                   // v3.70: el medio se elige en el cobro
  guardar("presus", presus); todas.forEach(x => prEncolar(x.id));
  if(pr && todas.some(x => x.id === pr.id)) prAbrir(null);
  showTab("venta"); renderCart();
  toast(lleva === false ? "💳 Cobrala entera: queda pagada en 📦 Por armar y al retirar no se cobra de nuevo" : `📝 ${todas.length > 1 ? todas.length + " listas pasadas" : "Presupuesto pasado"} a la venta${senas.length ? " · seña descontada" : ""} · el descuento sale al elegir el medio`, 6000);
}
/* v3.95 · 💳 entregar una lista ya pagada: no se cobra. Lo ⏳ que falta queda pendiente y también pagado;
   lo que se sacó o se cambió por algo más barato queda como saldo a favor (por ahora lo carga el encargado en Cuenta corriente) */
function prEntregarPagada(x){
  const f = x.pago.f || 1, desp = x.items.filter(l => l.fa && l.fa.e === "despues").reduce((a, l) => a + (+l.fa.q || 0) * l.precio, 0);
  const lleva = x.items.reduce((a, l) => a + subt({...l, cant:prEntrega(x, l)}), 0);
  const dif = Math.round((lleva + desp) * f) - (+x.pago.monto || 0);
  prMarcar(x.id, {estado:"Entregado", vendido:Date.now(), ...(dif < -50 ? {saldoFavor:-dif} : {})}); prPendiente(x.id);
  const n = presus.find(z => z.origen === x.id);
  if(n && !n.pago){ const v = n.items.reduce((a, l) => a + subt(l), 0); n.estado = "Pagado"; n.pago = {monto:Math.round(v * f), lista:Math.round(v), f, medio:x.pago.medio, ts:Date.now(), venta:x.pago.venta};
    n.nota = `⏳ Pendiente de ${x.id}: YA PAGADO, se entrega sin cobrar`; n.mod = Date.now(); guardar("presus", presus); prEncolar(n.id); }
  if(dif < -50) alert(`💳 ${x.cliente || "El cliente"} tiene ${money(-dif)} a favor (se sacó o se cambió algo).\nAvisale al encargado para cargarlo en Cuenta corriente.`);
  else if(dif > 50) alert(`💳 Lo que se lleva vale ${money(dif)} más de lo que pagó (reemplazos más caros).\nCobrá esa diferencia en la venta.`);
  toast(`✅ Lista de ${x.cliente || "cliente"} entregada · ya estaba pagada${n ? " · lo que faltó queda pendiente, también pagado" : ""}`, 7000);
}

/* ---------- v3.74 · 📥 TRAER PRESUPUESTO (Venta, F3) ----------
   Busca en esta PC y, con 3+ letras o números, en todas las sucursales (planilla). Trae todas las listas del cliente − seña.
   No agrega nada al camino de la venta común: es un botón chico y una tecla */
let trL = [], trTodo = [], trSel = 0, trT = null, trRem = [];
const trPend = x => !!(x && x.items && x.items.length && !x.vendido && x.estado !== "No aceptó");
const trTxt = x => norm([x.cliente, x.id, x.escuela, x.sala].join(" ")) + " " + String(x.tel || "").replace(/\D/g, "");
function trFiltrar(){
  const q = norm($("#trQ").value).trim(), toks = q.split(/\s+/).filter(Boolean), m = new Map();
  presus.filter(x => x.items && x.items.length).forEach(x => m.set(x.id, x));
  trRem.forEach(y => { const x = {...prNuevo(), ...y, suc:y.sucursal || y.suc || "", vendido: y.vendido ? (y.vendidoTs || Date.now()) : 0};
    const l = m.get(x.id); if(!l || (+l.mod || 0) < (+x.mod || 0)) m.set(x.id, x); });
  trTodo = [...m.values()];
  trL = trTodo.filter(x => toks.length ? toks.every(t => trTxt(x).includes(t)) : trPend(x))
    .sort((a,b) => (trPend(b) - trPend(a)) || ((b.sena ? 1 : 0) - (a.sena ? 1 : 0)) || ((+b.mod || 0) - (+a.mod || 0))).slice(0, 30);
  trSel = Math.max(0, trL.findIndex(trPend)); trRender();
}
function trRender(){
  const grp = x => x.grupo ? trTodo.filter(y => y.grupo === x.grupo && y.id !== x.id && trPend(y)).length : 0;
  $("#trList").innerHTML = trL.map((x,i) => `<li data-i="${i}" role="option" aria-selected="${i === trSel}" class="${trPend(x) ? "" : "off"}"><span class="n">${esc(x.cliente || "Sin nombre")} ${EST[x.estado || ""] ? EST[x.estado || ""].split(" ")[0] : ""}</span><span class="t">${money(prTotal(x))}</span><span></span>
    <span class="sub">${esc(x.id)}${x.escuela || x.sala ? " · " + esc([x.escuela, x.sala].filter(Boolean).join(" ")) : ""}${x.tel ? " · 📞 " + esc(x.tel) : ""}${x.suc ? " · 🏪 " + esc(SUC_LBL(x.suc)) : ""} · ${new Date(+x.mod || Date.now()).toLocaleDateString("es-AR", {day:"2-digit", month:"2-digit"})}${x.sena ? " · 💰 seña " + money(x.sena.monto) : ""}${grp(x) ? ` · 🔗 + ${grp(x)} lista${grp(x) > 1 ? "s" : ""}` : ""}${trPend(x) ? "" : x.vendido ? " · ya entregado" : " · no aceptó"}</span></li>`).join("")
    || `<li class="sub" style="cursor:default">${$("#trQ").value.trim() ? "No hay presupuestos con «" + esc($("#trQ").value.trim()) + "»" : "No hay presupuestos pendientes en esta PC. Escribí el nombre o el teléfono para buscar en todas las sucursales."}</li>`;
  const s = $("#trList").querySelector('[aria-selected="true"]'); if(s) s.scrollIntoView({block:"nearest"});
}
async function trBuscarRem(){
  const q = $("#trQ").value.trim();
  if(q.length < 3 || DEMO || !cfg.url){ $("#trInfo").textContent = DEMO ? "Demo: solo los presupuestos de esta PC." : q.length < 3 ? "Con 3 letras o números busca también en todas las sucursales." : "Sin conexión: solo los de esta PC."; return; }
  $("#trInfo").textContent = "🔎 Buscando en todas las sucursales…";
  try{ const r = await api("presupuestos", {q, _vis:1}); if(q !== $("#trQ").value.trim()) return;
    if(r && r.error){ $("#trInfo").textContent = r.error; return; }
    trRem = (r && r.presupuestos) || []; $("#trInfo").textContent = "✓ Buscado también en todas las sucursales"; trFiltrar(); }
  catch(e){ $("#trInfo").textContent = "No se pudo buscar en la planilla: se ven solo los de esta PC."; }
}
function trAbrir(){
  if(ccEdit){ toast("Estás modificando una venta a cuenta: terminala o cancelala antes"); return; }
  if(!$("#cobro").hidden) closeCobro();
  trRem = []; $("#trQ").value = ""; $("#trInfo").textContent = "Con 3 letras o números busca también en todas las sucursales.";
  trFiltrar(); $("#trOverlay").hidden = false; $("#trQ").focus();
}
function trCerrar(){ $("#trOverlay").hidden = true; clearTimeout(trT); focusQ(); }
function trElegir(){
  const x = trL[trSel]; if(!x) return;
  if(!trPend(x)){ toast(x.vendido ? "Ese presupuesto ya se entregó" : "Ese presupuesto está como «No aceptó»: abrilo en 📝 Presupuestos para volverlo a presupuestado", 5000); return; }
  $("#trOverlay").hidden = true; clearTimeout(trT);
  prAVenta(x, x.grupo ? trTodo.filter(y => y.grupo === x.grupo && y.id !== x.id && trPend(y)) : []);
  focusQ();
}
$("#bTraer").onclick = trAbrir;
$("#trCancel").onclick = trCerrar;
$("#trOk").onclick = trElegir;
$("#trQ").addEventListener("input", () => { trFiltrar(); clearTimeout(trT); trT = setTimeout(trBuscarRem, 600); });
$("#trList").addEventListener("click", e => { const li = e.target.closest("li[data-i]"); if(!li) return; trSel = +li.dataset.i; trRender(); trElegir(); });
$("#trOverlay").addEventListener("keydown", e => {
  e.stopPropagation();
  if(e.key === "Escape"){ e.preventDefault(); trCerrar(); }
  else if(e.key === "ArrowDown" || e.key === "ArrowUp"){ e.preventDefault(); if(trL.length){ trSel = (trSel + (e.key === "ArrowDown" ? 1 : trL.length - 1)) % trL.length; trRender(); } }
  else if(e.key === "Enter"){ e.preventDefault(); if(e.target.id === "trCancel") trCerrar(); else trElegir(); }
});

/* ---------- v3.74 · 📝 VENTA → PRESUPUESTO: lo cargado pasa a un presupuesto nuevo o se suma a uno pendiente. La venta queda vacía ---------- */
let vpL = [], vpSel = 0;
function renderAPresu(){ $("#bAPresu").hidden = !cart.length || cart.some(l => l.presu || ES_SENA(l)) || !!ccEdit; }
function vpAbrir(){
  if(ccEdit){ toast("Estás modificando una venta a cuenta: terminala o cancelala antes"); return; }
  if(!cart.length){ toast("La venta está vacía"); return; }
  if(cart.some(l => l.presu || ES_SENA(l))){ toast("Esta venta trae un presupuesto o una seña: cobrala o vaciala antes", 5000); return; }
  if(cart.some(l => !(l.precio > 0) || !(l.cant > 0))){ toast("Falta precio o cantidad en una línea"); return; }
  if(!$("#cobro").hidden) closeCobro();
  vpL = [null, ...presus.filter(trPend).slice(0, 8)]; vpSel = 0;
  const u = cart.reduce((a,l) => a + (+l.cant || 0), 0);
  $("#vpInfo").textContent = `${cart.length} producto${cart.length > 1 ? "s" : ""} · ${u} u. · ${money(total())}. Queda en 📝 Presupuestos y la venta se vacía.`;
  vpRender(); $("#vpOverlay").hidden = false; $("#vpOk").focus();
}
function vpRender(){
  $("#vpList").innerHTML = vpL.map((x,i) => x ? `<li data-i="${i}" role="option" aria-selected="${i === vpSel}"><span class="n">Sumar a ${esc(x.cliente || "Sin nombre")} ${EST[x.estado || ""] ? EST[x.estado || ""].split(" ")[0] : ""}</span><span class="t">${money(prTotal(x))}</span><span></span>
      <span class="sub">${esc(x.id)}${x.escuela || x.sala ? " · " + esc([x.escuela, x.sala].filter(Boolean).join(" ")) : ""}${x.tel ? " · 📞 " + esc(x.tel) : ""}${x.sena ? " · 💰 señado: precio congelado, lo nuevo va al precio de hoy" : ""}</span></li>`
    : `<li data-i="0" role="option" aria-selected="${vpSel === 0}"><span class="n nuevo">＋ Presupuesto nuevo</span><span></span><span></span><span class="sub">Después completás nombre y teléfono del cliente</span></li>`).join("");
}
function vpCerrar(){ $("#vpOverlay").hidden = true; focusQ(); }
function vpPasar(){
  const dest = vpL[vpSel];
  if(pr && pr.items.length && (!dest || dest.id !== pr.id) && (!pr.cliente.trim() || String(pr.tel || "").replace(/\D/g, "").length < 7)){
    $("#vpOverlay").hidden = true; showTab("presu"); prCompleto("pasar la venta a otro presupuesto"); return; }   // regla v3.62: el abierto necesita nombre y teléfono
  const x = dest ? JSON.parse(JSON.stringify(presus.find(z => z.id === dest.id) || dest)) : prNuevo();
  cart.forEach(c => { const l = {cod:c.cod || "VAR", nombre:c.nombre, cat:c.cat || "", cant:+c.cant, precio:Math.round(c.precio), ...(c.open ? {abierto:true} : {}), ...(c.combo ? {combo:c.combo} : {})};
    const ex = !l.abierto && x.items.find(y => y.cod === l.cod && y.nombre === l.nombre && !y.abierto && !y.libre);
    if(ex) ex.cant += l.cant; else x.items.push(l); });
  const n = cart.length;
  cart = []; medioPreset = null; resetDesc(); ccCli = null; renderCart();
  $("#vpOverlay").hidden = true; prSeg = ""; showTab("presu"); prAbrir(x); prGuardar(); renderPresu();
  if(!x.cliente.trim()) $("#prCli").focus();
  toast(dest ? `📝 ${n} producto${n > 1 ? "s" : ""} sumado${n > 1 ? "s" : ""} al presupuesto de ${x.cliente || "…"}` : "📝 Presupuesto nuevo: completá nombre y teléfono del cliente", 5000);
}
$("#bAPresu").onclick = vpAbrir;
$("#vpCancel").onclick = vpCerrar;
$("#vpOk").onclick = vpPasar;
$("#vpList").addEventListener("click", e => { const li = e.target.closest("li[data-i]"); if(!li) return; vpSel = +li.dataset.i; vpRender(); vpPasar(); });
$("#vpOverlay").addEventListener("keydown", e => {
  e.stopPropagation();
  if(e.key === "Escape"){ e.preventDefault(); vpCerrar(); }
  else if(e.key === "ArrowDown" || e.key === "ArrowUp"){ e.preventDefault(); vpSel = (vpSel + (e.key === "ArrowDown" ? 1 : vpL.length - 1)) % vpL.length; vpRender(); }
  else if(e.key === "Enter"){ e.preventDefault(); if(e.target.id === "vpCancel") vpCerrar(); else vpPasar(); }
});

