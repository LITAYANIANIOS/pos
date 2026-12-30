/* CAJA · DA BOX · nucleo.js (v3.91 · v3.89) · 1–8 · configuración, utilidades, guardado en la PC, estado, catálogo, pestaña duplicada, apertura de turno, pestañas
   Se carga desde caja-rapida.html / caja-beta.html en orden: nucleo → venta → ticket → barra → presupuestos → copias → cierre → conexion → reloj → arranque.
   Todo comparte el mismo ámbito (antes era un solo bloque adentro del HTML). */
"use strict";

/* =====================================================================
   1. CONFIGURACIÓN — lo único que se toca seguido
   ===================================================================== */
const VERSION = "2026-12-30 v4.04";   // v4.04: 📒 después de una venta a cuenta, Cuenta corriente abre en ese cliente · botón "📒 Ver cuenta" en la última venta
// v4.03 antes:   // v4.03: 🧾 CUIT sin constancia → condición a mano · el CUIT queda pegado al cliente de la caja · domicilio de la factura según el punto de venta
// v4.02 antes:   // v4.02: 🧾 nota de pedido para la bolsa: el pie con el código va solo en la mitad derecha (se dobla el pie y después la hoja al medio a lo largo: el código queda afuera) · titular grande en el pie · logo a color
// v4.01 antes:   // v4.01: 📒 "ver" una compra a cuenta abre el TICKET completo (imprimir, ✏️ modificar con PIN, 🧾 ver factura)
// v4.00 antes:   // v4.00: 📒 facturar compras a cuenta (varias en una factura) · ver productos de una compra · sucursal visible · 📄 resumen de cuenta
// v3.99 antes:   // v3.99: 📁 Guardados en esta PC se pone al día con la planilla (lo presupuestado o armado en otra PC ya no queda en $ 0)
// v3.98 antes:   // v3.98: 🧾 ventas facturadas marcadas en Ventas de hoy · ↩️ corregir factura (NC sin anular)
// v3.97 antes:   // v3.97: 🧾 nota de crédito al anular una venta facturada · buscar cliente por nombre en la factura · sucursales que facturan, desde el script
// v3.96 antes:   // v3.96: 💳 QR Nación (tecla N) aparte de Postnet / QR, con renglón propio en el cierre · resultados pegados al buscador · barra lateral plegada al abrir · 👛 Mi cuenta solo con el mouse · combo corto · cierre: Comparar amarillo y fijo, casilla del lote · gris más oscuro
//   // v3.95: 📝 presupuestos = pasar la foto a productos: la foto va primera a la izquierda, fija al bajar (con foto se esconde lo demás de esa columna; – Minimizar la achica sin perderla) · 📦 Por armar: las listas señadas sin armar, la que señó primero arriba; tocás una y se abre (el total de productos queda abajo, para compras) · 💳 lista pagada entera sin armar (promo del banco): al pasarla a la venta pregunta «¿Se lleva la lista ahora?»; con No queda Pagada en Por armar y al retirar (F3) se entrega sin cobrar; lo que se saca queda como saldo a favor (aviso al encargado) · 🎨 revisión de diseño: acciones de ⋯ Más en una fila sin huecos y solo las que tocan; No aceptó y Vaciar aparte, chicos · foco azul en Presupuestos · Pasar a la venta en una línea y solo con productos · «Guardar como plantilla» recién con el presupuesto mandado · WhatsApp muestra solo los mensajes que tocan (▾ Ver todos) · menos margen en monitores grandes · 🤝 Sin seña (amigos y clientes, anota quién autorizó) · ↩ No se la llevó: una lista cobrada como entregada vuelve a Pagada y a Por armar · Lista/Común chico en la cabecera azul · arriba a la derecha escuela + sala (plantilla) y el buscador; cliente y teléfono al final, antes de mandar · 🗑️ Vaciar en «⋯ Más» (doble toque; con seña no) ·   // v3.94: v3.94: 📝 presupuestos más simples: 📥 se ve el próximo pedido (el resto plegado) · buscador pegado a los datos, lo demás en «Más datos» · 📷 foto de la lista arrastrando o con Ctrl+V (no se guarda) · 📚 aviso de plantilla con «Actualizar plantilla» (siempre confirma: antes el 📚 la pisaba sin preguntar) · un botón grande con el próximo paso, el resto en «⋯ Más» · sin 💾 Guardar (se guarda solo) · arreglo: Cierre y Ajustes vuelven a actualizarse al entrar · v3.93c: la beta ve las ventas de caja-rápida de su sucursal (para facturarlas desde la beta) ·   // v3.93: 🧾 factura electrónica de ARCA, piloto Falcon (factura.js · F2 o 🧾 Factura en la última venta y en el Ticket · con CUIT los datos los trae ARCA · cola si no hay conexión · A4 con QR y CAE, PDF para WhatsApp · una venta facturada no se anula desde la caja; necesita script v3.70 + factura.gs v1.1) · v3.92: 📥 Por presupuestar muestra los pedidos de TODAS las PC y sucursales (Falcon ve lo que cargaron otros) · 📝 común: con escuela es lista, "Ya es cliente" no completa escuela, lo nuevo arranca siempre como lista · v3.91 (5x): el cierre ya no pide el total del lote del posnet (Payway se controla venta por venta en el panel) · v3.90: 📝 presupuesto común (particulares, no listas): descuentos de la caja, válido 10 días, sin seña, fuera del panel de listas · v3.89 (5w): la caja se dividió en archivos (caja/v3.89/), sin cambios para el cajero.
// v3.88: 🔀 cambio de sucursal: al fichar la entrada acá, el turno de la otra sucursal se cierra solo (fichaje.gs v1.3) · "¿Quién se va?" se actualiza antes de preguntar · v3.87: 👥 kiosco como mucho 10 % para el equipo · 🕰️ horario cortado: adentro hace más de 4 h → "Me voy ahora" o "Vuelvo del corte" (pide la hora del mediodía y ficha la entrada); adentro desde ayer → igual · v3.86: 🕰️ después de fichar, la tarjeta no acepta otro cambio por 2 min (toques por error) · 👥 si alguien del equipo también está en Clientes, va como equipo · v3.85: 🕰️ reloj fichador (tarjetas; para abrir el turno tiene que haber alguien adentro; al cerrar la caja, Sale ahora / Se queda; "¿Seguís ahí?" cada 10 min; salida de ayer sin fichar) · 👥 cuenta del equipo (30 % en todo menos SUBE, resmas al costo × 1,3, cualquier medio, a cuenta con tope y PIN; al final del listado y sin saldo a la vista; "Mi cuenta" en la tarjeta del cajero) · 🏷️ Etiquetas fija y ⚙️ Ajustes adentro de Herramientas · necesita script v3.66 + fichaje.gs v1.1 · v3.84: 🏷️ etiquetas con el diseño nuevo, desde comun/etiquetas.js v1.1 (el mismo archivo que el panel; se borró la copia de la caja): unidad con "c/u" al lado del precio · promo con borde zigzag, "3 x $1.200" y franja "$400 c/u · Suelta $500" · v3.83: 📥 Llegó un pedido (primer paso de una lista: nombre y teléfono, queda en "Por presupuestar" por orden de llegada; cuenta en el panel desde ahí) · v3.82: 🧾 nota de pedido con código corto grande al pie de cada hoja (últimas 4 del N°: se abrocha hacia adentro y el pie doblado queda a la vista; F3 lo encuentra) · 🖼️ imagen con datos muestra las aclaraciones (Nota) para quien controla · "Actualizar precios" con doble confirmación y lista de lo que cambia (ej. ALE paquete → unidad) · v3.81: 📲 D en dos pasos: primero el texto (Abrir en WhatsApp lo escribe en el chat), después 🖼️ Copiar imagen (antes la imagen ocupaba el portapapeles y no se podía copiar el texto) · v3.80: 📚 listas H4 (con script v3.62) · 📲 WhatsApp desde el presupuesto: las respuestas rápidas con nombre y montos, abre WhatsApp Web en la misma pestaña y anota quién avisó · 📋 Para avisar hoy · 🚚 Envío programado (dirección) · 📝 Presupuestos se ven distintos de la venta: azul y hoja cuadriculada · v3.79: 🧾 ticket, presupuesto, nota de pedido y total a preparar ya no fuerzan A4 (usan el papel de la impresora: en hoja Carta se cortaba el pie) y los renglones no se parten entre hojas · v3.78: 📚 listas H3b (con script v3.61) · 📦 Armado: marcar lo que falta (⏳ después · 🔁 reemplazo · ➖ se saca) → al retirar se cobra lo entregado, lo que falta va a 📝 Faltantes y lo "después" queda como presupuesto pendiente · 📦 Total a preparar (todas las listas señadas) · 🖼️ imagen más simple: se copia sola al abrir, ✕ chiquita, sin descargar ni compartir · v3.77: presupuestos más prolijos: botones en 2 filas de 3, ícono y texto en una línea · 🖼️ Imagen única con "👤 Con sus datos / 👪 Para compartir" adentro (sin PDF) · 💬 WhatsApp oculto · ❌ No aceptó más liviano · tabla de productos con 5 columnas (ya no se corta el subtotal) · v3.76: 🟠 envío confirmado: el modo "sin confirmar" ya no queda pegado (dura 15 min y vuelve a probar), no salta por un bache (3 fallas en 2+ min) y lo mandado sin confirmar se vuelve a mandar confirmado (la planilla no duplica) · v3.75: 💵 redondeo a $ 50 hacia abajo (a favor del cliente) solo en efectivo con descuento, automático, se suma al descuento · v3.74: 📚 listas H3a · 📥 Traer presupuesto desde Venta (F3: busca por nombre, teléfono o N°, trae todas las listas del cliente − seña) · 📝 Venta → presupuesto (nuevo o sumar a uno pendiente) · 👪 Para compartir (sin nombre ni teléfono, precio de una lista, "¿Querés la tuya?") · logo y contacto arriba y al pie · al volver a Presupuestos arranca uno nuevo con "↩ Seguir" · limpieza: fuera la libreta vieja de faltantes (📝 de Etiquetas vuelve a la ventanita) · v3.73: arreglo · el presupuesto queda "vendido" recién al COBRAR (antes, al pasarlo a la venta: si no se cobraba, desaparecía) · v3.72: dos medios con descuento PROPORCIONAL (cada parte con el % de su medio) · v3.71: la seña se ve aparte en ticket, comprobante A4, WhatsApp y carrito ("Seña ya pagada el … · medio", "Total a pagar hoy") · v3.70: presupuesto → un solo "Pasar a la venta"; el % de la lista se aplica según el medio que se elige al cobrar (lo agregado usa las reglas de la caja) · v3.69: dos medios más claro (botón "Dividir en dos medios", el recuadro reemplaza la grilla: Confirmar siempre a la vista, aviso del descuento menor) · v3.68: presupuestos − / + con el mouse · "No aceptó" se puede deshacer · nota de pedido con ✔ está / ✖ falta, Armó/Controló con nombre y fecha de impresión (REIMPRESIÓN) · v3.67: 💳 pago en dos medios (＋ o "Dos medios" al cobrar; descuento = el menor de los dos; sin cta. cte.) · v3.66: 💰 seña (se cobra como venta, congela precios) · retira en · estados (Señado, Entregado, No aceptó) · 🧾 nota de pedido con 🎨 · 🔗 pasar todas las listas del cliente con − seña · v3.65: 🏫 escuelas oficiales (hoja Escuelas: se elige por número o nombre y queda escrita igual siempre) · 👤 clientes de listas (por teléfono o nombre completa los datos) · v3.64: botón 💾 Guardar al lado de ＋ Nuevo (manda ya a la planilla) · v3.63: también pide teléfono (7+ números) · v3.62: no se puede pasar a otro presupuesto (＋ Nuevo, ＋ Otra lista, abrir otro) si el actual tiene productos y le falta el nombre · v3.61: sala ↔ sección (Sala de 3 = 1ª, 4 = 2ª, 5 = 3ª): ayuda bajo el campo y la plantilla se encuentra escribiendo cualquiera de las dos · v3.60: 📝 presupuestos en la planilla (se buscan desde cualquier sucursal) · teléfono, escuela, sala, ×listas iguales, ＋ otra lista · 📚 plantillas por escuela + sala · v3.59: 🔫 el lector se reconoce aunque no mande Enter o sea más lento · 8 a 14 números en la búsqueda + Enter = código (solo exacto) · v3.58: 🔫 lector de códigos: un escaneo en un campo de números (precio, cantidad, paga con, montos) no se toma y el código va a la búsqueda · un código escaneado agrega solo el producto EXACTO; si no está cargado se avisa SOLO a Roman (sin que el cajero escriba nada) · números de 10+ cifras se rechazan · v3.57: Falcon: 🖨 Ticket también de las ventas de la otra PC (con descuento y combos si el script es v3.54) · v3.56: la anulación manda quién y cuándo anuló (control del panel, necesita script con S2; sin cambios en pantalla) · v3.55: 🔒 consultas a la planilla por POST: la clave y el PIN ya no van en la dirección (necesita script v3.51) · v3.54: 📝 Faltantes abre la libreta de la sucursal en otra pestaña (faltantes.html?suc=, necesita script v3.49) · v3.53: QR de reseñas de Google en el ticket de las 4 sucursales · v3.52: 💳 cobrando más claro (velo sobre la búsqueda, color del medio, aviso si escribe o escanea) · ticket A4 con "Ahorraste" y datos de sucursales · cierre anterior: primero se ve, después se imprime · billetes: solo cantidades enteras · v3.51: 📝 faltantes como hoja de libreta + remito "En camino" al costado · v3.50: 📝 faltantes sin cantidad obligatoria, buscador del catálogo, "🚚 En camino" aparte · Catálogo → 🏷️ Etiquetas ·   // v3.49: 📋 de lista: los que vienen en pack muestran ENTERO y SUELTO (el cajero elige) · v3.48: 📋 productos que no están en el catálogo, con precio de las listas de proveedores
const NEGOCIO = "Lita & Añaños";
/* PRUEBA: caja-rapida.html?prueba → sucursal PRUEBA para que el encargado pruebe versiones nuevas sin pisar a nadie.
   Usa el catálogo y la conexión reales, guarda aparte en esta PC y lo que manda a la planilla queda marcado PRUEBA
   (el panel, los cobros, los saldos y compras lo ignoran; se borra con borrarPruebas() en el script). */
