/* CAJA · DA BOX · copias.js (v3.89) · 12c–12d · cotizar copias y precios kiosco
   Se carga desde caja-rapida.html / caja-beta.html en orden: nucleo → venta → ticket → barra → presupuestos → copias → cierre → conexion → reloj → arranque.
   Todo comparte el mismo ámbito (antes era un solo bloque adentro del HTML). */
"use strict";
/* =====================================================================
   12c. COTIZAR COPIAS (precios y espirales iguales al cotizador de mostrador)
   El presupuesto pasa a la venta como líneas con detalle; el total queda igual al cotizado.
   ===================================================================== */
/* precios: vienen de la hoja Tarifas de la planilla. Estos son los de respaldo si la PC nunca se conectó. */
const TARIFAS_BASE = {bn50:100, bn99:90, bn100s:80, bn100d:75, color:200, opalina:400, frecuente:10,
  espirales:[[7,2,25,2000],[9,26,50,2000],[12,51,70,2400],[14,71,90,2600],[17,91,115,2800],[20,116,135,3000],
             [23,136,181,3300],[25,182,210,3600],[29,211,240,3900],[33,241,280,4200],[40,281,410,4900]]};   // [mm, hojas desde, hasta, precio]
function tarifas(){
  const t = (cat && cat.tarifas) || {}, out = {...TARIFAS_BASE};
  Object.keys(TARIFAS_BASE).forEach(k => { if(k !== "espirales" && +t[k] > 0) out[k] = +t[k]; });
  if(Array.isArray(t.espirales) && t.espirales.length) out.espirales = t.espirales;
  return out;
}
const COPIAS = {
  bn:      {l:"Impresión B&N",     cod:"IMP-BN",  precio: (pag, faz) => { const t = tarifas(); return pag <= 50 ? t.bn50 : pag <= 99 ? t.bn99 : (faz==="doble" ? t.bn100d : t.bn100s); }},
  color:   {l:"Impresión color",   cod:"IMP-COL", precio: () => tarifas().color},
  opalina: {l:"Impresión opalina", cod:"IMP-OPA", precio: () => tarifas().opalina},
};
const CON_FAZ = ["bn","color"];        // servicios que se imprimen simple o doble faz (cambia el anillado)
const descFrec = () => tarifas().frecuente / 100;
const ceil100 = n => Math.ceil(n/100)*100;
let cpServ = "bn", cpFaz = "simple", presupuesto = [];
$("#cpServ").innerHTML = Object.entries(COPIAS).map(([k,v]) => `<button data-s="${k}" aria-pressed="${k===cpServ}">${{bn:"B&N", color:"Color", opalina:"Opalina"}[k]}</button>`).join("");
const hojasFisicas = (pag) => CON_FAZ.includes(cpServ) && cpFaz==="doble" ? Math.ceil(pag/2) : pag;
const espiral = hojas => { const e = hojas >= 2 ? tarifas().espirales.find(x => hojas >= x[1] && hojas <= x[2]) || tarifas().espirales.find(x => hojas <= x[2]) : null; return e ? {mm:e[0], precio:e[3]} : null; };
function itemActual(){
  const pag = Math.round(toNum($("#cpPag").value)), s = COPIAS[cpServ];
  const imp = pag > 0 ? s.precio(pag, cpFaz) * pag : 0, hojas = hojasFisicas(pag);
  const esp = $("#cpAni").checked && pag > 0 ? espiral(hojas) : null;
  return {serv:cpServ, pag, faz: CON_FAZ.includes(cpServ) ? cpFaz : null, imp, hojas, esp};
}
function renderCopias(){
  document.querySelectorAll("#cpServ button").forEach(b => b.setAttribute("aria-pressed", b.dataset.s===cpServ));
  document.querySelectorAll("#cpFaz button").forEach(b => b.setAttribute("aria-pressed", b.dataset.f===cpFaz));
  $("#cpFazBox").hidden = !CON_FAZ.includes(cpServ);
  $("#cpDescL").textContent = `Cliente frecuente −${tarifas().frecuente}%`;
  const it = itemActual();
  $("#cpNota").textContent = it.pag ? `${money(COPIAS[cpServ].precio(it.pag, cpFaz))} por página` + (cpServ==="bn" ? " · el precio baja desde 51 y desde 100 páginas" : "") + (CON_FAZ.includes(cpServ) && cpFaz==="doble" ? ` · ${hojasFisicas(it.pag)} hojas` : "") : "";
  $("#cpEsp").textContent = !$("#cpAni").checked || !it.pag ? "" : it.esp ? `Espiral ${it.esp.mm} mm · ${money(it.esp.precio)}${it.hojas!==it.pag ? ` (${it.hojas} hojas)` : ""}` : (it.hojas < 2 ? "muy pocas hojas" : "más de 410 hojas: no se anilla");
  $("#cpSub").textContent = money(it.imp + (it.esp ? it.esp.precio : 0));
  const sub = presupuesto.reduce((a,x) => a + x.imp + (x.esp ? x.esp.precio : 0), 0), desc = $("#cpDesc").checked;
  $("#cpLista").innerHTML = presupuesto.map((x,i) => `<li><span class="n">${esc(descCopia(x))}</span><span class="p">${money(x.imp)}</span><button class="x" data-i="${i}" aria-label="Quitar">✕</button>${x.esp ? `<span class="sub">↳ Anillado ${x.esp.mm} mm · ${money(x.esp.precio)}</span>` : ""}</li>`).join("");
  $("#cpCount").textContent = presupuesto.length ? `${presupuesto.length} ítem${presupuesto.length>1?"s":""}` : "Sin ítems";
  $("#cpTot").innerHTML = !sub ? "$ 0" : desc ? `<s style="font-size:18px;color:var(--muted);font-weight:500">${money(ceil100(sub))}</s> ${money(totalCopias())}` : money(totalCopias());
}
const descCopia = x => `${COPIAS[x.serv].l} · ${x.pag} pág.` + (x.faz ? ` · ${x.faz} faz` : "");
function totalCopias(){
  const sub = presupuesto.reduce((a,x) => a + x.imp + (x.esp ? x.esp.precio : 0), 0);
  return $("#cpDesc").checked ? ceil100(Math.round(sub * (1 - descFrec()))) : ceil100(sub);
}
function agregarCopia(){
  const it = itemActual(); if(!it.pag){ toast("Ingresá la cantidad de páginas"); $("#cpPag").focus(); return; }
  presupuesto.push(it); $("#cpPag").value = ""; $("#cpAni").checked = false; renderCopias(); $("#cpPag").focus();
}
$("#cpServ").addEventListener("click", e => { const b=e.target.closest("button"); if(!b) return; cpServ=b.dataset.s; renderCopias(); $("#cpPag").focus(); });
$("#cpFaz").addEventListener("click", e => { const b=e.target.closest("button"); if(!b) return; e.preventDefault(); cpFaz=b.dataset.f; renderCopias(); $("#cpPag").focus(); });
["#cpPag","#cpAni","#cpDesc"].forEach(s => $(s).addEventListener("input", renderCopias));
$("#cpPag").addEventListener("keydown", e => { if(e.key==="Enter"){ e.preventDefault(); agregarCopia(); } });
$("#cpAdd").onclick = agregarCopia;
$("#cpLista").addEventListener("click", e => { const b=e.target.closest(".x"); if(!b) return; presupuesto.splice(+b.dataset.i,1); renderCopias(); });
$("#cpVaciar").onclick = () => { presupuesto = []; $("#cpDesc").checked = false; renderCopias(); };
$("#cpWa").onclick = () => {
  if(!presupuesto.length) return;
  const L = [`*${NEGOCIO.toUpperCase()}*`, "_Presupuesto_", ""];
  presupuesto.forEach((x,i) => { L.push(`*${i+1}.* ${descCopia(x)} — ${money(x.imp)}`); if(x.esp) L.push(`   ↳ _Anillado ${x.esp.mm} mm_ — ${money(x.esp.precio)}`); });
  L.push("", $("#cpDesc").checked ? `*TOTAL CON −${tarifas().frecuente}%: ${money(totalCopias())}*` : `*TOTAL: ${money(totalCopias())}*`);
  copiar(L.join("\n"), "Presupuesto copiado");
};
$("#cpVenta").onclick = () => {
  if(!presupuesto.length){ toast("El presupuesto está vacío"); return; }
  const f = $("#cpDesc").checked ? 1 - descFrec() : 1, suf = $("#cpDesc").checked ? ` (−${tarifas().frecuente}%)` : "", lineas = [];
  presupuesto.forEach(x => {
    lineas.push({cod:COPIAS[x.serv].cod, nombre:descCopia(x)+suf, cat:"FOTOCOPIAS", cant:1, precio:Math.round(x.imp*f), open:false});
    if(x.esp) lineas.push({cod:"ANILLADO", nombre:`Anillado ${x.esp.mm} mm`+suf, cat:"ANILLADO", cant:1, precio:Math.round(x.esp.precio*f), open:false});
  });
  const dif = totalCopias() - lineas.reduce((a,l) => a + l.precio, 0);   // redondeo a $100 del cotizador
  lineas[lineas.length-1].precio += dif;
  closeCobro(); cart.push(...lineas); presupuesto = []; $("#cpDesc").checked = false; renderCopias();
  showTab("venta"); renderCart(); toast("🖨️ Presupuesto pasado a la venta");
};

