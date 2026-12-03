/* =====================================================================
   COMÚN · ETIQUETAS DE PRECIO · DA BOX                              v1.1
   Fondo amarillo, precio grande en Montserrat Black. Se dibujan a 300 DPI y salen a tamaño real en una hoja A4.
   v1.1 (03/12/2026): DOS IDENTIDADES (Roman, crítica de diseño):
         · UNIDAD: amarilla y tranquila. Zonas fijas (el nombre arriba, hasta 2 renglones; el precio abajo, con aire y sin moverse
           aunque el nombre sea largo) · "c/u" chico AL LADO del precio (un renglón menos: el precio crece).
         · PROMO (combo): borde en ZIGZAG tipo estallido, adentro blanco · precio grande "3 x $1.200" (la cantidad no se puede
           leer separada del precio) con contorno amarillo · franja negra abajo "$400 c/u · Suelta $500".
         · Si el combo no da justo por unidad (3 x $1.000) muestra centavos ("$333,33 c/u") y ETQ.noRedondo / ETQ.sugerir
           le sirven al panel para avisar y sugerir un precio que dé justo.
         · Si no cargó Montserrat (sin internet) avisa al imprimir: sale en Arial y cambian las proporciones.
   v1.0 (01/12/2026): lo usa el panel (🏷️ Precios, v2.19). La caja todavía tiene su copia (caja-rapida.html, 12b, diseño viejo):
         cuando se divida la caja (claude/arquitectura-caja.md) pasa a usar este archivo y su copia se borra.
   Uso:  ETQ.TAMANOS                         → [["5x3","5 × 3 cm"], …]
         ETQ.combos("3x2500/10x7000")        → [{q:3, p:2500}, {q:10, p:7000}]
         await ETQ.html(lista, "7x4")        → <img> de cada etiqueta (lista: [{tipo:"precio"|"combo", nombre, precio, cod, promoQty, promoPrecio, cant}])
         await ETQ.imprimir(lista, "7x4")    → abre la impresión (hoja A4, se cortan por la línea punteada)
         ETQ.noRedondo(d) · ETQ.sugerir(q, p) · ETQ.pesosU(n)   (v1.1: combos que no dan justo por unidad)
   🔒 Solo nombre y precio de venta (lo que ya está en la góndola): nunca costos.
   ===================================================================== */