const PRUEBA = new URLSearchParams(location.search).has("prueba") && !new URLSearchParams(location.search).has("demo");
const SUCS = PRUEBA ? ["PRUEBA"] : ["FALCON","NACION","MORENO","SOMISA","DEPOSITO"];   // DEPOSITO: caja de atrás (cta. cte., transferencias, pruebas con caja-beta)
const SUC_LBL = s => ({NACION:"Nación", DEPOSITO:"Depósito", ENVIO:"🚚 Envío"})[s] || s[0] + s.slice(1).toLowerCase();   // v3.80: ENVIO
const PCS_POR_SUC = {FALCON: 2};       // sucursales con más de una computadora
const MEDIOS = [                       // tecla = atajo en el cobro · Tab pasa al siguiente
  {k:"efectivo", l:"Efectivo",      tecla:"E"},
  {k:"postnet",  l:"Postnet / QR",  tecla:"P"},
  {k:"transf",   l:"Transferencia", tecla:"T"},
  {k:"qrnacion", l:"QR Nación",     tecla:"N"},   // v3.96: promo del Banco Nación, aparte de Postnet / QR (Payway)
  {k:"ctacte",   l:"Cta. cte.",     tecla:"C"},   // queda debiendo: suma al saldo del cliente
];
const FIJOS_BASE = [                   // categorías de precio abierto, en este orden (Alt+1…5) si el script no manda la hoja Botones
  {cod:"FOTO", nombre:"Fotocopias", cat:"FOTOCOPIAS", emo:"📄"},
  {cod:"KIOSCO", nombre:"Kiosco",   cat:"KIOSCO",     emo:"🍬"},
  {cod:"LIB",  nombre:"Librería",   cat:"LIBRERÍA",   emo:"✏️"},
  {cod:"VAR",  nombre:"Varios",     cat:"VARIOS",     emo:"📦"},
  {cod:"SUBE", nombre:"Carga SUBE", cat:"SUBE",       emo:"🚌"},
];
/* Desde script v3.25 los botones salen de la hoja "Botones" (nombre, emoji, categoría, sucursales, descuento SI/NO) */
let CATS_SIN_DESC = new Set();
let FIJOS = FIJOS_BASE;
const BILLETES = [20000,10000,2000,1000,500,200,100];
const REDONDEO = 10;                   // los precios se redondean hacia arriba a múltiplos de esto
const DIAS_GUARDADO = 30;              // ventas ya enviadas más viejas que esto se borran de la PC
const MIN_SIN_SEÑAL = 3;               // una PC sin conectarse hace más de esto aparece en amarillo en el cierre

