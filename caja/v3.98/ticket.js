/* CAJA · DA BOX · ticket.js (v3.89) · 11 · ticket (pantalla, A4 e impresión; no es factura)
   Se carga desde caja-rapida.html / caja-beta.html en orden: nucleo → venta → ticket → barra → presupuestos → copias → cierre → conexion → reloj → arranque.
   Todo comparte el mismo ámbito (antes era un solo bloque adentro del HTML). */
"use strict";
/* =====================================================================
   11. TICKET (pantalla, impresión y WhatsApp) — no es factura
   ===================================================================== */
const TK_CSS = `.tk{font-family:ui-monospace,Consolas,"Courier New",monospace;color:#111;background:#fff;width:76mm;max-width:100%;margin:0 auto;font-size:12px}
.tk-h{text-align:center;padding:12px 8px;border-bottom:2px solid #111}
.tk-h b{display:block;font-size:17px;letter-spacing:.04em;text-transform:uppercase}
.tk-h small{display:block;font-size:10px;letter-spacing:.12em;text-transform:uppercase;margin-top:3px}
.tk-m{display:flex;justify-content:space-between;gap:8px;padding:6px 8px;border-bottom:1px dashed #111;font-size:11px}
.tk-i{padding:6px 8px}
.tk-l{display:flex;justify-content:space-between;gap:8px;margin:3px 0}
.tk-l span:first-child{flex:1}
.tk-s{font-weight:700;margin-top:8px;text-transform:uppercase;font-size:11px;letter-spacing:.06em}
.tk-t{display:flex;justify-content:space-between;padding:8px;border-top:2px solid #111;font-size:16px;font-weight:700}
.tk-p{padding:0 8px 8px;font-size:11px}
.tk-f{text-align:center;font-size:10px;padding:8px;border-top:1px dashed #111}`;
document.head.insertAdjacentHTML("beforeend", "<style>"+TK_CSS+"</style>");

