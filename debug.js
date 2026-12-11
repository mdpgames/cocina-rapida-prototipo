'use strict';
// Modo debug. Se abre con index.html?debug. Panel a la derecha; F2 lo achica o lo agranda.
// Herramienta interna para probar: no es parte del juego ni lo ve el jugador.
(function () {
  const CFG0 = JSON.parse(JSON.stringify(CFG, (k, v) => typeof v === 'function' ? undefined : v));
  const meta0 = CFG.meta;
  const ANCHO = 330;

  const css = document.createElement('style');
  css.textContent = `
  #dbg { position: fixed; top: 0; right: 0; width: ${ANCHO}px; height: 100vh; overflow-y: auto; z-index: 1000; background: #15110e; color: #f3e9dc;
    font: 14px/1.35 "Segoe UI", sans-serif; border-left: 3px solid #ff3b8d; box-sizing: border-box; padding: 0 10px 20px; user-select: none; }
  #dbg.chico { width: 46px; overflow: hidden; padding: 0; }
  #dbg.chico > :not(.cab) { display: none; }
  #dbg .cab { position: sticky; top: 0; background: #ff3b8d; color: #15110e; font-weight: 700; margin: 0 -10px 6px; padding: 8px 10px; cursor: pointer; display: flex; justify-content: space-between; }
  #dbg.chico .cab { margin: 0; writing-mode: vertical-rl; height: 100%; justify-content: flex-start; gap: 10px; }
  #dbg h5 { margin: 12px 0 4px; font-size: 12px; letter-spacing: .08em; text-transform: uppercase; color: #ff9cc4; }
  #dbg .fila { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; margin: 3px 0; }
  #dbg button { background: #3a2d24; color: #f3e9dc; border: 1px solid #6b5546; border-radius: 6px; padding: 5px 8px; font: inherit; cursor: pointer; }
  #dbg button:hover { background: #54412f; }
  #dbg button.on { background: #ff3b8d; color: #15110e; border-color: #ff3b8d; font-weight: 700; }
  #dbg label { display: flex; align-items: center; gap: 6px; cursor: pointer; margin: 2px 0; }
  #dbg input[type=number] { width: 64px; background: #2a211b; color: #f3e9dc; border: 1px solid #6b5546; border-radius: 4px; padding: 3px 4px; font: inherit; }
  #dbg select { background: #2a211b; color: #f3e9dc; border: 1px solid #6b5546; border-radius: 4px; padding: 4px; font: inherit; }
  #dbg .info { font: 12px/1.45 Consolas, monospace; background: #221a15; border-radius: 6px; padding: 6px 8px; white-space: pre; }
  #dbg .cfg { display: grid; grid-template-columns: 1fr auto; gap: 3px 6px; align-items: center; font-size: 13px; }
  #dbg .msg { color: #ffcf33; min-height: 18px; font-size: 13px; }`;
  document.head.appendChild(css);

  const p = document.createElement('div');
  p.id = 'dbg';
  document.body.appendChild(p);
  // El panel no le pasa clics al juego
  ['pointerdown', 'pointerup', 'contextmenu'].forEach(ev => p.addEventListener(ev, e => e.stopPropagation()));

  const recetas = MENU.map(m => `<option value="${m.id}">${m.nombre} (día ${m.desde})</option>`).join('');
  const numerosCfg = [];
  (function listar(o, ruta) { for (const k in o) { const v = o[k]; if (typeof v === 'number') numerosCfg.push(ruta.concat(k)); else if (v && typeof v === 'object') listar(v, ruta.concat(k)); } })(CFG, []);
  const leer = r => r.reduce((o, k) => o[k], CFG);
  const escribir = (r, v) => { r.slice(0, -1).reduce((o, k) => o[k], CFG)[r[r.length - 1]] = v; };

  p.innerHTML = `
  <div class="cab" data-a="achicar"><span>DEBUG</span><span>F2</span></div>
  <div class="info" id="dbg-info"></div>
  <div class="msg" id="dbg-msg"></div>

  <h5>Días y desbloqueos</h5>
  <div class="fila">Ir al día <input type="number" id="dbg-dia" min="1" max="99" value="1"> <button data-a="irDia">Ir</button></div>
  <div class="fila">${MENU.map(m => `<button data-a="irDia" data-v="${m.desde}">${m.nombre}</button>`).join('')}${NOVEDADES.map(n => `<button data-a="irDia" data-v="${n.desde}">${n.titulo.replace('Nuevo: ', '')}</button>`).join('')}</div>
  <div class="fila"><button data-a="todo">Desbloquear todo</button><button data-a="reiniciarDia">Reiniciar día</button></div>

  <h5>Plata</h5>
  <div class="fila">Ahorros: <button data-a="plata" data-v="100">+100</button><button data-a="plata" data-v="1000">+1000</button><button data-a="plata0">En 0</button></div>
  <div class="fila">Del día: <button data-a="ventas" data-v="10">+10</button><button data-a="ventas" data-v="meta">Llegar a la Meta</button></div>
  <div class="fila">Meta fija <input type="number" id="dbg-meta" min="0" placeholder="—"> <button data-a="meta">Usar</button><button data-a="meta0">Normal</button></div>

  <h5>Tiempo</h5>
  <div class="fila" id="dbg-vel">Velocidad: ${[0, 0.5, 1, 2, 4].map(v => `<button data-a="vel" data-v="${v}">${v === 0 ? 'Frenar' : v + '×'}</button>`).join('')}</div>
  <label><input type="checkbox" data-k="reloj" checked> El reloj del día corre</label>
  <div class="fila"><button data-a="faltan">Faltan 10 s</button><button data-a="fin" data-v="1">Cerrar día (con Meta)</button><button data-a="fin" data-v="0">Cerrar día (sin Meta)</button></div>

  <h5>Clientes</h5>
  <label><input type="checkbox" data-k="llegada" checked> Llegan clientes nuevos</label>
  <label><input type="checkbox" data-k="paciencia" checked> La paciencia baja</label>
  <div class="fila"><select id="dbg-tipo"><option value="">Tipo al azar</option><option value="normal">Normal</option><option value="apurado">Apurado</option><option value="importante">Importante</option></select></div>
  <div class="fila"><select id="dbg-receta"><option value="">Pedido al azar</option>${recetas}</select><button data-a="cliente">Traer cliente</button></div>
  <div class="fila">Racha <input type="number" id="dbg-racha" min="0" value="0"> <button data-a="racha">Usar</button></div>
  <div class="fila"><button data-a="servir">Servir al primero</button><button data-a="enojar">Enojar a todos</button><button data-a="vaciar">Sacar a todos</button></div>

  <h5>Cocina</h5>
  <label><input type="checkbox" data-k="quema" checked> La comida se quema</label>
  <div class="fila"><button data-a="cocinar">Cocinar todo ya</button><button data-a="quemar">Quemar todo</button></div>
  <div class="fila"><button data-a="armar">Armar el pedido del primero en un plato</button><button data-a="limpiar">Vaciar platos y estaciones</button></div>

  <h5>Tienda (mejoras y ayudantes)</h5>
  ${TIENDA.map(t => `<label><input type="checkbox" data-m="${t.id}"> ${t.nombre} <span style="opacity:.6">($${t.precio})</span></label>`).join('')}
  <div class="fila"><button data-a="comprarTodo">Todas</button><button data-a="sacarTodo">Ninguna</button><button data-a="tienda">Abrir Tienda</button></div>

  <h5>Tutorial</h5>
  <label><input type="checkbox" data-k="guia" checked> Guía y consejos visibles</label>
  <div class="fila"><select id="dbg-guia">${recetas}</select><button data-a="guia">Repetir guía</button></div>
  <div class="fila"><button data-a="vistos">Volver a mostrar las pistas de error</button></div>

  <h5>Números del juego (CFG)</h5>
  <div class="cfg">${numerosCfg.map(r => `<span>${r.join('.')}</span><input type="number" step="any" data-cfg="${r.join('.')}">`).join('')}</div>
  <div class="fila"><button data-a="cfg0">Volver a los valores del juego</button></div>

  <h5>Partida y herramientas</h5>
  <div class="fila"><button data-a="titulo">Ir al título</button><button data-a="borrar">Borrar partida</button></div>
  <div class="fila"><button data-a="grilla">Cuadrícula</button><button data-a="auditar">Medir UI (consola)</button></div>`;

  const q = s => p.querySelector(s);
  let tMsg = 0;
  const msg = t => { q('#dbg-msg').textContent = t; tMsg = performance.now(); };
  const meta = () => CFG.meta(S.dia);

  // Asegura que haya un día en juego (si estabas en el cartel de inicio, lo arranca)
  const enJuego = () => {
    if (!D || ['titulo', 'tienda', 'resumen'].includes(modo)) { msg('Primero empezá un día.'); return false; }
    if (modo === 'inicioDia') empezarDia();
    return true;
  };
  const irDia = n => { n = Math.max(1, Math.round(n) || 1); S.dia = n; guardar(); Son.iniciar(); prepararDia(); msg(`Día ${n}.`); };
  // Ajusta los lugares de las estaciones a las mejoras sin perder lo que hay arriba
  const lugares = () => {
    if (!D) return;
    const ajustar = (k, n) => { D[k] = D[k].slice(0, n); while (D[k].length < n) D[k].push(null); };
    ajustar('plancha', tiene('plancha3') ? 3 : 2); ajustar('freidora', tiene('freidora2') ? 2 : 1);
    sucio = true;
  };
  const armarItem = tipo => {
    if (tipo === 'hamburguesa') { const ex = ['lechuga', 'tomate', 'queso'].filter(() => Math.random() < 0.5); return { tipo, capas: ['pan', 'carne', ...ex] }; }
    if (tipo === 'pizza') return { tipo, capas: ['masa', 'salsa', 'queso', ...(Math.random() < 0.5 ? ['pepperoni'] : [])] };
    return { tipo };
  };
  const primero = () => {
    for (let ci = 0; ci < D.clientes.length; ci++) {
      const c = D.clientes[ci]; if (!c || c.saliendo) continue;
      const ii = c.pedido.findIndex(x => !x.hecho); if (ii >= 0) return { ci, ii, item: c.pedido[ii] };
    }
    return null;
  };
  const cfgDesdeInputs = () => p.querySelectorAll('[data-cfg]').forEach(i => i.value = leer(i.dataset.cfg.split('.')));

  const acciones = {
    achicar() { p.classList.toggle('chico'); DBG.margen = p.classList.contains('chico') ? 46 : ANCHO; ajustar(); },
    irDia(b) { irDia(b.dataset.v ? +b.dataset.v : +q('#dbg-dia').value); },
    todo() { S.dia = Math.max(S.dia, Math.max(...MENU.map(m => m.desde))); TIENDA.forEach(t => S.mejoras[t.id] = true); guardar(); prepararDia(); msg('Todas las recetas, mejoras y ayudantes.'); },
    reiniciarDia() { if (!D) return msg('No hay día en juego.'); prepararDia(); msg('Día reiniciado.'); },
    plata(b) { S.plata += +b.dataset.v; guardar(); if (modo === 'tienda') pantallaTienda(); msg(`Ahorros: $${S.plata}.`); },
    plata0() { S.plata = 0; guardar(); if (modo === 'tienda') pantallaTienda(); msg('Ahorros en $0.'); },
    ventas(b) { if (!enJuego()) return; D.ventas += b.dataset.v === 'meta' ? Math.max(0, meta() - D.ventas - D.propinas) : +b.dataset.v; msg(`Plata del día: $${D.ventas + D.propinas}.`); },
    meta() { const v = q('#dbg-meta').value; if (v === '') return msg('Escribí un número.'); CFG.meta = () => +v; msg(`Meta fija en $${v}.`); },
    meta0() { CFG.meta = meta0; q('#dbg-meta').value = ''; msg('Meta normal.'); },
    vel(b) { DBG.velocidad = +b.dataset.v; msg(DBG.velocidad ? `Velocidad ${DBG.velocidad}×.` : 'Juego frenado. Podés agarrar y soltar igual.'); },
    faltan() { if (!enJuego()) return; D.t = Math.max(D.t, CFG.duracionDia - 10); msg('Faltan 10 segundos.'); },
    fin(b) {
      if (!enJuego()) return;
      if (+b.dataset.v) D.ventas = Math.max(D.ventas, meta() - D.propinas); else { D.ventas = 0; D.propinas = 0; }
      cancelar(); D.clientes = D.clientes.map(() => null); D.t = CFG.duracionDia; D.fin = true; terminarDia();
    },
    cliente() {
      if (!enJuego()) return;
      const libre = D.clientes.findIndex(c => !c); if (libre < 0) return msg('No hay lugar: los 4 están ocupados.');
      const tipo = q('#dbg-receta').value;
      if (tipo && !recetaActiva(tipo)) return msg(`Esa receta empieza el día ${MENU.find(m => m.id === tipo).desde}.`);
      const pedido = [tipo ? armarItem(tipo) : generarItem()];
      const clase = q('#dbg-tipo').value || elegir(['normal', 'normal', 'apurado', 'importante']);
      const total = CFG.paciencia * (tiene('sillas') ? 1.25 : 1) * (clase === 'apurado' ? CFG.apurado.paciencia : 1);
      D.clientes[libre] = { id: ++idCliente, cara: elegir(PERSONAS), tipo: clase, pedido, pac: 1, total, saliendo: null, nuevo: true, tomo: false };
      Son.llega(); sucio = true; msg('Llegó un cliente.');
    },
    racha() { if (!enJuego()) return; D.racha = Math.max(0, +q('#dbg-racha').value || 0); msg(`Racha ${D.racha}.`); },
    servir() { if (!enJuego()) return; const f = primero(); if (!f) return msg('No hay pedidos.'); entregar(f.ci, f.ii); msg('Servido.'); },
    enojar() { if (!enJuego()) return; D.clientes.forEach(c => c && !c.saliendo && (c.pac = 0.0001)); msg('Se van enojados.'); },
    vaciar() { if (!enJuego()) return; D.clientes = D.clientes.map(() => null); sucio = true; msg('Mostrador vacío.'); },
    cocinar() {
      if (!enJuego()) return;
      D.plancha.forEach(s => s && (s.t = Math.max(s.t, CFG.plancha.coccion)));
      D.freidora.forEach(s => s && (s.t = Math.max(s.t, CFG.freidora.coccion)));
      D.horno.forEach(s => s && (s.t = Math.max(s.t, CFG.horno.coccion)));
      D.gaseosa.forEach(s => s && (s.t = Math.max(s.t, tiene('canilla') ? 2 : CFG.gaseosa.coccion)));
      D.tabla.forEach(s => s && (s.cortes = cortesTabla()));
      sucio = true; msg('Todo listo.');
    },
    quemar() {
      if (!enJuego()) return;
      if (!DBG.quema) { DBG.quema = true; q('[data-k=quema]').checked = true; }
      D.plancha.forEach(s => s && (s.t = CFG.plancha.quema + 0.1));
      D.freidora.forEach(s => s && (s.t = CFG.freidora.quema + 0.1));
      D.horno.forEach(s => s && (s.t = CFG.horno.quema + 0.1));
      D.gaseosa.forEach(s => s && (s.t = CFG.gaseosa.quema + 0.1));
      sucio = true; msg('Todo quemado (el Parrillero evita que se queme la carne).');
    },
    armar() {
      if (!enJuego()) return;
      const f = primero(); if (!f) return msg('No hay pedidos.');
      const it = f.item;
      if (it.tipo === 'hamburguesa' || it.tipo === 'pizza') {
        const n = D.platos.findIndex(x => !x); if (n < 0) return msg('No hay plato libre.');
        D.platos[n] = it.tipo === 'pizza' ? { tipo: 'pizza', capas: [...it.capas], t: CFG.horno.coccion } : { tipo: 'hamburguesa', capas: [...it.capas] };
        sucio = true; msg('Listo en el plato.');
      } else msg(`${it.tipo === 'helado' ? 'El helado' : 'Las papas'} no van en plato. Usá "Servir al primero".`);
    },
    limpiar() { if (!enJuego()) return; cancelar(); D.platos = D.platos.map(() => null); ['plancha', 'horno', 'freidora', 'gaseosa', 'tabla', 'calentador'].forEach(k => D[k] = D[k].map(() => null)); sucio = true; msg('Todo vacío.'); },
    comprarTodo() { TIENDA.forEach(t => S.mejoras[t.id] = true); guardar(); lugares(); if (modo === 'tienda') pantallaTienda(); msg('Todas las mejoras.'); },
    sacarTodo() { S.mejoras = {}; guardar(); lugares(); if (modo === 'tienda') pantallaTienda(); msg('Sin mejoras.'); },
    tienda() { cancelar(); pantallaTienda(); },
    guia() {
      if (!enJuego()) return;
      const id = q('#dbg-guia').value;
      if (!recetaActiva(id)) return msg(`Esa receta empieza el día ${MENU.find(m => m.id === id).desde}.`);
      D.nueva = id; D.guiaHecha = false; DBG.guia = true; q('[data-k=guia]').checked = true; msg('Guía activa. Traé un cliente con esa receta.');
    },
    vistos() { S.vistos = {}; guardar(); msg('Las pistas de error vuelven a salir.'); },
    cfg0() { numerosCfg.forEach(r => escribir(r, r.reduce((o, k) => o[k], CFG0))); CFG.meta = meta0; q('#dbg-meta').value = ''; cfgDesdeInputs(); msg('Valores del juego.'); },
    titulo() { cancelar(); D = null; pantallaTitulo(); },
    borrar() { if (!confirm('¿Borrar la partida guardada? Se pierde el día, la plata y las mejoras.')) return; localStorage.removeItem(CLAVE); S = nuevaPartida(); guardar(); D = null; pantallaTitulo(); msg('Partida borrada.'); },
    grilla() {
      if (window.grilla) { const g = document.getElementById('grilla-auditoria'); window.grilla(g.style.display === 'none'); return; }
      const s = document.createElement('script'); s.src = 'auditoria.js'; s.onload = () => window.grilla(true); document.body.appendChild(s);
    },
    auditar() {
      const correr = () => { const r = window.auditar(); console.log('auditar()', r); msg(`Chicos: ${r.objetivos.filter(o => o.chico).length} · Pisados: ${r.superposiciones.length} · Textos mal: ${r.textos.filter(t => t.falla || t.chico).length}`); };
      if (window.auditar) return correr();
      const s = document.createElement('script'); s.src = 'auditoria.js'; s.onload = () => { window.grilla(false); correr(); }; document.body.appendChild(s);
    },
  };

  p.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    acciones[b.dataset.a](b);
    marcar();
  });
  p.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.k) DBG[el.dataset.k] = el.checked;
    if (el.dataset.m) { if (el.checked) S.mejoras[el.dataset.m] = true; else delete S.mejoras[el.dataset.m]; guardar(); lugares(); if (modo === 'tienda') pantallaTienda(); }
    if (el.dataset.cfg && el.value !== '') { escribir(el.dataset.cfg.split('.'), +el.value); msg(`${el.dataset.cfg} = ${el.value} (hasta recargar).`); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'F2') { e.preventDefault(); acciones.achicar(); } });

  // Refleja el estado actual en los botones y casillas
  function marcar() {
    p.querySelectorAll('#dbg-vel button').forEach(b => b.classList.toggle('on', +b.dataset.v === DBG.velocidad));
    p.querySelectorAll('[data-m]').forEach(i => i.checked = tiene(i.dataset.m));
    p.querySelectorAll('[data-k]').forEach(i => i.checked = DBG[i.dataset.k]);
    if (document.activeElement !== q('#dbg-dia')) q('#dbg-dia').value = S.dia;
  }
  let fps = 0, cuadros = 0, t0 = performance.now();
  (function contar(ahora) { cuadros++; if (ahora - t0 >= 1000) { fps = cuadros; cuadros = 0; t0 = ahora; } requestAnimationFrame(contar); })(t0);
  setInterval(() => {
    const d = D ? `reloj   ${Math.max(0, CFG.duracionDia - D.t).toFixed(1)} s de ${CFG.duracionDia}\ndía     $${D.ventas + D.propinas} / Meta $${meta()}\nclientes ${D.clientes.filter(Boolean).length} / ${CFG.maxClientes(S.dia)}  racha ${D.racha}  ★${estrellasDe(D.ventas + D.propinas)}  guía ${D.nueva && !D.guiaHecha ? D.nueva : '—'}` : 'sin día en juego';
    q('#dbg-info').textContent = `pantalla ${modo}   ${fps} fps\nDía ${S.dia}   ahorros $${S.plata}\n${d}`;
    if (tMsg && performance.now() - tMsg > 4000) { q('#dbg-msg').textContent = ''; tMsg = 0; }
    marcar();
  }, 250);

  cfgDesdeInputs();
  DBG.margen = ANCHO; ajustar();
  marcar();
})();