/* catálogo de muestra: solo se usa si la PC nunca se conectó a la planilla */
const SAMPLE = [
  ["7790040","Birome BIC Cristal azul","ESCRITURA",900,""],["7791001","Lápiz grafito Faber-Castell HB","ESCRITURA",750,""],
  ["7792001","Cuaderno Rivadavia ABC tapa dura 50h","CUADERNOS ABC",6900,"7792002 7792003"],["7792020","Plasticola 40g","ADHESIVOS",1300,""],
  ["7793001","Resma A4 75g Boreal","RESMAS",9800,""],["7793020","Cinta adhesiva 12mm x 30m","CINTAS ADHESIVAS",850,""],
  ["7794001","Pilas AA Duracell x2","VARIOS",4200,""]
].map(([cod,nombre,cat,precio,alt]) => ({cod,nombre,cat,precio,alt}));

/* DEMO: abrir la caja con ?demo al final del link (o "Probar la caja en modo demo" al ingresar).
   Sirve para mostrar el sistema o practicar: catálogo y empleados inventados, guarda solo en esta pestaña
   (se borra al cerrarla) y NUNCA se conecta a la planilla. */
const DEMO = new URLSearchParams(location.search).has("demo");
const DEMO_CAT = {items: [...SAMPLE, {cod:"7790041", nombre:"Birome BIC azul (combo)", cat:"ESCRITURA", precio:900, alt:"", combo:"3x2400/10x7500"},
    {cod:"7795001", nombre:"Carpeta N°3 escolar", cat:"CARPETAS", precio:5400, alt:""}, {cod:"7795010", nombre:"Mochila espalda 16\"", cat:"MOCHILAS", precio:38900, alt:""}],
  empleados: ["Ana","Bruno","Caro"].map(nombre => ({nombre, avatar:null})), avisos: [], config: {kiosco: ["MORENO"]},
  descuentos: {efectivo:[[15000,10]], monto:[[50000,5],[100000,8]], unidades:[[50,5]]},
  clientes: [{nombre:"Escuela N°5", tipo:"Empresa", pct:12, ctacte:true}, {nombre:"Marta (docente)", tipo:"Especial", pct:8}, {nombre:"Club Somisa", tipo:"Empresa", pct:0, ctacte:true}],
  saldos: {"Escuela N°5": 48500, "Club Somisa": 0, "Ana": 12400},
  equipo: {pct:30, tope:50000, resmasX:1.3, personas:["Ana","Bruno"], resmas:{"7793001":6500}, resmasSinCosto:0, choques:[]},   // v3.85
  links: [{nombre:"Google Keep", url:"https://keep.google.com", sucursal:"", empleado:""}], tarifas: {}, fuente: "demo"};

/* =====================================================================
   2. UTILIDADES
   ===================================================================== */
const $ = s => document.querySelector(s);
const norm = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();
const money = n => "$ " + Math.round(n).toLocaleString("es-AR");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad = n => String(n).padStart(2,"0");
const ymd = d => d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const hm  = d => pad(d.getHours())+":"+pad(d.getMinutes());
const fechaAR = f => { const t = String(f ?? ""); return /^\d{4}-\d{2}-\d{2}/.test(t) ? t.slice(0,10).split("-").reverse().join("/") : t; };
const medioL = k => k === "mixto" ? "Dos medios" : (MEDIOS.find(m => m.k === k) || {l:k}).l;
/* v3.67 · 💳 pago en dos medios: la venta queda con medio "mixto" y pagos [{m, monto}, {m, monto}] (cada parte va a su medio en el cierre) */
const pagosDe = s => s.pagos && s.pagos.length ? s.pagos : [{m:s.medio, monto:s.total}];
const medioVenta = s => s.pagos && s.pagos.length ? s.pagos.map(x => `${medioL(x.m)} ${money(x.monto)}`).join(" + ") : medioL(s.medio);
const usaMedio = (s, k) => pagosDe(s).some(x => x.m === k);
const pagosTxt = s => s.pagos && s.pagos.length ? s.pagos.map(x => `${medioL(x.m)} ${Math.round(x.monto)}`).join(" + ") : "";   // para la planilla (columna Pagos)
const inicioHoy = () => { const d=new Date(); d.setHours(0,0,0,0); return d.getTime(); };
const nro = s => (s.pc ? s.pc+"-" : "") + s.n;
/* COMBOS (columna Combo del Catálogo): uno o varios escalones separados por "/" o ",": "3x20000/10x63000" = 3 por $20.000 o 10 por $63.000.
   La caja arma la combinación más barata (12 = 10 + 2 sueltas). Las unidades que entran en combo NO llevan descuento (ya tienen precio
   especial), pero su monto SÍ suma para llegar al "desde $" de los descuentos. Sirve en Venta y Presupuestos. */
function leerCombo(t){
  const out = String(t || "").split(/[\/;|,]+/).map(x => x.match(/^\s*(\d+)\s*[xX×]\s*\$?\s*([\d.]+)\s*$/)).filter(Boolean)
    .map(m => ({q:+m[1], p:Math.round(toNum(m[2]))})).filter(c => c.q >= 2 && c.p > 0).sort((a,b) => a.q - b.q);
  return out.length ? out : null;
}
const escalones = c => !c ? [] : Array.isArray(c) ? c : [c];   // ventas y presupuestos guardados antes de v3.42 tienen un solo {q,p}
function combinar(l){            // → {total, sueltas}: el precio más barato de la línea y cuántas unidades quedan a precio normal
  const T = escalones(l.combo), cant = +l.cant || 0, n = Math.floor(cant);
  if(!T.length || n < T[0].q || n > 20000) return {total: cant * l.precio, sueltas: cant};
  const c = new Array(n + 1).fill(0), su = new Array(n + 1).fill(0);
  for(let k = 1; k <= n; k++){ c[k] = c[k-1] + l.precio; su[k] = su[k-1] + 1;
    T.forEach(t => { if(t.q <= k && c[k - t.q] + t.p < c[k]){ c[k] = c[k - t.q] + t.p; su[k] = su[k - t.q]; } }); }
  return {total: c[n] + (cant - n) * l.precio, sueltas: su[n] + (cant - n)};
}
const subt = l => combinar(l).total;
const conCombo = l => escalones(l.combo).length > 0 && subt(l) < (+l.cant || 0) * l.precio - 0.5;
const comboTxt = c => escalones(c).length ? "🏷️ " + escalones(c).map(t => `${t.q}x${money(t.p).replace("$ ","$")}`).join(" · ") : "";
function toNum(s){
  s = String(s ?? "").replace(/[$\s]/g,""); if(!s) return 0;
  if(s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g,"").replace(",",".") : s.replace(/,/g,"");
  else if(s.includes(",")) s = s.replace(",",".");
  else if(/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g,"");
  const n = parseFloat(s); return isFinite(n) ? n : 0;
}
/* Avatares dibujados (estilo Notion). Cada persona arma el suyo: pelo, ojos, boca, anteojos, barba y color de fondo.
   Se guarda como texto corto, ej. "p3o1b0a2v1f4". Sin elegir: sale uno automático según el nombre. */