/* v3.52: lo que el cliente se ahorró = descuento + diferencia de los combos (precio de lista − precio del combo) */
const subI = i => i.combo == null && i.sub != null ? i.sub : subt(i);                                  // v3.57: venta de la otra PC = su subtotal guardado
const comboI = i => i.combo == null && i.sub != null ? i.sub < i.cant * i.precio - 0.5 : conCombo(i);
const esSenaI = i => /^se[ñn]a$/i.test(i.cat || "");                                     // v3.71: la seña va aparte en los comprobantes
const prodsV = s => s.items.filter(i => !esSenaI(i)), senasV = s => s.items.filter(esSenaI);
const ahorroVenta = s => Math.round((s.desc || 0) + s.items.reduce((a, i) => a + (i.combo || (i.combo == null && i.sub != null) ? Math.max(0, i.cant * i.precio - (i.sub ?? subt(i))) : 0), 0));
const descPctTxt = s => s.descTipo === "dos" ? "" : s.descPct + "%";                     // v3.72: dos medios ya dice el % de cada parte
const descVenta = s => ({manual:"especial", efectivo:"efectivo", transferencia:"transferencia", monto:"por monto", unidades:"por cantidad"})[s.descTipo || "efectivo"] || s.descMotivo || "";
function ticketHTML(s){
  const lineas = prodsV(s).map(i => `<div class="tk-l"><span>${i.cant!=1 ? i.cant+" × " : ""}${esc(i.nombre)}${comboI(i) ? " (combo)" : ""}</span><span>${money(subI(i))}</span></div>`).join("");
  const sn = senasV(s), senaH = sn.length ? `<div style="margin:6px 8px;border:2px dashed #111;border-radius:6px;padding:6px 8px">${sn.map(i => `<div class="tk-l" style="padding:2px 0;font-weight:700"><span>💰 ${esc(i.nombre)}</span><span>−${money(-subI(i))}</span></div>`).join("")}</div>` : "";
  const vuelto = s.medio==="efectivo" && s.pagaCon ? `<div class="tk-l"><span>Paga con</span><span>${money(s.pagaCon)}</span></div><div class="tk-l"><span>Vuelto</span><span>${money(s.pagaCon - s.total)}</span></div>` : "";
  return `<div class="tk"><div class="tk-h"><b>${esc(NEGOCIO)}</b><small>Sucursal ${esc(s.sucursal)}</small></div>
    <div class="tk-m"><span>${fechaAR(s.fecha)} ${s.hora}</span><span>N° ${esc(nro(s))}</span></div>
    <div class="tk-i">${lineas}</div>${s.desc ? `<div class="tk-l"><span>Descuento ${esc(descVenta(s))} ${descPctTxt(s)}</span><span>−${money(s.desc)}</span></div>` : ""}
    ${senaH}<div class="tk-t"><span>${sn.length ? "Total a pagar hoy" : "Total"}</span><span>${money(s.total)}</span></div>
    ${ahorroVenta(s) ? `<div style="margin:0 8px 8px;border:2px solid #111;border-radius:6px;padding:6px;text-align:center;font-weight:700">🎉 ¡Ahorraste ${money(ahorroVenta(s))}!</div>` : ""}
    <div class="tk-p">${pagosDe(s).map(x => `<div class="tk-l"><span>Pago${s.pagos ? " " + esc(medioL(x.m)) : ""}</span><span>${s.pagos ? money(x.monto) : esc(medioL(s.medio))}</span></div>`).join("")}${s.cliente ? `<div class="tk-l"><span>Cuenta de</span><span>${esc(s.cliente)}</span></div>` : ""}${vuelto}</div>
    <div class="tk-f">¡Muchas gracias!<br>Comprobante no válido como factura</div></div>`;
}
/* ---------- v3.52 · TICKET A4 (se imprime en hoja común). Datos de las sucursales: completar acá (son públicos, nada sensible) ---------- */
const TK_INFO = {
  razon: "LITA Y AÑAÑOS SAN NICOLAS S.R.L.", cuit: "30-71851936-1", ciudad: "San Nicolás",
  instagram: "@litayanianios",
  sucursales: {             // dir · horario · WhatsApp (lo vacío no se imprime)
    FALCON: {dir:"Falcon 296",       hor:"9:00 a 13:00 y de 16:30 a 20:30", tel:"336 454-2638", resena:"https://search.google.com/local/writereview?placeid=ChIJI5FtAE1nt5URu4lNXhFkR9U"},
    NACION: {dir:"Nación 155",       hor:"", tel:"336 433-7375", resena:"https://search.google.com/local/writereview?placeid=ChIJr831LgBnt5URF3uMIzr1bWY"},
    MORENO: {dir:"Moreno 125",       hor:"", tel:"336 419-4444", resena:"https://search.google.com/local/writereview?placeid=ChIJY8apMdpnt5URfR1RifiZcLM"},
    SOMISA: {dir:"Av. Central 2079", hor:"", tel:"336 431-2505", resena:"https://search.google.com/local/writereview?placeid=ChIJBzjWdQBft5URveLzuuAGPEA"}   // v3.53: Nación, Moreno y Somisa con su QR
  },
  encuesta: ""              // link general (encuesta). Si la sucursal tiene "resena" (link de reseña de Google), se usa ese → QR en el ticket
};
const TK_A4_CSS = `.a4 .sena{border:2px dashed #111;border-radius:6px;padding:6px 8px!important;margin:6px 0;font-weight:800;font-size:14px;gap:10px}.a4 .sena span:last-child,.a4 .tot .t span:last-child{white-space:nowrap}.a4 .tot.con-sena{width:92mm}.a4{font-family:ui-sans-serif,"Segoe UI",Helvetica,Arial,sans-serif;color:#111;background:#fff;box-sizing:border-box;min-height:240mm;display:flex;flex-direction:column;font-size:12.5px}   /* v3.79: era 270 mm (A4 justo): en hoja Carta o con margen de impresora se cortaba el pie */
.a4 tr,.a4 .tot,.a4 .sena,.a4 .ahorro{break-inside:avoid}.a4 thead{display:table-header-group}
.a4 *{box-sizing:border-box}
.a4-h{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #111;padding-bottom:10px}
.a4-h b{font-size:30px;letter-spacing:.02em;text-transform:uppercase;line-height:1}
.a4-h small{display:block;font-size:12px;letter-spacing:.14em;text-transform:uppercase;margin-top:6px;color:#444}
.a4-h .m{text-align:right;font-size:12px;line-height:1.6}
.a4 table{width:100%;border-collapse:collapse;margin-top:16px}
.a4 th{text-align:left;font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:#555;border-bottom:1.5px solid #111;padding:6px 4px}
.a4 td{padding:7px 4px;border-bottom:1px solid #ddd;vertical-align:top}
.a4 .r{text-align:right;white-space:nowrap}
.a4 .tot{margin:14px 0 0 auto;width:62mm}
.a4 .tot div{display:flex;justify-content:space-between;padding:3px 0}
.a4 .tot .t{border-top:2px solid #111;margin-top:4px;padding-top:7px;font-size:20px;font-weight:800}
.a4 .ahorro{margin:14px 0 0 auto;width:62mm;border:2.5px solid #111;border-radius:10px;padding:9px;text-align:center;font-size:16px;font-weight:800}
.a4 .leg{margin-top:12px;font-size:10.5px;color:#555}
.a4-pie{margin-top:auto;padding-top:16px;border-top:1.5px dashed #111;display:grid;grid-template-columns:1.6fr 1fr;gap:18px;font-size:11px;line-height:1.5}
.a4-pie h4{margin:0 0 6px;font-size:11px;letter-spacing:.1em;text-transform:uppercase}
.a4-pie .suc{margin-bottom:6px} .a4-pie .suc.yo b::after{content:"  ← estás acá"}
.a4-pie .enc{border:1.5px solid #111;border-radius:10px;padding:10px;text-align:center}
.a4-pie .gracias{grid-column:1/-1;text-align:center;font-size:14px;font-weight:700;margin-top:6px}`;
function tkQR(suc){   // SVG del QR de reseñas de la sucursal (o de la encuesta general); "" si no hay link o falta la librería
  const url = (TK_INFO.sucursales[suc] || {}).resena || TK_INFO.encuesta;
  if(!url || typeof qrcode !== "function") return "";
  try{ const q = qrcode(0, "M"); q.addData(url); q.make(); return q.createSvgTag({cellSize:4, margin:0}).replace(/width="\d+px" height="\d+px"/, 'width="100%"'); }catch(e){ return ""; }
}
function ticketA4HTML(s){
  const sn = senasV(s);                                                                      // v3.71
  const filas = prodsV(s).map(i => `<tr><td>${i.cant}</td><td>${esc(i.nombre)}${comboI(i) && !/combo/i.test(i.nombre) ? " <b>(combo)</b>" : ""}</td><td class="r">${money(i.precio)}</td><td class="r">${money(subI(i))}</td></tr>`).join("");
  const lista = prodsV(s).reduce((a, i) => a + i.cant * i.precio, 0), ah = ahorroVenta(s), combos = ah - (s.desc || 0);
  const suc = Object.entries(TK_INFO.sucursales).filter(([, x]) => x.dir || x.hor || x.tel)
    .map(([k, x]) => `<div class="suc${k === s.sucursal ? " yo" : ""}"><b>${esc(SUC_LBL(k))}</b>${x.dir ? " · " + esc(x.dir) : ""}${x.hor ? "<br>" + esc(x.hor) : ""}${x.tel ? " · WhatsApp " + esc(x.tel) : ""}</div>`).join("");
  return `<div class="a4">
    <div class="a4-h"><div><b>${esc(NEGOCIO)}</b><small>Sucursal ${esc(SUC_LBL(s.sucursal))}${TK_INFO.sucursales[s.sucursal] ? " · " + esc(TK_INFO.sucursales[s.sucursal].dir) + ", " + esc(TK_INFO.ciudad) : ""}</small><small style="letter-spacing:.04em;text-transform:none;margin-top:3px">${esc(TK_INFO.razon)} · CUIT ${esc(TK_INFO.cuit)}</small></div>
      <div class="m">${fechaAR(s.fecha)} · ${s.hora} h<br>Comprobante N° ${esc(nro(s))}<br>Te atendió ${esc(String(s.cajero || "").split(" ")[0])}</div></div>
    <table><tr><th style="width:12mm">Cant.</th><th>Producto</th><th class="r">Precio</th><th class="r">Subtotal</th></tr>${filas}</table>
    <div class="tot${sn.length ? " con-sena" : ""}">${ah ? `<div><span>Precio de lista</span><span>${money(lista)}</span></div>` : ""}${combos > 0 ? `<div><span>Combos</span><span>−${money(combos)}</span></div>` : ""}${s.desc ? `<div><span>Descuento ${esc(descVenta(s))} ${descPctTxt(s)}</span><span>−${money(s.desc)}</span></div>` : ""}
      ${sn.length ? `<div><span>Productos${s.desc ? " (con descuento)" : ""}</span><span>${money(s.total - sn.reduce((a, i) => a + subI(i), 0))}</span></div>` + sn.map(i => `<div class="sena"><span>💰 ${esc(i.nombre)}</span><span>−${money(-subI(i))}</span></div>`).join("") : ""}
      <div class="t"><span>${sn.length ? "Total a pagar hoy" : "Total"}</span><span>${money(s.total)}</span></div>
      ${pagosDe(s).map(x => `<div><span>Pago${s.pagos ? " " + esc(medioL(x.m)) : ""}</span><span>${s.pagos ? money(x.monto) : esc(medioL(s.medio))}</span></div>`).join("")}${s.cliente ? `<div><span>Cuenta de</span><span>${esc(s.cliente)}</span></div>` : ""}${s.medio === "efectivo" && s.pagaCon ? `<div><span>Paga con</span><span>${money(s.pagaCon)}</span></div><div><span>Vuelto</span><span>${money(s.pagaCon - s.total)}</span></div>` : ""}</div>
    ${ah ? `<div class="ahorro">🎉 ¡Ahorraste ${money(ah)}!</div>` : ""}
    <div class="leg">Comprobante no válido como factura. Si necesitás factura, pedila en caja.</div>
    <div class="a4-pie">
      <div>${suc ? `<h4>📍 Nuestras sucursales</h4>${suc}` : ""}${TK_INFO.instagram ? `<h4 style="margin-top:10px">📲 Seguinos</h4><b>Instagram ${esc(TK_INFO.instagram)}</b><br>Novedades, ofertas y vuelta a clases.` : ""}</div>
      <div class="enc"><h4>⭐ ¿Cómo te atendimos?</h4>${tkQR(s.sucursal) ? `Escaneá el código y dejanos tu reseña en Google (1 minuto). ¡Nos ayuda muchísimo!<div style="width:30mm;margin:8px auto 0">${tkQR(s.sucursal)}</div>` : `Tu opinión nos ayuda a mejorar. Contanos en caja o por WhatsApp${TK_INFO.sucursales[s.sucursal] ? " al " + esc(TK_INFO.sucursales[s.sucursal].tel) : ""}.`}</div>
      <div class="gracias">¡Muchas gracias por tu compra!</div>
    </div></div>`;
}
let tkId = null;
const ventaDe = id => sales.find(x => x.id === id) || remotas.find(x => x.id === id);   // v3.57: también la de la otra PC
function abrirTicket(id){ const s=ventaDe(id); if(!s) return; tkId=id; $("#tkWa").hidden=false; $("#tkPrint").onclick=imprimirTicket; $("#tkBody").innerHTML=ticketHTML(s); $("#tkOverlay").hidden=false; $("#tkPrint").focus(); }
const TK_PRINT_HTML = $("#tkPrint").innerHTML;
function cerrarTicket(){ $("#tkOverlay").hidden=true; tkId=null; $("#tkPrint").innerHTML = TK_PRINT_HTML; if(!$("#tab-venta").hidden) focusQ(); }
function imprimir(cuerpo, titulo, css){   // iframe oculto: no lo bloquean como a las ventanas emergentes · css: estilo propio (ticket A4)
  const f = document.createElement("iframe");
  f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  f.srcdoc = `<!doctype html><html lang="es-AR"><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>body{margin:0}${css || TK_CSS + "@page{margin:8mm}"}</style></head><body>${cuerpo}</body></html>`;
  f.onload = () => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 1000); };
  document.body.appendChild(f);
}
function ticketTexto(s){
  const L = [`*${NEGOCIO.toUpperCase()}*`, `${fechaAR(s.fecha)} ${s.hora} · N° ${nro(s)}`, ""];
  prodsV(s).forEach(i => L.push(`${i.cant!=1 ? i.cant+" × " : ""}${i.nombre}${comboI(i) ? " 🏷️ combo" : ""} — ${money(subI(i))}`));
  if(s.desc) L.push(`Descuento ${descVenta(s)} ${descPctTxt(s)} — −${money(s.desc)}`);
  senasV(s).forEach(i => L.push("", `💰 *${i.nombre}: −${money(-subI(i))}*`));
  L.push("", `*${senasV(s).length ? "TOTAL A PAGAR HOY" : "TOTAL"}: ${money(s.total)}*`);
  if(ahorroVenta(s)) L.push(`🎉 ¡Ahorraste ${money(ahorroVenta(s))}!`);
  L.push( `Pago: ${medioVenta(s)}` + (s.cliente ? ` · cuenta de ${s.cliente}` : ""), "", "¡Muchas gracias! 🙌", "_Comprobante no válido como factura_");
  return L.join("\n");
}
$("#tkClose").onclick = cerrarTicket;
function imprimirTicket(){ const s=ventaDe(tkId); if(s) imprimir(ticketA4HTML(s), "Ticket "+nro(s), TK_A4_CSS + "@page{margin:12mm}"); }   // v3.79: sin forzar A4 (usa el papel de la impresora)   // v3.52: hoja A4
$("#tkPrint").onclick = imprimirTicket;
$("#tkWa").onclick = () => { const s=ventaDe(tkId); if(s) copiar(ticketTexto(s), "Ticket copiado"); };
$("#tkOverlay").addEventListener("click", e => { if(e.target.id==="tkOverlay") cerrarTicket(); });

