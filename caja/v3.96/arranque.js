/* CAJA · DA BOX · arranque.js (v3.89) · 18 · arranque (va siempre ÚLTIMO)
   Se carga desde caja-rapida.html / caja-beta.html en orden: nucleo → venta → ticket → barra → presupuestos → copias → cierre → conexion → reloj → arranque.
   Todo comparte el mismo ámbito (antes era un solo bloque adentro del HTML). */
"use strict";
/* =====================================================================
   18. ARRANQUE
   ===================================================================== */
indexCatalog(); renderCart(); renderMeta(); renderEspera();
setTimeout(() => { if(/^https?:/.test(q.value)){ q.value = ""; search(); } }, 300);
setTimeout(() => {               // espera la respuesta de otras pestañas antes de escribir nada
  verificando = false;
  if(bloqueada) return;
  podar();
  if(!turnoAbierto()) abrirApertura(); else { focusQ(); cargarNota(); renderFavs(); setTimeout(() => buscarPendiente(false), 3000); }
  renderAvisos(); renderLinks();
  flush(); cargarCatalogo();
  setInterval(() => { flush(); enviarEstado(); renderMeta(); renderAvisos(); renderLinks(); revisarCierreOtraPC(); }, 60000);
  setInterval(cargarCatalogo, 30*60000);
  window.addEventListener("online", flush);
}, 400);