const AV_TOP = 'M15 34c-1-15 7-23 17-23s18 8 17 23c-3-8-9-12-17-12s-14 4-17 12z';
const AV = {
  p: [ // pelo: {b: detrás de la cara, f: delante}
    {n:"Corto",     f:`<path d="${AV_TOP}"/>`},
    {n:"Largo",     b:'<path d="M10 54V31c0-14 9-22 22-22s22 8 22 22v23H43V33H21v21z"/>', f:`<path d="${AV_TOP}"/>`},
    {n:"Rulos",     f:'<circle cx="19" cy="25" r="7"/><circle cx="26" cy="17" r="8"/><circle cx="37" cy="16" r="8"/><circle cx="45" cy="24" r="7"/><circle cx="15" cy="32" r="4.5"/><circle cx="49" cy="32" r="4.5"/><circle cx="32" cy="20" r="7"/>'},
    {n:"Colitas",   b:'<ellipse cx="10" cy="43" rx="6" ry="8"/><ellipse cx="54" cy="43" rx="6" ry="8"/>', f:`<path d="${AV_TOP}"/>`},
    {n:"Rodete",    f:`<path d="${AV_TOP}"/><circle cx="32" cy="8" r="5.5"/>`},
    {n:"Raya",      f:'<path d="M15 33c0-14 8-22 18-22 9 0 17 7 16 20-6-1-12-5-15-10-4 6-11 10-19 12z"/>'},
    {n:"Flequillo", b:'<path d="M12 52V32c0-14 9-22 20-22s20 8 20 22v20h-6V34H18v18z"/>', f:'<path d="M15 31c0-11 7-19 17-19s17 8 17 19z"/>'},
    {n:"Cola",      b:'<path d="M42 13c11-3 18 8 15 21-1 6-4 10-7 12 1-9-1-17-8-21z"/>', f:`<path d="${AV_TOP}"/>`},
    {n:"Parado",    f:'<path d="M15 34c-1-9 1-15 5-18l0-7 5 5 3-8 4 7 4-7 3 8 5-5 0 7c4 3 6 9 5 18-3-8-9-12-17-12s-14 4-17 12z"/>'},
    {n:"Afro",      b:'<circle cx="32" cy="27" r="22"/>', f:`<path d="${AV_TOP}"/>`},
    {n:"Pelado",    f:'<path d="M22 20q10-5 20 0" fill="none" stroke="#111" stroke-width="1.6" stroke-linecap="round"/>'},
  ],
  o: [ // ojos
    {n:"Puntos",  s:'<circle cx="25.5" cy="37" r="1.9"/><circle cx="38.5" cy="37" r="1.9"/>'},
    {n:"Felices", s:'<path d="M23 38q2.5-3.2 5 0M36 38q2.5-3.2 5 0" fill="none" stroke="#111" stroke-width="1.8" stroke-linecap="round"/>'},
    {n:"Guiño",   s:'<circle cx="25.5" cy="37" r="1.9"/><path d="M36 37.5h5" stroke="#111" stroke-width="1.8" stroke-linecap="round"/>'},
    {n:"Grandes", s:'<ellipse cx="25.5" cy="36.5" rx="2.2" ry="3"/><ellipse cx="38.5" cy="36.5" rx="2.2" ry="3"/><circle cx="26.3" cy="35.6" r=".8" fill="#fff"/><circle cx="39.3" cy="35.6" r=".8" fill="#fff"/>'},
  ],
  b: [ // boca
    {n:"Sonrisa",  s:'<path d="M27 46q5 4 10 0" fill="none" stroke="#111" stroke-width="2" stroke-linecap="round"/>'},
    {n:"Seria",    s:'<path d="M28.5 47h7" stroke="#111" stroke-width="2" stroke-linecap="round"/>'},
    {n:"Sorpresa", s:'<ellipse cx="32" cy="47" rx="2.4" ry="3"/>'},
    {n:"Risa",     s:'<path d="M27 45q5 6 10 0z"/>'},
    {n:"De costado", s:'<path d="M28 47q5 1.5 9-2.5" fill="none" stroke="#111" stroke-width="2" stroke-linecap="round"/>'},
  ],
  a: [ // anteojos
    {n:"Sin", s:""},
    {n:"Redondos",  s:'<g fill="none" stroke="#111" stroke-width="1.8"><circle cx="25.5" cy="37" r="5"/><circle cx="38.5" cy="37" r="5"/><path d="M30.5 37h3M20.5 36l-4-1M43.5 36l4-1"/></g>'},
    {n:"Cuadrados", s:'<g fill="none" stroke="#111" stroke-width="1.8"><rect x="20" y="32.5" width="11" height="9" rx="2"/><rect x="33" y="32.5" width="11" height="9" rx="2"/><path d="M31 36.5h2M20 35.5l-4-1M44 35.5l4-1"/></g>'},
    {n:"De sol",    s:'<g stroke="#111" stroke-width="1.8"><rect x="19.5" y="33" width="12" height="8" rx="3"/><rect x="32.5" y="33" width="12" height="8" rx="3"/><path d="M31 36h2M19.5 35.5l-4-1M44.5 35.5l4-1" fill="none"/></g>'},
  ],
  v: [ // barba y bigote
    {n:"Sin", s:""},
    {n:"Bigote", s:'<path d="M25.5 44.6q3.3-2.8 6.5-.7q3.2-2.1 6.5.7q-3.3 1-6.5-.1q-3.2 1.1-6.5.1z"/>'},
    {n:"Barba",  s:'<path d="M16.5 41c1 9 7 15 15.5 15s14.5-6 15.5-15c-3 4-6 7-10 7.5-2 1.3-4 1.6-5.5 1.6s-3.5-.3-5.5-1.6c-4-.5-7-3.5-10-7.5z"/>'},
    {n:"Completa", s:'<path d="M16.5 41c1 9 7 15 15.5 15s14.5-6 15.5-15c-3 4-6 7-10 7.5-2 1.3-4 1.6-5.5 1.6s-3.5-.3-5.5-1.6c-4-.5-7-3.5-10-7.5z"/><path d="M25.5 44.6q3.3-2.8 6.5-.7q3.2-2.1 6.5.7q-3.3 1-6.5-.1q-3.2 1.1-6.5.1z"/>'},
  ],
  f: [ // fondo: colores plenos, como los avatares de referencia (anillo de color + círculo blanco)
    {n:"Gris",     c:"#E6E4E3"}, {n:"Rojo",     c:"#F24C2E"}, {n:"Naranja", c:"#FF8A1F"}, {n:"Amarillo", c:"#FDB52D"},
    {n:"Verde",    c:"#22B573"}, {n:"Celeste",  c:"#3DBFE8"}, {n:"Azul",    c:"#0E7FE1"}, {n:"Violeta",  c:"#8E5BE8"},
    {n:"Rosa",     c:"#F26FAE"}, {n:"Negro",    c:"#2B2A28"},
  ],
};
const AV_PARTES = ["p","o","b","a","v","f"];
const AV_VIEJO = i => ({p: i%6, o:0, b: Math.floor(i/6), a: (i%6 + Math.floor(i/6)) % 4 === 0 ? 1 : 0, v:0, f:0});   // las 24 caritas de antes
function avSpec(nombre, guardado){
  if(guardado != null && guardado !== ""){
    if(/^\d+$/.test(String(guardado))) return AV_VIEJO(+guardado);
    const s = {}; String(guardado).replace(/([pobavf])(\d+)/g, (_,k,n) => s[k] = Math.min(+n, AV[k].length-1));
    if(AV_PARTES.every(k => k in s)) return s;
  }
  let h = 7; for(const c of String(nombre)) h = (h*31 + c.charCodeAt(0)) >>> 0;
  const pick = n => { const r = h % n; h = Math.floor(h / n) + 17; return r; };
  return {p: pick(AV.p.length), o: pick(2), b: pick(AV.b.length), a: pick(5) === 0 ? 1 : 0, v: 0, f: pick(AV.f.length)};
}
const avTexto = s => AV_PARTES.map(k => k + s[k]).join("");
function avatarSVG(nombre, guardado){
  const s = typeof guardado === "object" && guardado ? guardado : avSpec(nombre, guardado), pelo = AV.p[s.p];
  return `<svg viewBox="0 0 64 64" class="av" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="${AV.f[s.f].c}"/><circle cx="32" cy="32" r="23.5" fill="#fff"/>
<g transform="translate(32 33) scale(.68) translate(-32 -33)"><g fill="#111">${pelo.b||""}</g>
<g fill="#fff" stroke="#111" stroke-width="2.2"><circle cx="15.5" cy="38" r="3.5"/><circle cx="48.5" cy="38" r="3.5"/><ellipse cx="32" cy="37" rx="16.5" ry="18.5"/></g>
<g fill="#111">${pelo.f}${AV.v[s.v].s}</g>
<g fill="#111">${AV.o[s.o].s}<path d="M32 38q-2.5 4 .5 5" fill="none" stroke="#111" stroke-width="1.6" stroke-linecap="round"/></g>
<g fill="#111">${s.v >= 2 ? AV.b[s.b].s.replace(/#111/g,"#fff").replace(/^<(path|ellipse)/, '<$1 fill="#fff"') : AV.b[s.b].s}</g>
${AV.a[s.a].s}</g></svg>`;
}
const saludo = () => { const x = new Date().getHours(); return x < 13 ? "☀️ ¡Buen día" : x < 20 ? "🌤️ ¡Buenas tardes" : "🌙 ¡Buenas noches"; };
let toastT;
function toast(m, ms=2600){ const t=$("#toast"); t.textContent=m; t.hidden=false; clearTimeout(toastT); toastT=setTimeout(()=>t.hidden=true, ms); }
async function copiar(txt, msg){
  try{ await navigator.clipboard.writeText(txt); toast(msg); }
  catch(e){ const ta=document.createElement("textarea"); ta.value=txt; document.body.appendChild(ta); ta.select();
    try{ document.execCommand("copy"); toast(msg); }catch(_){ toast("No se pudo copiar"); } ta.remove(); }
}
function dobleToque(b, texto, accion){   // acciones delicadas: el primer clic pide confirmación
  if(!b.dataset.ok){ const orig=b.innerHTML; b.dataset.ok=1; b.textContent=texto;
    setTimeout(()=>{ if(b.isConnected){ delete b.dataset.ok; b.innerHTML=orig; } }, 3000); return; }
  delete b.dataset.ok; accion();
}