window.ETQ = (() => {
  "use strict";
  const BG = "#FDD835", TX = "#000000", OUT = "#FFFFFF", PAPEL = "#FFFFFF", DPI = 300, FAM = "Montserrat, Arial, sans-serif";
  const CON_BARRAS = false;               // igual que la caja: por ahora sin código de barras (true para volver a usarlo)
  const TAMANOS = [["5x3", "5 × 3 cm"], ["7x4", "7 × 4 cm"], ["10x6", "10 × 6 cm"]];
  const cmPx = cm => Math.round(cm * DPI / 2.54);

  /* Montserrat (600 y 900): la caja la trae en su <head>; acá se agrega sola la primera vez */
  async function fuentes(){
    if(!document.querySelector('link[href*="family=Montserrat"]')){
      const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Montserrat:wght@600;900&display=swap";
      document.head.appendChild(l); await new Promise(r => { l.onload = l.onerror = r; setTimeout(r, 3000); });
    }
    try{ await Promise.all(["900 60px Montserrat", "600 40px Montserrat"].map(s => document.fonts.load(s))); }catch(e){}
    try{   // v1.1: si Montserrat no está, "Montserrat, monospace" mide igual que "monospace"
      const c = document.createElement("canvas").getContext("2d"), t = "$ 1.234 c/u";
      c.font = "900 50px Montserrat, monospace"; const a = c.measureText(t).width; c.font = "900 50px monospace";
      fuenteOk = Math.abs(a - c.measureText(t).width) > 0.5;
    }catch(e){ fuenteOk = true; }
  }
  let fuenteOk = true;
  function fitFont(ctx, text, maxW, weight, start, min){
    let s = start; while(s > min){ ctx.font = `${weight} ${s}px ${FAM}`; if(ctx.measureText(text).width <= maxW) break; s -= 2; }
    ctx.font = `${weight} ${s}px ${FAM}`; return s;
  }
  function fitOutlined(ctx, text, maxW, maxH, start, min, ratio){
    let s = start; while(s > min){ ctx.font = `900 ${s}px ${FAM}`; const w = ctx.measureText(text).width + s*ratio*2; if(w <= maxW && s*0.8 <= maxH) break; s -= 4; }
    ctx.font = `900 ${s}px ${FAM}`; return s;
  }
  function conContorno(ctx, text, cx, cy, size, ratio){
    ctx.lineJoin = "round"; ctx.miterLimit = 2; ctx.lineWidth = size*ratio; ctx.strokeStyle = OUT; ctx.strokeText(text, cx, cy);
    ctx.fillStyle = TX; ctx.fillText(text, cx, cy);
  }
  /* código de barras: EAN-13 si el código es válido, si no Code 128 (B, o C si son dígitos pares). "1010…" (1 = barra) */
  const C128 = "212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112".split(" ");
  const anchos = w => [...w].map((n,i) => (i%2 ? "0" : "1").repeat(+n)).join("");
  function code128(txt){
    const C = /^\d{2,}$/.test(txt), vals = [C ? 105 : 104];
    const par = C ? txt.length - txt.length % 2 : 0;
    for(let i=0;i<par;i+=2) vals.push(+txt.slice(i,i+2));
    const resto = txt.slice(par);
    if(resto && C) vals.push(100);
    for(const ch of resto){ const c = ch.charCodeAt(0); if(c < 32 || c > 126) return null; vals.push(c - 32); }
    vals.push(vals.reduce((a,v,i) => a + v*(i||1), 0) % 103, 106);
    return vals.map(v => anchos(C128[v])).join("");
  }
  const EAN_L = ["0001101","0011001","0010011","0111101","0100011","0110001","0101111","0111011","0110111","0001011"];
  const EAN_G = EAN_L.map(p => [...p].map(b => b==="1"?"0":"1").reverse().join(""));
  const EAN_R = EAN_L.map(p => [...p].map(b => b==="1"?"0":"1").join(""));
  const EAN_PAR = ["LLLLLL","LLGLGG","LLGGLG","LLGGGL","LGLLGG","LGGLLG","LGGGLL","LGLGLG","LGLGGL","LGGLGL"];
  function ean13(c){
    if(!/^\d{13}$/.test(c)) return null;
    const d = [...c].map(Number), chk = (10 - d.slice(0,12).reduce((a,x,i) => a + x*(i%2?3:1), 0) % 10) % 10;
    if(chk !== d[12]) return null;
    let s = "101";
    for(let i=1;i<7;i++) s += (EAN_PAR[d[0]][i-1]==="L" ? EAN_L : EAN_G)[d[i]];
    s += "01010";
    for(let i=7;i<13;i++) s += EAN_R[d[i]];
    return s + "101";
  }
  const barras = c => ean13(c) || code128(c);
  function dibujarBarras(ctx, cod, W, H){
    const bits = barras(String(cod).trim()); if(!bits) return false;
    const mod = Math.max(1, Math.floor(W*0.72 / (bits.length + 20))), bw = bits.length*mod, x0 = Math.round((W - bw)/2);
    const top = H*0.70, alto = H*0.17;
    ctx.fillStyle = "#000000";
    for(let i=0;i<bits.length;i++) if(bits[i]==="1") ctx.fillRect(x0 + i*mod, top + H*0.02, mod, alto);
    ctx.font = `600 ${Math.round(H*0.06)}px ${FAM}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(String(cod).trim(), W/2, top + H*0.235);
    return true;
  }
  const pesos = n => "$" + Math.round(n).toLocaleString("es-AR");
  /* v1.1 · precio por unidad del combo: con centavos si no da justo (3 x $1.000 → $333,33) */
  const pesosU = n => { const r = Math.round(n * 100) / 100;
    return Number.isInteger(r) ? pesos(r) : "$" + r.toLocaleString("es-AR", {minimumFractionDigits: 2, maximumFractionDigits: 2}); };
  const noRedondo = d => !!d && d.tipo === "combo" && d.promoQty > 0 && d.promoPrecio % d.promoQty !== 0;
  /* precios del combo que dan justo por unidad (múltiplo de $10 c/u), el de abajo y el de arriba */
  const sugerir = (q, p) => { const u = q * 10; return [...new Set([Math.floor(p / u) * u, Math.ceil(p / u) * u])].filter(x => x > 0 && x !== p); };

  /* v1.1 · nombre en 1 o 2 renglones dentro de su zona (antes se achicaba hasta no leerse) */
  function recortar(ctx, l, maxW){ if(ctx.measureText(l).width <= maxW) return l;
    while(l.length > 1 && ctx.measureText(l + "…").width > maxW) l = l.slice(0, -1); return l.trimEnd() + "…"; }
  function nombre(ctx, txt, cx, top, alto, maxW, start, min){
    const entra = (s, ls) => { ctx.font = `600 ${s}px ${FAM}`; return ls.every(l => ctx.measureText(l).width <= maxW); };
    const tope1 = Math.min(start, alto * 0.72), tope2 = Math.min(start, alto / 2.2);
    let s1 = tope1; while(s1 > min && !entra(s1, [txt])) s1 -= 1;
    let r = {s: s1, ls: [txt]};
    const pal = txt.split(/\s+/);
    if(pal.length > 1 && s1 < tope1 * 0.85){            // no entra cómodo en uno → probar 2 renglones (el corte más parejo)
      for(let i = 1; i < pal.length; i++){ const ls = [pal.slice(0, i).join(" "), pal.slice(i).join(" ")];
        let s = tope2; while(s > min && !entra(s, ls)) s -= 1; if(s > r.s) r = {s, ls}; }
    }
    ctx.font = `600 ${r.s}px ${FAM}`; ctx.fillStyle = TX; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const lh = r.s * 1.1, y0 = top + (alto - lh * r.ls.length) / 2 + lh / 2;
    r.ls.forEach((l, i) => ctx.fillText(recortar(ctx, l, maxW), cx, y0 + i * lh));
  }
  /* v1.1 · precio grande (con "c/u" chico al lado si va) centrado en su zona; contorno del color del fondo */
  function precio(ctx, num, suf, cx, top, bottom, maxW, out){
    const zH = bottom - top, R = 0.14, K = 0.34; let s = zH * 1.4, w = 0, ws = 0, gap = 0;
    for(; s > 8; s -= 2){
      ctx.font = `900 ${s}px ${FAM}`; w = ctx.measureText(num).width;
      if(suf){ ctx.font = `900 ${s * K}px ${FAM}`; ws = ctx.measureText(suf).width; gap = s * 0.06; }
      if(w + gap + ws + s * R <= maxW && s * (0.72 + R) <= zH) break;
    }
    const base = top + (zH + s * 0.72) / 2, x0 = cx - (w + gap + ws) / 2;   // dígitos ≈ 0,72 del tamaño
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.lineJoin = "round"; ctx.miterLimit = 2; ctx.strokeStyle = out; ctx.fillStyle = TX;
    ctx.font = `900 ${s}px ${FAM}`; ctx.lineWidth = s * R; ctx.strokeText(num, x0, base); ctx.fillText(num, x0, base);
    if(suf){ ctx.font = `900 ${s * K}px ${FAM}`; ctx.lineWidth = s * K * R * 1.3; ctx.strokeText(suf, x0 + w + gap, base); ctx.fillText(suf, x0 + w + gap, base); }
  }
  /* v1.1 · borde en zigzag (estallido) de las promos: blanco adentro, línea negra. Devuelve el rectángulo de adentro */
  function estallido(ctx, W, H){
    const m = Math.round(H * 0.025), a = H * 0.05, t = a * 1.3, lw = Math.max(2, H * 0.012);
    const x1 = m + a, y1 = m + a, x2 = W - m - a, y2 = H - m - a, p = []; let i = 0;
    const lado = (xa, ya, xb, yb, ox, oy) => { const k = Math.max(2, Math.round(Math.hypot(xb - xa, yb - ya) / t));
      for(let j = 0; j < k; j++, i++){ const f = j / k; p.push([xa + (xb - xa) * f + (i % 2 ? ox : 0), ya + (yb - ya) * f + (i % 2 ? oy : 0)]); } };
    lado(x1, y1, x2, y1, 0, -a); lado(x2, y1, x2, y2, a, 0); lado(x2, y2, x1, y2, 0, a); lado(x1, y2, x1, y1, -a, 0);
    ctx.beginPath(); p.forEach(([x, y], j) => j ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath();
    ctx.fillStyle = PAPEL; ctx.fill(); ctx.lineJoin = "round"; ctx.lineWidth = lw; ctx.strokeStyle = TX; ctx.stroke();
    return {x1, y1, x2, y2, lw};
  }
  function dibujar(d, cmW, cmH){
    const c = document.createElement("canvas"), W = cmPx(cmW), H = cmPx(cmH); c.width = W; c.height = H;
    const ctx = c.getContext("2d"); ctx.fillStyle = BG; ctx.fillRect(0,0,W,H); ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const padX = W*0.06, prod = (d.nombre || "PRODUCTO").toUpperCase();
    if(CON_BARRAS && d.tipo !== "combo" && d.cod && barras(String(d.cod).trim())){   // descripción + precio + código de barras (apagado)
      fitFont(ctx, prod, W - padX*2, 600, H*0.12, H*0.045); ctx.fillStyle = TX; ctx.fillText(prod, W/2, H*0.11);
      const t = pesos(d.precio);
      conContorno(ctx, t, W/2, H*0.42, fitOutlined(ctx, t, W - padX*1.2, H*0.40, H*0.62, H*0.15, 0.15), 0.15);
      dibujarBarras(ctx, d.cod, W, H);
    } else if(d.tipo !== "combo"){        // v1.1 · UNIDAD: zona del nombre arriba + zona del precio abajo ("$500 c/u")
      const pad = cmPx(0.2), zN = H * 0.24;
      nombre(ctx, prod, W/2, pad, zN, W - pad*2.5, H*0.14, H*0.055);
      precio(ctx, pesos(d.precio), "c/u", W/2, pad + zN + H*0.03, H - pad, W - pad*2, OUT);
    } else {                              // v1.1 · PROMO: estallido + "3 x $1.200" + franja "$400 c/u · Suelta $500"
      const r = estallido(ctx, W, H), ih = r.y2 - r.y1, iw = r.x2 - r.x1;
      const zN = ih * 0.2, fh = ih * 0.21, nTop = r.y1 + ih * 0.02;
      nombre(ctx, prod, W/2, nTop, zN, iw * 0.94, ih * 0.15, ih * 0.06);
      precio(ctx, `${d.promoQty} x ${pesos(d.promoPrecio)}`, "", W/2, nTop + zN + ih * 0.02, r.y2 - fh - ih * 0.03, iw * 0.97, BG);
      const fy = r.y2 - fh, fi = r.lw * 1.5;                  // la franja no pisa la línea del zigzag
      ctx.fillStyle = TX; ctx.fillRect(r.x1 + fi, fy, iw - fi * 2, fh - fi);
      const ley = `${pesosU(d.promoPrecio / d.promoQty)} c/u` + (d.precio > 0 ? ` · Suelta ${pesos(d.precio)}` : "");
      fitFont(ctx, ley, iw * 0.9, 900, fh * 0.6, fh * 0.3); ctx.fillStyle = BG; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(ley, W/2, fy + (fh - fi) * 0.52);
    }
    return c.toDataURL("image/jpeg", 0.92);
  }
  /* combo del Catálogo ("3x2500" o varios: "3x20000/10x63000") → escalones; lo que no se entiende se saltea */
  const combos = t => String(t || "").split(/[\/;|,]+/).map(x => x.trim().match(/^(\d+)\s*[xX×]\s*\$?\s*([\d.]+)$/))
    .filter(Boolean).map(m => ({q: +m[1], p: Number(m[2].replace(/\./g, ""))})).filter(x => x.q >= 2 && x.p > 0);
  const tam = t => { const v = String(t || "7x4").split("x").map(Number); return v[0] > 0 && v[1] > 0 ? v : [7, 4]; };
  async function html(lista, t){
    await fuentes(); const [w, h] = tam(t);
    return lista.flatMap(x => { const img = dibujar(x, w, h); return Array(Math.max(1, x.cant || 1)).fill(`<img src="${img}" style="width:${w}cm;height:${h}cm" alt="">`); }).join("");
  }
  async function imprimir(lista, t){
    const cuerpo = await html(lista, t), f = document.createElement("iframe");
    if(!fuenteOk && window.LA && LA.toast) LA.toast("⚠️ No cargó la letra de las etiquetas (¿sin internet?): salen en Arial y cambian las proporciones. Probá de nuevo con internet", 7000);   // v1.1
    f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    f.srcdoc = `<!doctype html><html lang="es-AR"><head><meta charset="utf-8"><title>Etiquetas</title><style>@page{size:A4;margin:8mm}body{margin:0;display:flex;flex-wrap:wrap;gap:2mm;align-content:flex-start}img{display:block;outline:1px dashed #999}</style></head><body>${cuerpo}</body></html>`;
    f.onload = () => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 1000); };
    document.body.appendChild(f);
  }
  return {TAMANOS, combos, dibujar, html, imprimir, pesos, pesosU, noRedondo, sugerir, fuenteOk: () => fuenteOk};   // v1.1: + avisos de combo y fuente
})();