/* =====================================================================
   12d. PRECIOS KIOSCO (misma cuenta que la calculadora: costo + IVA 21% × margen, redondeo ↑ a $100)
   ===================================================================== */
const IVA_KIOSCO = 21;
let kQty = 3, kDatos = null;
function calcKiosco(){
  const costo = toNum($("#kCosto").value), cant = toNum($("#kCant").value) || 1, margen = toNum($("#kMargen").value) || 1, tol = toNum($("#kTol").value);
  const unit = costo / cant, conIva = unit * (1 + IVA_KIOSCO/100), base = conIva * margen, final = ceil100(base), gan = final - conIva;
  kQty = Math.max(2, Math.round(toNum($("#kQn").value)) || 3);
  const raw = base * kQty, red = Math.round(raw/100)*100, dif = red > 0 ? Math.abs(raw-red)/red*100 : 100;
  const manual = toNum($("#kManual").value), promo = manual > 0 ? Math.round(manual) : red;
  const m2 = n => "$ " + n.toLocaleString("es-AR", {minimumFractionDigits:2, maximumFractionDigits:2});
  $("#kFinal").textContent = money(final);
  $("#kReal").textContent = conIva > 0 ? `margen real ${((final-conIva)/conIva*100).toFixed(1)}% · ganancia ${m2(gan)} por unidad` : "margen real: —";
  $("#kPromo").textContent = `${kQty} x ${money(promo)}`;
  $("#kPromoNota").textContent = !final ? "" : (manual > 0 ? "✏️ precio manual — " : dif <= tol ? "✨ valor redondo — " : "") + `equivale a ${m2(promo/kQty)} c/u · ahorra ${money(Math.max(final*kQty - promo, 0))} vs. ${kQty} sueltas`;
  document.querySelectorAll("#kQty button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.q === kQty));
  $("#kDesg").innerHTML = [["Costo unitario (bulto ÷ cantidad)", m2(unit)], ["Costo con IVA (21%)", m2(conIva)], ["Precio base (costo IVA × margen)", m2(base)],
    ["<b>Precio final (redondeo ↑ a $100)</b>", `<b>${money(final)}</b>`], ["Ganancia por unidad", m2(gan)]].map(([a,b]) => `<tr><td>${a}</td><td class="r">${b}</td></tr>`).join("");
  kDatos = {producto:$("#kProd").value.trim(), costoBulto:costo, cantBulto:cant, costoUnitario:+unit.toFixed(2), iva:IVA_KIOSCO, margen,
            costoConIva:+conIva.toFixed(2), precioBase:+base.toFixed(2), precioFinal:final, promoQty:kQty, promoPrecio:promo};
  $("#kEtqP").disabled = $("#kEtqC").disabled = $("#kGuardar").disabled = !final;
}
["#kProd","#kCosto","#kCant","#kMargen","#kTol","#kQn","#kManual"].forEach(s => $(s).addEventListener("input", calcKiosco));
$("#kQty").addEventListener("click", e => { const b=e.target.closest("button"); if(!b) return; $("#kQn").value = b.dataset.q; calcKiosco(); });
$("#kEtqP").onclick = () => kDatos && sumarEtiqueta({tipo:"precio", nombre:kDatos.producto || "Producto", precio:kDatos.precioFinal});
$("#kEtqC").onclick = () => kDatos && sumarEtiqueta({tipo:"combo", nombre:kDatos.producto || "Producto", precio:kDatos.precioFinal, promoQty:kDatos.promoQty, promoPrecio:kDatos.promoPrecio});
$("#kGuardar").onclick = () => {
  if(!kDatos || !kDatos.costoBulto){ $("#kMsg").textContent = "Ingresá un costo antes de guardar."; return; }
  if(!cfg.url){ $("#kMsg").textContent = "Falta conectar la planilla (Ajustes)."; return; }
  post({tipo:"precio", sucursal:cfg.suc, cajero:cfg.turno ? cfg.turno.cajero : "", fecha:ymd(new Date()), hora:hm(new Date()), ...kDatos}).catch(()=>{});
  $("#kMsg").textContent = `✓ Guardado: ${money(kDatos.precioFinal)}${kDatos.producto ? " · " + kDatos.producto : ""}`;
};