/* =====================================================================
   3. GUARDADO EN EL NAVEGADOR (con aviso si se llena)
   ===================================================================== */
let LS = null;
try{ const S = DEMO ? sessionStorage : localStorage; S.setItem("caja._t","1"); S.removeItem("caja._t"); LS = S; }catch(e){}   // demo: solo esta pestaña
let bloqueada = false, espacioLleno = false;
/* BETA: el mismo archivo subido como caja-beta.html (lo usa el Depósito). Datos reales, pero guarda aparte en la PC:
   así una versión nueva se prueba un día ahí antes de subirla como caja-rapida.html para las sucursales. */
const BETA = !PRUEBA && /beta/i.test(location.pathname);
const PFX = PRUEBA ? "prueba." : BETA ? "beta." : "caja.";
/* v3.50: la pestaña de la BETA (y de PRUEBA) se distingue: otro ícono y "🧪" en el título. Mismo archivo: lo decide la dirección */
if(BETA || PRUEBA){ try{ const ic = document.querySelector('link[rel="icon"]'), c = BETA ? "#7b4fd6" : "#e8781e", l = BETA ? "β" : "P";
  ic.type = "image/svg+xml"; ic.removeAttribute("sizes");
  ic.href = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${c}"/><text x="32" y="46" font-size="42" font-weight="700" font-family="Arial,sans-serif" text-anchor="middle" fill="#fff">${l}</text></svg>`);
  document.title = (BETA ? "🧪 BETA · " : "🧪 PRUEBA · ") + document.title; }catch(e){} }   // la caja de prueba / beta guarda aparte: no toca ventas ni turno de la caja normal
function leer(k, d){ if(!LS) return d; try{ const v=LS.getItem(PFX+k); return v==null ? d : JSON.parse(v); }catch(e){ return d; } }
function guardar(k, v){
  if(bloqueada || !LS) return;
  try{ LS.setItem(PFX+k, JSON.stringify(v)); if(espacioLleno){ espacioLleno=false; renderMeta(); } }
  catch(e){ espacioLleno=true; renderMeta(); toast("⚠ No se pudo guardar: el navegador está lleno. Avisá al encargado.", 8000); }
}

/* =====================================================================
   4. ESTADO
   ===================================================================== */
let cfg = Object.assign({suc:"", pc:"", url:"", clave:"", nombres:[], turno:null, cierreRemoto:0}, leer("cfg", {}));
let cat = leer("catalog", null);        // {items, fuente:"planilla", fecha}
if(DEMO){ cfg.url = ""; cfg.clave = ""; cat = {...DEMO_CAT, fecha: Date.now()}; }
if(PRUEBA){ cfg.suc = "PRUEBA"; cfg.pc = "";
  if(!cfg.url){ try{ const real = JSON.parse(localStorage.getItem("caja.cfg") || "{}"); cfg.url = real.url || ""; cfg.clave = real.clave || ""; }catch(e){} }   // misma planilla que la caja real
  if(!cat){ try{ cat = JSON.parse(localStorage.getItem("caja.catalog") || "null"); }catch(e){} } }   // la demo nunca tiene planilla
let sales   = leer("sales", []).filter(s => !s.demo);
let cierres = leer("cierres", []);
let faltantes = leer("faltantes", []);
let gastos = leer("gastos", []);
let errores = leer("errores", []);
let pagosCC = leer("pagoscc", []);      // pagos de cuenta corriente recibidos en esta PC
let ccCli = null;                         // cliente de la venta actual a cuenta corriente       // avisos de error enviados desde esta PC (🔔 precio · 🐞 sistema)         // gastos anotados desde la caja (💸 Gasto)
let queue   = leer("queue", []).map(o => ({tipo:o.tipo, id:o.id}));
const MEDIO_VIEJO = {debito:"postnet", credito:"postnet", qr:"postnet"};
sales.forEach(s => { if(MEDIO_VIEJO[s.medio]) s.medio = MEDIO_VIEJO[s.medio]; });
let medioPreset = null;                 // un presupuesto pasado "en efectivo/transferencia" abre el cobro en ese medio
let cart = [], sel = 0, found = [], medio = null, ultimaId = null, turnoSrv = null;
let claveMal = false, verificada = 0;    // la caja confirma la clave antes de enviar (si cambió, no se pierde nada)
const turnoAbierto = () => cfg.turno && cfg.turno.fecha === ymd(new Date()) && cfg.suc;

function podar(){   // borra de la PC lo ya enviado y viejo (espacio del navegador)
  const lim = Date.now() - DIAS_GUARDADO*864e5, pend = new Set(queue.map(o => o.id));
  sales   = sales.filter(s => s.ts >= lim || pend.has(s.id));
  cierres = cierres.filter(c => c.hasta >= lim || pend.has(c.id));
  faltantes = faltantes.filter(f => f.ts >= lim || pend.has(f.id)); guardar("faltantes", faltantes);
  gastos = gastos.filter(g => g.ts >= lim || pend.has(g.id)); guardar("gastos", gastos);
  errores = errores.filter(x => x.ts >= lim || pend.has(x.id)); guardar("errores", errores);
  pagosCC = pagosCC.filter(x => x.ts >= lim || pend.has(x.id)); guardar("pagoscc", pagosCC);
  ccMods = ccMods.filter(x => x.ts >= lim || pend.has(x.modId)); guardar("ccmods", ccMods);
  Object.keys(flEst).forEach(k => { if(flEst[k].ts < lim && !pend.has(k)) delete flEst[k]; }); guardar("faltEst", flEst);
  guardar("sales", sales); guardar("cierres", cierres); guardar("queue", queue);
}

/* =====================================================================
   5. CATÁLOGO (viene de la planilla; si no hay conexión usa el último guardado)
   ===================================================================== */
let pool = [];
function armarFijos(){
  const B = (cat && Array.isArray(cat.botones) && cat.botones.length) ? cat.botones : null;
  if(B){
    FIJOS = B.filter(b => PRUEBA || !(b.sucs || []).length || b.sucs.includes(cfg.suc)).slice(0, 9).map(b => ({cod:b.cod, nombre:b.nombre, cat:b.cat, emo:b.emo, sinDesc:!b.desc}));
    CATS_SIN_DESC = new Set(FIJOS.filter(f => f.sinDesc).map(f => f.cat.toUpperCase()));
  } else {
    FIJOS = FIJOS_BASE; CATS_SIN_DESC = new Set();
  }
  $("#fijos").style.setProperty("--nf", Math.min(FIJOS.length, 5));
  $("#calcTo").innerHTML = FIJOS.map((f,i) => f.cat === "SUBE" ? "" : `<button class="btn soft sm" data-to="${i}" type="button">→ ${f.emo} ${esc(f.nombre)} <kbd>Alt+${i+1}</kbd></button>`).join("");
  $("#fijos").innerHTML = FIJOS.map((f,i) => `<button data-i="${i}"><span class="ic">${f.emo}</span><span class="row">${esc(f.nombre)}<kbd>Alt+${i+1}</kbd></span></button>`).join("");
}
function indexCatalog(){
  armarFijos();
  const items = (cat && cat.items) || SAMPLE;
  pool = [...FIJOS.map(f => ({...f, precio:0, alt:""})), ...items.map(p => ({...p, precio: Math.ceil((Number(p.precio)||0)/REDONDEO)*REDONDEO}))];
  pool.forEach(p => {
    p._codes = [p.cod, ...String(p.alt||"").split(/[\s,;|]+/)].filter(Boolean).map(norm);
    p._k = norm(p.nombre+" "+p.cat+" "+p.cod);
    p._open = !(p.precio > 0);
    p.combo = p._open ? null : leerCombo(p.combo);
  });
  try{ renderFavs(); }catch(e){}   // al arrancar todavía no existe: se dibuja en el arranque
}
const catDe = r => ({items:r.items, empleados:r.empleados||[], avisos:r.avisos||[], config:r.config||{}, links:r.links||[], tarifas:r.tarifas||{}, descuentos:r.descuentos||null,
  clientes:r.clientes||[], errores:r.errores||[], saldos:r.saldos||{}, botones:r.botones||null, equipo:r.equipo||null, version:r.version||"", fuente:"planilla", fecha:Date.now()});   // un solo lugar
async function cargarCatalogo(){ /* también trae empleados y avisos */
  if(DEMO || !cfg.url) return;
  try{
    const r = await api("catalogo");
    if(!r.items || !r.items.length) throw 0;
    cat = catDe(r);
    guardar("catalog", cat); indexCatalog(); renderMeta(); renderAvisos(); renderLinks();
    if(!$("#apertura").hidden) renderApertura();
  }catch(e){ if(e && e.tipo === "clave") claveMal = true; renderMeta(); }
}

/* =====================================================================
   6. PESTAÑA DUPLICADA: la pestaña nueva pregunta; si otra contesta, se bloquea
   ===================================================================== */
const canal = (!DEMO && "BroadcastChannel" in window) ? new BroadcastChannel(PRUEBA ? "caja-lya-prueba" : BETA ? "caja-lya-beta" : "caja-lya") : null;
let verificando = !!canal;
if(canal){
  canal.onmessage = e => {
    if(e.data === "hola?" && !bloqueada && !verificando) canal.postMessage("aca");
    else if(e.data === "aca" && verificando){ bloqueada = true; $("#bloqueo").hidden = false; $("#app").inert = true; $("#apertura").hidden = true; }
  };
  canal.postMessage("hola?");
}

/* =====================================================================
   7. APERTURA DE TURNO
   ===================================================================== */
let aSuc = "", aPc = "", aEmp = "";
const empleados = () => ((cat && cat.empleados) || []).map(x => typeof x === "string" ? {nombre:x, avatar:null} : x);
const avatarDe = n => { const e = empleados().find(x => x.nombre === n); return avatarSVG(n, e ? e.avatar : null); };
function abrirApertura(){
  aSuc = cfg.suc || ""; aPc = cfg.pc || ""; aEmp = "";
  $("#aNom").value = ""; $("#aErr").hidden = true;
  $("#aDespues").hidden = DEMO || corte() < inicioHoy();   // ya se cerró la caja hoy: recordatorio del cierre chico
  const hoyC = cierresHoy();                                // reimprimir para envolver el retiro
  $("#aCierres").hidden = !hoyC.length;
  $("#aCierres").innerHTML = hoyC.length ? `<span>🖨️ Cierres de hoy:</span>` + hoyC.map(c => `<button class="btn sm" data-cid="${esc(c.id)}" type="button" title="Imprimir para envolver el retiro">${hm(new Date(parseInt(String(c.id).split("-").pop(), 36) || c.hasta))} · ${esc(c.cajero)} · retiro ${money(c.retiro)}</button>`).join("") : "";
  renderApertura(); $("#apertura").hidden = false; $("#app").inert = true; setTimeout(portonApertura, 150);   // v3.85: 🕰️ portón
  setTimeout(() => ($("#aLibre").hidden ? $("#aSuc button[aria-pressed=true]") || $("#aSuc button") : $("#aNom")).focus(), 50);
}
function renderApertura(){
  $("#aHora").textContent = "Hoy " + new Date().toLocaleDateString("es-AR",{weekday:"long",day:"numeric",month:"long"}) + " · " + hm(new Date()) + " hs";
  $("#aSuc").innerHTML = SUCS.map(s => `<button data-s="${s}" aria-pressed="${s===aSuc}">${SUC_LBL(s)}</button>`).join("");
  const n = PCS_POR_SUC[aSuc] || 1;
  $("#aPcBox").hidden = n < 2;
  if(n < 2) aPc = "";
  $("#aPc").innerHTML = Array.from({length:n}, (_,i) => `<button data-p="${i+1}" aria-pressed="${String(i+1)===aPc}">PC ${i+1}</button>`).join("");
  const rl = relojActivo() && !!aSuc, emp = rl ? adentro(aSuc).map(x => x.persona) : empleados().map(x => x.nombre);   // v3.85: con el reloj, atienden los que ficharon
  if(rl && aEmp && !emp.includes(aEmp)) aEmp = "";
  $("#aReloj").hidden = !rl; $("#aQuienT").textContent = rl ? "¿Quién atiende? (los que ficharon la entrada)" : "¿Quién sos?";
  $("#aLibre").hidden = rl || emp.length > 0;
  $("#aEmp").innerHTML = emp.map(x => `<button data-n="${esc(x)}" aria-pressed="${x===aEmp}">${avatarDe(x)}${esc(x)}</button>`).join("")
    || (rl ? `<p class="note">Nadie fichó la entrada todavía: tocá <b>🕰️ Fichar entrada o salida</b>.</p>` : "");
  $("#aCarita").hidden = !aEmp;
  $("#aDemo").hidden = DEMO || PRUEBA; $("#aDemoSalir").hidden = !DEMO && !PRUEBA;
}
$("#aSuc").addEventListener("click", e => { const b=e.target.closest("button"); if(!b) return; aSuc=b.dataset.s; renderApertura(); });
$("#aPc").addEventListener("click", e => { const b=e.target.closest("button"); if(!b) return; aPc=b.dataset.p; renderApertura(); });
$("#aEmp").addEventListener("click", e => { const b=e.target.closest("button"); if(!b) return; aEmp=b.dataset.n; renderApertura(); $("#bAbrir").focus(); });
$("#aNom").addEventListener("keydown", e => { if(e.key==="Enter"){ e.preventDefault(); abrirTurno(); } });
$("#bAbrir").onclick = abrirTurno;
/* elegir carita: se guarda en la planilla (hoja Empleados, columna Avatar) y se ve igual en todas las PC */
let avNombre = "", avEdit = null;
const AV_NOMBRES = {p:"Pelo", o:"Ojos", b:"Boca", a:"Anteojos", v:"Barba y bigote", f:"Color de fondo"};
function abrirCaritas(nombre){
  if(!nombre) return; avNombre = nombre;
  const e = empleados().find(x => x.nombre === nombre); avEdit = avSpec(nombre, e ? e.avatar : null);
  $("#avQuien").textContent = nombre + ": elegí cada parte. Se ve igual en todas las PC.";
  renderCaritas(); $("#avOverlay").hidden = false;
}
function renderCaritas(){
  $("#avPrev").innerHTML = avatarSVG(avNombre, avEdit);
  $("#avOpc").innerHTML = AV_PARTES.map(k => `<div class="av-fila"><b>${AV_NOMBRES[k]}</b><div>${AV[k].map((op,i) =>
    k === "f" ? `<button class="color" data-k="f" data-i="${i}" aria-pressed="${avEdit.f===i}" title="${op.n}" style="background:${op.c}"></button>`
              : `<button data-k="${k}" data-i="${i}" aria-pressed="${avEdit[k]===i}" title="${op.n}">${avatarSVG(avNombre, {...avEdit, [k]:i})}</button>`).join("")}</div></div>`).join("");
}
$("#avOpc").addEventListener("click", e => { const b = e.target.closest("button"); if(!b) return; avEdit = {...avEdit, [b.dataset.k]: +b.dataset.i}; const y = $("#avOpc").scrollTop; renderCaritas(); $("#avOpc").scrollTop = y; });
$("#avAzar").onclick = () => { avEdit = Object.fromEntries(AV_PARTES.map(k => [k, Math.floor(Math.random()*AV[k].length)])); if(Math.random() < .6) avEdit.v = 0; if(Math.random() < .6) avEdit.a = 0; renderCaritas(); };
$("#aCarita").onclick = () => abrirCaritas(aEmp);
$("#wAv").onclick = () => cfg.turno && abrirCaritas(cfg.turno.cajero);
$("#avCerrar").onclick = () => { $("#avOverlay").hidden = true; };
$("#avOk").onclick = () => {
  const a = avTexto(avEdit);
  if(cat && cat.empleados){ cat.empleados = empleados().map(x => x.nombre === avNombre ? {...x, avatar:a} : x); guardar("catalog", cat); }
  if(cfg.url) post({tipo:"avatar", nombre:avNombre, avatar:a}).catch(()=>{});
  $("#avOverlay").hidden = true; renderMeta(); if(!$("#apertura").hidden) renderApertura();
  toast("✨ ¡Carita nueva!");
};
function abrirTurno(){
  guardar("herrAbierto", false); guardar("linksMin", true); renderGrupo(); renderLinks();   // v3.96: la barra lateral entra en 768 de alto (se abren con un toque)
  const lista = !$("#aLibre").hidden ? "" : aEmp, nom = lista || $("#aNom").value.trim().replace(/\s+/g," ");
  const falta = !aSuc ? "Elegí la sucursal." : (PCS_POR_SUC[aSuc] > 1 && !aPc) ? "Elegí qué computadora es esta." : !nom ? (relojActivo() ? "Elegí quién atiende. Si no estás en la lista, fichá la entrada (🕰️)." : "Elegí tu nombre.") : "";
  if(falta){ $("#aErr").textContent = falta; $("#aErr").hidden = false; return; }
  const nombre = nom[0].toUpperCase() + nom.slice(1);
  cfg.suc = aSuc; cfg.pc = aPc;
  cfg.turno = {cajero:nombre, desde:Date.now(), fecha:ymd(new Date())}; setTimeout(renderFavs, 0);
  guardar("cfg", cfg);
  if(DEMO) ventasDemo();
  indexCatalog();
  $("#apertura").hidden = true; $("#app").inert = false;
  ultimaId = null; renderMeta(); renderAvisos(); renderLinks(); showTab("venta"); cargarNota(); enviarEstado();
  toast(`${saludo()}, ${nombre}! Turno abierto ${hm(new Date())} hs`);
  buscarPendiente(true);
}

/* =====================================================================
   7b. VENTAS DESPUÉS DEL CIERRE
   Si en días anteriores alguien vendió después del cierre y no hizo el cierre chico, al abrir el turno
   la caja avisa y permite cerrar esas ventas (turno con "hasta" = ayer a la noche). No toca el turno de hoy.
   ===================================================================== */
let pend = null, cerrandoPend = false;
const rangoPend = () => ({sucursal:cfg.suc, hoy:inicioHoy() - 7*864e5, hasta:inicioHoy() - 1, pc:cfg.pc||""});
const pendTxt = p => `${p.ventas} venta${p.ventas > 1 ? "s" : ""} del ${fechaAR(ymd(new Date(p.ultima)))} (${hm(new Date(p.primera))}${p.ultima !== p.primera ? " a " + hm(new Date(p.ultima)) : ""} hs) por ${money(Object.values(p.porMedio).reduce((a,b) => a + b, 0))}` + (p.cajeros && p.cajeros.length ? `, cobró ${p.cajeros.join(" y ")}` : "");
async function buscarPendiente(avisar){
  if(DEMO || !cfg.url || !cfg.suc) return;
  try{
    const r = await api("turno", rangoPend()); if(r.error || r.primera == null && r.ventas) return;   // script anterior a v3.25: no sabe de "hasta"
    pend = r.ventas > 0 && r.primera ? r : null;
  }catch(e){ return; }
  $("#bPend").hidden = !pend; if(!pend) return;
  $("#pendPrev").textContent = pendTxt(pend);
  if(avisar){ $("#pdTxt").textContent = pendTxt(pend) + "."; $("#pdOverlay").hidden = false; $("#pdOk").focus(); }
}
function cerrarPendiente(){ if(!pend) return; $("#pdOverlay").hidden = true; cerrandoPend = true; showTab("cierre"); }
$("#pdOk").onclick = cerrarPendiente;
$("#pdLuego").onclick = () => { $("#pdOverlay").hidden = true; toast("Queda el botón 🌙 en la barra lateral"); focusQ(); };
$("#bPend").onclick = cerrarPendiente;
$("#cPendX").onclick = () => showTab("venta");
/* Sucursal con 2 PC (Falcon): cada minuto pregunta si la otra PC cerró la caja; si cerró, avisa y ofrece cerrar el turno acá */
let rcVisto = 0;
async function revisarCierreOtraPC(){
  if(DEMO || !cfg.url || !turnoAbierto() || (PCS_POR_SUC[cfg.suc] || 1) < 2 || !$("#rcOverlay").hidden) return;
  let r; try{ r = await api("cierreSuc", {sucursal:cfg.suc}); }catch(e){ return; }
  if(!r || r.error || !(r.ts > cfg.turno.desde) || r.ts <= rcVisto || cierres.some(c => c.id === r.id)) return;   // script viejo, cierre anterior al turno o el de esta PC
  if(r.ts > (cfg.cierreRemoto || 0)){ cfg.cierreRemoto = r.ts; guardar("cfg", cfg); }   // las ventas ya cerradas quedan bloqueadas para anular / cambiar medio
  rcVisto = r.ts;
  $("#rcTxt").textContent = `${r.pc ? "La PC " + r.pc : "Otra PC"} cerró la caja de ${SUC_LBL(cfg.suc)} a las ${hm(new Date(r.ts))}` + (r.cajero ? ` (${r.cajero})` : "") + ".";
  $("#rcOverlay").hidden = false; $("#rcOk").focus();
}
$("#rcOk").onclick = () => {
  $("#rcOverlay").hidden = true;
  if(cart.length && !confirm("Hay una venta sin cobrar en pantalla. ¿Cerrar el turno igual?")) return;
  cart = []; renderCart(); cfg.turno = null; guardar("cfg", cfg); toast("Turno cerrado en esta PC"); abrirApertura();
};
$("#rcSigo").onclick = () => { $("#rcOverlay").hidden = true; toast("🌙 Antes de irte, hacé el cierre chico de lo que vendas"); focusQ(); };
/* aviso al cerrar la pestaña o el navegador si hay ventas sin cerrar en esta PC */
window.addEventListener("beforeunload", e => {
  if(DEMO || !turnoAbierto()) return;
  const desde = Math.max(corte(), inicioHoy());
  if(sales.some(x => x.sucursal === cfg.suc && !x.anulada && x.ts > desde)){ e.preventDefault(); e.returnValue = ""; }
});
function cierresHoy(){   // cierres hechos en esta PC desde las 0 h (la hora sale del ID: incluye el cierre de ventas de ayer hecho hoy)
  const hecho = c => parseInt(String(c.id).split("-").pop(), 36) || c.hasta;
  return cierres.filter(c => c.sucursal === cfg.suc && hecho(c) >= inicioHoy()).sort((a,b) => hecho(b) - hecho(a)).slice(0, 6);
}
$("#aCierres").addEventListener("click", e => { const b = e.target.closest("[data-cid]"); if(!b) return; const c = cierres.find(x => x.id === b.dataset.cid); if(c) imprimir(cierreHTML(c), "Cierre " + c.sucursal); });
/* demo: unas ventas de ejemplo para que "Ventas de hoy" y el cierre no arranquen vacíos */
function ventasDemo(){
  if(sales.some(s => s.fecha === ymd(new Date()) && s.sucursal === cfg.suc)) return;
  const items = DEMO_CAT.items, medios = ["efectivo","postnet","efectivo","transf","efectivo","postnet"], t0 = Date.now() - 3*36e5;
  medios.forEach((m, i) => {
    const p = items[(i*3) % items.length], cant = 1 + (i % 3), t = new Date(t0 + i*25*60000);
    sales.push({id:"DEMO-"+t.getTime().toString(36)+i, fecha:ymd(t), hora:hm(t), ts:t.getTime(), sucursal:cfg.suc, pc:cfg.pc||"", cajero:cfg.turno.cajero,
      n:i+1, items:[{cod:p.cod, nombre:p.nombre, cat:p.cat, cant, precio:p.precio}], total:cant*p.precio, medio:m, pagaCon:null, anulada:false});
  });
  guardar("sales", sales);
}
$("#bSalir").onclick = () => { if(cart.length && !confirm("Hay una venta sin cobrar. ¿Cambiar de cajero igual?")) return; cart=[]; resetDesc(); renderCart(); ccCli=null; abrirApertura(); };

/* =====================================================================
   8. PESTAÑAS
   ===================================================================== */
const TABS = {venta:["🛒","Venta"], presu:["📝","Presupuestos"], copias:["🖨️","Cotizar copias"], kiosco:["💲","Calc de precios"], ctacte:["📒","Cuenta corriente"], catalogo:["🏷️","Etiquetas"], ventas:["🧾","Ventas de hoy"], cierre:["💵","Cierre de caja"], ajustes:["⚙️","Ajustes"]};
document.querySelectorAll("nav button[data-tab]").forEach(b => b.onclick = () => {
  if(b.dataset.tab === "falt") return abrirFaltantes();                                     // v3.54
  const entra = b.dataset.tab === "presu" && $("#tab-presu").hidden; showTab(b.dataset.tab); if(entra) presuEntrar();   // v3.74
});
$("#bIrCierre").onclick = () => {
  if(cart.length){ toast("Hay una venta sin cobrar: cobrala o vaciala antes de cerrar la caja"); return; }
  showTab("cierre");
};
$("#bVolverVenta").onclick = () => showTab("venta");
/* grupo "Herramientas" (Copias, Catálogo y Precios kiosco): se pliega y queda recordado en esta PC */
/* barra lateral fija / oculta (v3.44) */
let latT = null;
function renderLateral(){
  const fija = leer("latFija", true); document.body.classList.toggle("lat-auto", !fija); if(fija) document.body.classList.remove("lat-abierta");
  $("#latPin").setAttribute("aria-pressed", fija); $("#latPin").title = fija ? "Ocultar la barra (aparece al pasar el mouse por el borde izquierdo)" : "Dejar la barra fija";
}
const latAbrir = () => { clearTimeout(latT); document.body.classList.add("lat-abierta"); };
const latCerrar = (ms = 350) => { clearTimeout(latT); latT = setTimeout(() => { if(!$("#lateral").querySelector(":focus-visible")) document.body.classList.remove("lat-abierta"); }, ms); };
$("#latPin").onclick = () => { guardar("latFija", !leer("latFija", true)); renderLateral(); toast(leer("latFija", true) ? "📌 Barra fija" : "Barra oculta: pasá el mouse por el borde izquierdo para verla"); };
$("#latBorde").addEventListener("mouseenter", latAbrir);
$("#latBorde").addEventListener("click", () => document.body.classList.contains("lat-abierta") ? latCerrar(0) : latAbrir());   // pantallas táctiles
$("#lateral").addEventListener("mouseenter", () => { if(document.body.classList.contains("lat-auto")) latAbrir(); });
$("#lateral").addEventListener("mouseleave", () => { if(document.body.classList.contains("lat-auto")) latCerrar(); });
document.addEventListener("mousemove", e => { if(document.body.classList.contains("lat-abierta") && e.clientX > 250) latCerrar(); }, {passive:true});   // salió de la barra
$("#lateral").addEventListener("focusin", () => { if(document.body.classList.contains("lat-auto")) latAbrir(); });
$("#lateral").addEventListener("focusout", () => { if(document.body.classList.contains("lat-auto")) latCerrar(); });
$("#lateral").addEventListener("click", e => { if(e.target.closest("nav button[data-tab]") && document.body.classList.contains("lat-auto")) latCerrar(0); });   // elegiste: se esconde
renderLateral();
function renderGrupo(){
  const abierto = leer("herrAbierto", true);
  $("#gHerrItems").hidden = !abierto; $("#gHerr").setAttribute("aria-expanded", abierto); $("#gHerr .fl").textContent = abierto ? "▾" : "▸";
}
$("#gHerr").onclick = () => {
  const abrir = !leer("herrAbierto", true); guardar("herrAbierto", abrir); renderGrupo();
  if(!abrir && ["presu","copias","kiosco","ajustes"].some(x => !$("#tab-"+x).hidden)) showTab("venta");   // v3.85: Etiquetas salió del grupo y entró Ajustes
};
renderGrupo();
function showTab(t){
  if(["presu","copias","kiosco","ajustes"].includes(t) && !leer("herrAbierto", true)){ guardar("herrAbierto", true); renderGrupo(); }   // v3.85: si el grupo está plegado, se abre
  if(t !== "cierre" && cerrandoPend){ cerrandoPend = false; base = null; }
  if(t !== "cierre" && !$("#cResultado").hidden){ $("#cResultado").hidden = true; bloquearConteo(false); }   // al volver hay que comparar de nuevo (los números pueden haber cambiado)
  $("#cPend").hidden = !(t === "cierre" && cerrandoPend);
  if(!$("#nota").hidden && $("#notaPin").getAttribute("aria-pressed") !== "true") $("#nota").hidden = true;
  document.querySelectorAll("nav button[data-tab]").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === t));
  Object.keys(TABS).forEach(x => $("#tab-"+x).hidden = x !== t);
  $("#titulo").innerHTML = `<i class="emo">${TABS[t][0]}</i>${TABS[t][1]}`;
  if(t==="venta"){ focusQ(); setTimeout(altoCarrito, 0); } if(t==="catalogo"){ renderCatalogo(); $("#cq").focus(); } if(t==="copias"){ renderCopias(); $("#cpPag").focus(); } if(t==="kiosco"){ calcKiosco(); $("#kCosto").focus(); } if(t==="ventas") cargarRemotas(); if(t==="ventas") renderVentas(); if(t==="ctacte"){ renderCC(); $("#ccQ").focus(); } if(t==="presu"){ renderPresu(); $("#pq").focus(); }
  renderEtqBar(); if(t==="presu"){ cargarPlantillas(); pedCargar(); }   if(t==="cierre") renderCierre(); if(t==="ajustes") renderAjustes();   // v3.92b: arreglo (el cierre no se actualizaba al entrar)
  $("#bIrCierre").hidden = t !== "venta"; $("#bVolverVenta").hidden = t !== "cierre"; $("#bGasto").hidden = !["venta","cierre"].includes(t);   // el cierre se abre desde Venta y vuelve a Venta
}

