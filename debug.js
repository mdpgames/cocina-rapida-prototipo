'use strict';
// Modo debug, siempre a mano: pestaña DEBUG en el borde derecho (o F2). Con index.html?debug se abre al arrancar. Armado como el Debug de Desvíos (11/12/2026):
// la pestaña abre la hoja "Debug · pruebas" con 5 pestañas, el interruptor Modo prueba y el estado en vivo abajo.
// En pantallas anchas la hoja va a la derecha y el juego se corre para dejarle lugar: se puede jugar con el Debug abierto.
// Herramienta interna para probar: no es parte del juego ni lo ve el jugador.
(function () {
  const CFG0 = JSON.parse(JSON.stringify(CFG, (k, v) => typeof v === 'function' ? undefined : v));
  const meta0 = CFG.meta;
  const ANCHO = 460;          // ancho de la hoja en pantallas anchas
  const ANCHA = 900;          // desde este ancho la hoja va al costado; más angosto, tapa el juego
  const sesion = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } };

  // Modo prueba: no se guarda nada (como el de Desvíos)
  DBG.prueba = sesion('cocina-dbg-prueba') === '1';
  const guardarReal = guardar;
  guardar = function () { if (!DBG.prueba) guardarReal(); };

  const css = document.createElement('style');
  css.textContent = `
  #dbg-tab { position: fixed; right: 0; top: 50%; transform: translateY(-50%); z-index: 1000; writing-mode: vertical-rl; padding: 14px 7px;
    font: 700 16px/1 "Fredoka", "Trebuchet MS", sans-serif; letter-spacing: 2px; color: #fff; background: #5d3a22; border: 0; border-radius: 12px 0 0 12px;
    box-shadow: -3px 0 0 #3b2414; cursor: pointer; }
  #dbg-tab[hidden], #dbg-capa[hidden], #dbg .pag[hidden] { display: none; }
  #dbg-capa { position: fixed; inset: 0; z-index: 1001; display: flex; justify-content: center; align-items: stretch; padding: 10px;
    background: rgba(43,29,20,.6); font: 600 16px/1.3 "Fredoka", "Trebuchet MS", "Segoe UI", sans-serif; color: #4a2e1a; user-select: none; }
  #dbg-capa * { box-sizing: border-box; }
  #dbg { display: flex; flex-direction: column; width: 100%; max-height: 100%; overflow: hidden; background: #fff7ea; border-radius: 22px;
    box-shadow: 0 10px 0 rgba(0,0,0,.2); }
  #dbg button { font: inherit; font-weight: 700; cursor: pointer; }
  #dbg .cab { position: relative; flex: none; display: flex; align-items: center; justify-content: center; min-height: 62px; padding: 4px 60px;
    background: #e8913a; box-shadow: inset 0 -6px 0 #b8682a; }
  #dbg .cab h2 { margin: 0; font-size: 26px; color: #fff; white-space: nowrap; text-shadow: 0 2px 0 #b8682a; }
  #dbg .cerrar { position: absolute; right: 9px; top: 8px; width: 44px; height: 44px; border: 0; border-radius: 14px; background: #5d3a22; color: #fff;
    font-size: 24px; line-height: 1; box-shadow: 0 4px 0 #3b2414; }
  #dbg .pestanas { flex: none; display: grid; grid-template-columns: repeat(5, 1fr); background: #e0cba9; }
  #dbg .pestana { min-height: 50px; padding: 0 2px; border: 0; border-right: 2px solid #f4e6cf; background: transparent; color: #5d3a22; font-size: 17px; white-space: nowrap; }
  #dbg .pestana:last-child { border-right: 0; }
  #dbg .pestana.on { background: #5d3a22; color: #fff; }
  #dbg .modo { flex: none; padding: 10px 14px; background: #f4e6cf; }
  #dbg .modo-fila { position: relative; display: flex; justify-content: center; align-items: center; gap: 8px; }
  #dbg .interruptor { flex: 0 1 300px; min-height: 48px; display: flex; align-items: center; justify-content: center; gap: 10px; padding: 0 12px;
    background: #fff; color: #5d3a22; border: 2px solid #5d3a22; border-radius: 14px; font-size: 18px; white-space: nowrap; }
  #dbg .perilla { position: relative; flex: none; width: 44px; height: 26px; border-radius: 13px; background: #e0cba9; border: 2px solid #5d3a22; }
  #dbg .perilla::before { content: ""; position: absolute; left: 2px; top: 2px; width: 18px; height: 18px; border-radius: 50%; background: #5d3a22; transition: left .15s; }
  #dbg .interruptor.on { background: #5d3a22; color: #fff; }
  #dbg .interruptor.on .perilla { background: #e8913a; border-color: #e8913a; }
  #dbg .interruptor.on .perilla::before { left: 20px; background: #fff; }
  #dbg .ayuda { flex: none; width: 48px; height: 48px; border-radius: 50%; border: 2px solid #5d3a22; background: #e8913a; color: #fff; font-size: 24px; line-height: 1; }
  #dbg .burbuja { display: none; position: absolute; z-index: 2; top: calc(100% + 8px); left: 50%; transform: translateX(-50%); width: min(100%, 420px);
    padding: 10px 12px; border-radius: 14px; background: #5d3a22; color: #fff7ea; font-size: 16px; line-height: 1.35; text-align: center; }
  #dbg .burbuja::before { content: ""; position: absolute; top: -7px; left: 50%; margin-left: -7px; border: 7px solid transparent; border-top: 0; border-bottom-color: #5d3a22; }
  #dbg .burbuja.visible { display: block; }
  @media (hover: hover) { #dbg .interruptor:hover ~ .burbuja, #dbg .ayuda:hover ~ .burbuja { display: block; } }
  #dbg .cuerpo { flex: 1; min-height: 0; overflow-y: auto; padding: 14px; }
  #dbg .pag { display: flex; flex-direction: column; gap: 12px; }
  #dbg .sub { margin: 4px 0 -2px; font-size: 21px; font-weight: 700; text-align: center; color: #5d3a22; }
  #dbg .nota { margin: 0; text-align: center; font-size: 15px; color: #8a6a50; }
  #dbg .fila { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; }
  #dbg .fila > * { flex: 1 1 0; }
  #dbg .grilla { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
  #dbg .b { min-height: 48px; padding: 0 12px; border: 0; border-radius: 14px; background: #f4e6cf; color: #5d3a22; font-size: 17px;
    box-shadow: 0 4px 0 #d9c3a0; white-space: nowrap; text-align: center; margin-bottom: 4px; }
  #dbg .b:active:not(:disabled) { transform: translateY(3px); box-shadow: 0 1px 0 #d9c3a0; }
  #dbg .b.pri { background: #e8913a; color: #fff; box-shadow: 0 4px 0 #b8682a; }
  #dbg .b.on { background: #5d3a22; color: #fff; box-shadow: 0 4px 0 #3b2414; }
  #dbg .b:disabled { opacity: .45; cursor: default; }
  #dbg .vel { display: grid; grid-template-columns: 1fr 48px 78px 48px; gap: 6px; align-items: center; }
  #dbg .vel span { font-size: 15px; overflow-wrap: anywhere; }
  #dbg .vel i { font-style: normal; font-size: 18px; font-weight: 700; text-align: center; white-space: nowrap; }
  #dbg .vel .b { padding: 0; font-size: 24px; }
  #dbg .pie { flex: none; padding: 8px 14px 10px; background: #f4e6cf; box-shadow: 0 -6px 12px rgba(93,58,34,.12); }
  #dbg .pie pre { margin: 0; white-space: pre-wrap; font: 600 14px/1.35 "Fredoka", "Trebuchet MS", sans-serif; color: #4a2e1a; }
  #dbg .pie .msg { margin: 4px 0 0; min-height: 19px; font-size: 15px; font-weight: 700; color: #b8402a; }
  @media (min-width: ${ANCHA}px) {
    #dbg-capa { left: auto; width: ${ANCHO}px; background: none; padding: 10px 10px 10px 0; }
  }
  @media (max-width: 420px) { #dbg .pestana { font-size: 14px; } }
  @media (max-height: 480px) {
    #dbg-capa { padding: 6px; }
    #dbg .cab { min-height: 46px; }
    #dbg .cerrar { top: 1px; }
    #dbg .pestana { min-height: 44px; }
    #dbg .modo { padding: 6px 14px; }
  }`;
  document.head.appendChild(css);

  // ---- Armado
  const el = (tag, clase, texto, padre) => {
    const e = document.createElement(tag);
    if (clase) e.className = clase;
    if (texto != null) e.textContent = texto;
    if (padre) padre.appendChild(e);
    return e;
  };
  const SN = v => v ? 'sí' : 'no';
  const vivos = []; // se refrescan solos: on, texto, deshabilitado
  const refrescar = () => vivos.forEach(b => {
    if (b._on) b.classList.toggle('on', !!b._on());
    if (b._txt) b.textContent = b._txt();
    if (b._off) b.disabled = !!b._off();
  });

  const tab = el('button', null, 'DEBUG', document.body); tab.id = 'dbg-tab'; tab.setAttribute('aria-label', 'Abrir el Debug');
  const capa = el('div', null, null, document.body); capa.id = 'dbg-capa'; capa.hidden = true;
  const p = el('section', null, null, capa); p.id = 'dbg'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-labelledby', 'dbg-titulo');
  // El Debug no le pasa clics al juego
  [tab, capa].forEach(x => ['pointerdown', 'pointerup', 'contextmenu'].forEach(ev => x.addEventListener(ev, e => e.stopPropagation())));

  const cab = el('div', 'cab', null, p);
  el('h2', null, 'Debug · pruebas', cab).id = 'dbg-titulo';
  const cerrar = el('button', 'cerrar', '✕', cab); cerrar.setAttribute('aria-label', 'Cerrar el Debug');

  const PEST = [['dia', 'Día'], ['clientes', 'Clientes'], ['cocina', 'Cocina'], ['partida', 'Partida'], ['numeros', 'Números']];
  const barra = el('div', 'pestanas', null, p); barra.setAttribute('role', 'tablist');
  const modoCaja = el('div', 'modo', null, p);
  const cuerpo = el('div', 'cuerpo', null, p);
  const paginas = {};
  const verPestana = id => {
    const pestana = paginas[id] ? id : 'dia';
    sesion('cocina-dbg-pestana', pestana);
    barra.querySelectorAll('button').forEach(b => { const si = b.dataset.id === pestana; b.classList.toggle('on', si); b.setAttribute('aria-selected', si); });
    Object.keys(paginas).forEach(k => paginas[k].hidden = k !== pestana);
    cuerpo.scrollTop = 0;
  };
  PEST.forEach(([id, nombre]) => {
    const b = el('button', 'pestana', nombre, barra); b.dataset.id = id; b.setAttribute('role', 'tab'); b.onclick = () => verPestana(id);
    paginas[id] = el('div', 'pag', null, cuerpo);
  });

  // Modo prueba
  const modoFila = el('div', 'modo-fila', null, modoCaja);
  const sw = el('button', 'interruptor', null, modoFila); sw.setAttribute('role', 'switch'); sw.setAttribute('aria-describedby', 'dbg-ayuda-prueba');
  el('span', 'perilla', null, sw).setAttribute('aria-hidden', 'true');
  const swTxt = el('span', null, null, sw);
  const ayuda = el('button', 'ayuda', '?', modoFila); ayuda.setAttribute('aria-label', 'Qué hace el Modo prueba');
  const burbuja = el('span', 'burbuja', 'Con el Modo prueba prendido no se guarda nada: al recargar, la partida vuelve a como estaba. Apagalo para probar el guardado como en el juego real.', modoFila);
  burbuja.id = 'dbg-ayuda-prueba'; burbuja.setAttribute('role', 'tooltip');
  const pintarModo = () => { sw.classList.toggle('on', DBG.prueba); sw.setAttribute('aria-checked', DBG.prueba); swTxt.textContent = 'Modo prueba: ' + SN(DBG.prueba); };
  sw.onclick = () => { DBG.prueba = !DBG.prueba; sesion('cocina-dbg-prueba', DBG.prueba ? '1' : '0'); pintarModo(); };
  ayuda.onclick = () => burbuja.classList.toggle('visible');
  pintarModo();

  const pie = el('div', 'pie', null, p);
  const info = el('pre', null, null, pie);
  const msgEl = el('p', 'msg', null, pie);
  let tMsg = 0;
  const msg = t => { msgEl.textContent = t; tMsg = performance.now(); };

  // ---- Piezas
  let destino = null;
  const pag = id => { destino = paginas[id]; };
  const sub = t => el('p', 'sub', t, destino);
  const nota = t => el('p', 'nota', t, destino);
  const fila = () => el('div', 'fila', null, destino);
  // Botón: t texto, fn acción; o.on ¿activo?, o.off ¿deshabilitado?, o.pri destacado
  const b = (padre, t, fn, o) => {
    o = o || {};
    const x = el('button', 'b' + (o.pri ? ' pri' : ''), t, padre);
    if (o.titulo) x.title = o.titulo;
    x.onclick = () => { fn(); refrescar(); };
    x._on = o.on; x._off = o.off;
    vivos.push(x);
    return x;
  };
  // Interruptor de DBG: el texto dice el estado ("El reloj corre: sí")
  const si = (padre, t, k, fn) => { const x = b(padre, '', () => { DBG[k] = !DBG[k]; if (fn) fn(); }, { on: () => DBG[k] }); x._txt = () => t + ': ' + SN(DBG[k]); return x; };
  // Fila: nombre, −, valor, +
  const numero = (nombre, leer, cambiar, o) => {
    o = o || {};
    const f = el('div', 'vel', null, destino);
    el('span', null, nombre, f);
    const menos = el('button', 'b', '−', f); menos.setAttribute('aria-label', nombre + ': menos');
    const valor = el('i', null, null, f);
    const mas = el('button', 'b', '+', f); mas.setAttribute('aria-label', nombre + ': más');
    menos.onclick = () => { cambiar(-1); refrescar(); }; mas.onclick = () => { cambiar(1); refrescar(); };
    valor._txt = () => leer(); vivos.push(valor);
    if (o.off) { menos._off = mas._off = o.off; vivos.push(menos, mas); }
  };
  const fmt = v => String(Math.round(v * 1000) / 1000).replace('.', ',');

  // ---- Ayudas sobre el juego
  const meta = () => CFG.meta(S.dia);
  const sinDia = () => !D || ['titulo', 'tienda', 'resumen'].includes(modo);
  // Asegura que haya un día en juego (si estabas en el cartel de inicio, lo arranca)
  const enJuego = () => {
    if (sinDia()) { msg('Primero empezá un día.'); return false; }
    if (modo === 'inicioDia') empezarDia();
    return true;
  };
  const irDia = n => { n = Math.max(1, Math.round(n) || 1); S.dia = n; guardar(); Son.iniciar(); prepararDia(); msg(`Día ${n}.`); };
  // Ajusta los lugares de las estaciones a las mejoras sin perder lo que hay arriba
  const lugares = () => {
    if (!D) return;
    const ajustarL = (k, n) => { D[k] = D[k].slice(0, n); while (D[k].length < n) D[k].push(null); };
    ajustarL('plancha', valorMejora('plancha3', 2)); ajustarL('freidora', valorMejora('freidora2', 1));
    sucio = true;
  };
  const tiendaCambio = () => { guardar(); lugares(); if (modo === 'tienda') pantallaTienda(); };
  const armarItem = tipo => {
    if (tipo === 'hamburguesa') { const ex = ['lechuga', 'tomate', 'queso'].filter(() => Math.random() < 0.5); return { tipo, capas: ['pan', 'carne', ...ex] }; }
    if (tipo === 'pizza') return { tipo, capas: ['masa', 'salsa', 'queso', ...(Math.random() < 0.5 ? ['pepperoni'] : [])] };
    if (tipo === 'pancho') return { tipo, capas: ['pan_pancho', 'salchicha'] };
    return { tipo };
  };
  const primero = () => {
    for (let ci = 0; ci < D.clientes.length; ci++) {
      const c = D.clientes[ci]; if (!c || c.saliendo) continue;
      const ii = c.pedido.findIndex(x => !x.hecho); if (ii >= 0) return { ci, ii, item: c.pedido[ii] };
    }
    return null;
  };
  const nombreReceta = id => MENU.find(m => m.id === id).nombre;

  // ---- Día
  pag('dia');
  let diaElegido = S.dia;
  sub('Ir a un día');
  numero('Día', () => diaElegido, s => diaElegido = Math.max(1, diaElegido + s));
  let f = fila(); const irB = b(f, '', () => irDia(diaElegido), { pri: true }); irB._txt = () => 'Ir al día ' + diaElegido;
  nota('O directo al día en que aparece cada cosa:');
  f = el('div', 'grilla', null, destino);
  MENU.forEach(m => b(f, m.nombre, () => irDia(m.desde)));
  NOVEDADES.forEach(n => b(f, (t => t[0].toUpperCase() + t.slice(1))(n.titulo.replace('Nuevo: ', '')), () => irDia(n.desde)));
  f = fila();
  b(f, 'Desbloquear todo', () => { S.dia = Math.max(S.dia, ...MENU.map(m => m.desde)); TIENDA.forEach(t => S.mejoras[t.id] = t.niveles.length); guardar(); prepararDia(); msg('Todas las recetas, mejoras y ayudantes.'); });
  b(f, 'Reiniciar día', () => { if (!D) return msg('No hay día en juego.'); prepararDia(); msg('Día reiniciado.'); }, { off: () => !D });
  sub('Reloj');
  f = fila(); [0, 0.5, 1, 2, 4].forEach(v => b(f, v === 0 ? 'Frenar' : fmt(v) + '×', () => { DBG.velocidad = v; msg(v ? `Velocidad ${fmt(v)}×.` : 'Juego frenado. Podés agarrar y soltar igual.'); }, { on: () => DBG.velocidad === v }));
  f = fila(); si(f, 'El reloj corre', 'reloj');
  b(f, 'Faltan 10 s', () => { if (!enJuego()) return; D.t = Math.max(D.t, duracion() - 10); msg('Faltan 10 segundos.'); }, { off: sinDia });
  const cerrarDia = conMeta => {
    if (!enJuego()) return;
    if (conMeta) D.ventas = Math.max(D.ventas, meta() - D.propinas); else { D.ventas = 0; D.propinas = 0; }
    cancelar(); D.clientes = D.clientes.map(() => null); D.t = duracion(); D.fin = true; terminarDia();
  };
  f = fila(); b(f, 'Cerrar con Meta', () => cerrarDia(true), { off: sinDia }); b(f, 'Cerrar sin Meta', () => cerrarDia(false), { off: sinDia });
  sub('Plata del día');
  f = fila();
  b(f, '+$10', () => { if (!enJuego()) return; D.ventas += 10; msg(`Plata del día: $${D.ventas + D.propinas}.`); }, { off: sinDia });
  b(f, 'Llegar a la Meta', () => { if (!enJuego()) return; D.ventas += Math.max(0, meta() - D.ventas - D.propinas); msg('Meta alcanzada.'); }, { off: sinDia });

  // ---- Clientes
  pag('clientes');
  f = fila(); si(f, 'Llegan clientes', 'llegada'); si(f, 'La paciencia baja', 'paciencia');
  sub('Traer un cliente');
  let tipoElegido = '', recetaElegida = '';
  f = el('div', 'grilla', null, destino); [['', 'Al azar'], ['normal', 'Normal'], ['apurado', 'Apurado'], ['importante', 'Importante'], ['tranquilo', 'Tranquilo'], ['critico', 'Crítico'], ['familia', 'Familia'], ['combo', 'Combo']].forEach(([v, t]) => b(f, t, () => tipoElegido = v, { on: () => tipoElegido === v }));
  f = el('div', 'grilla', null, destino); [['', 'Pedido al azar'], ...MENU.map(m => [m.id, m.nombre])].forEach(([v, t]) => b(f, t, () => recetaElegida = v, { on: () => recetaElegida === v }));
  f = fila(); b(f, 'Traer cliente', () => {
    if (!enJuego()) return;
    const tipo = recetaElegida;
    if (tipo && !recetaActiva(tipo)) return msg(`${nombreReceta(tipo)} empieza el día ${MENU.find(m => m.id === tipo).desde}.`);
    const c = armarCliente();
    const clase = tipoElegido || elegir(['normal', 'normal', 'apurado', 'importante', 'tranquilo']);
    c.familia = false; c.combo = false;
    if (clase === 'familia') { c.tipo = 'normal'; c.familia = true; c.cara2 = elegir(PERSONAS.filter(p => p !== c.cara)); c.pedido = [0, 1, 2].map(() => tipo ? armarItem(tipo) : generarItem()); }
    else if (clase === 'combo') { c.tipo = 'normal'; c.pedido = [generarHamburguesa(), { tipo: 'papas' }]; c.combo = true; }
    else { c.tipo = clase; c.pedido = [tipo ? armarItem(tipo) : generarItem()]; }
    const mult = { apurado: CFG.apurado.paciencia, tranquilo: CFG.tranquilo.paciencia }[c.tipo] || 1;
    c.total = (CFG.paciencia + CFG.pacienciaPorItem * (c.pedido.length - 1)) * valorMejora('sillas', 1) * mult;
    if (!sentar(c)) { if (D.fila.length < CFG.fila.lugares) { c.espera = 0; D.fila.push(c); sucio = true; return msg('Mostrador lleno: espera en la puerta.'); } return msg('No hay lugar.'); }
    msg('Llegó un cliente.');
  }, { pri: true, off: sinDia });
  f = fila(); b(f, 'Llenar la fila de la puerta', () => {
    if (!enJuego()) return;
    while (D.fila.length < CFG.fila.lugares) { const c = armarCliente(); c.espera = 0; D.fila.push(c); }
    sucio = true; msg('Fila llena (si el mostrador tiene lugar, se sientan solos).');
  }, { off: sinDia });
  sub('Racha');
  numero('Racha', () => D ? D.racha : '—', s => { if (enJuego()) D.racha = Math.max(0, D.racha + s); }, { off: sinDia });
  sub('A todos');
  f = fila();
  b(f, 'Servir al primero', () => { if (!enJuego()) return; const x = primero(); if (!x) return msg('No hay pedidos.'); entregar(x.ci, x.ii); msg('Servido.'); }, { off: sinDia });
  b(f, 'Enojar a todos', () => { if (!enJuego()) return; D.clientes.forEach(c => c && !c.saliendo && (c.pac = 0.0001)); msg('Se van enojados.'); }, { off: sinDia });
  f = fila(); b(f, 'Sacar a todos', () => { if (!enJuego()) return; D.clientes = D.clientes.map(() => null); sucio = true; msg('Mostrador vacío.'); }, { off: sinDia });

  // ---- Cocina
  pag('cocina');
  f = fila(); si(f, 'La comida se quema', 'quema');
  f = fila();
  b(f, 'Cocinar todo ya', () => {
    if (!enJuego()) return;
    D.plancha.forEach(s => s && (s.t = Math.max(s.t, CFG.plancha.coccion)));
    D.freidora.forEach(s => s && (s.t = Math.max(s.t, CFG.freidora.coccion)));
    D.horno.forEach(s => s && (s.t = Math.max(s.t, CFG.horno.coccion)));
    D.gaseosa.forEach(s => s && (s.t = Math.max(s.t, llenadoGaseosa())));
    D.tabla.forEach(s => s && (s.cortes = cortesTabla()));
    D.licuadora.forEach(s => s && (s.vueltas = CFG.licuadora));
    sucio = true; msg('Todo listo.');
  }, { off: sinDia });
  b(f, 'Quemar todo', () => {
    if (!enJuego()) return;
    DBG.quema = true;
    D.plancha.forEach(s => s && (s.t = CFG.plancha.quema + 0.1));
    D.freidora.forEach(s => s && (s.t = CFG.freidora.quema + 0.1));
    D.horno.forEach(s => s && (s.t = CFG.horno.quema + 0.1));
    D.gaseosa.forEach(s => s && (s.t = CFG.gaseosa.quema + 0.1));
    sucio = true; msg('Todo quemado (el Parrillero evita que se queme la carne).');
  }, { off: sinDia });
  f = fila();
  b(f, 'Armar el pedido del primero', () => {
    if (!enJuego()) return;
    const x = primero(); if (!x) return msg('No hay pedidos.');
    const it = x.item;
    if (it.tipo === 'hamburguesa' || it.tipo === 'pizza' || it.tipo === 'pancho') {
      const n = D.platos.findIndex((v, i) => !v && !D.sucios[i]); if (n < 0) return msg('No hay plato libre.');
      D.platos[n] = it.tipo === 'pizza' ? { tipo: 'pizza', capas: [...it.capas], t: CFG.horno.coccion, casa: n } : { tipo: it.tipo, capas: [...it.capas], punto: it.punto, casa: n };
      sucio = true; msg('Listo en el plato.');
    } else msg('Eso no va en plato. Usá Servir al primero.');
  }, { off: sinDia });
  sub('Fuego y platos sucios');
  f = fila();
  b(f, 'Prender fuego', () => {
    if (!enJuego()) return;
    const n = D.plancha.findIndex(s => !s); if (n < 0) return msg('La Plancha está llena.');
    D.plancha[n] = { t: CFG.plancha.quema + 6, tipo: 'carne', fuego: true }; sucio = true; msg('Fuego en la Plancha. Si el Matafuego no está, aparece desde el Día 29.');
  }, { off: sinDia });
  b(f, 'Ensuciar los platos', () => { if (!enJuego()) return; D.platos.forEach((d, i) => { if (!d) D.sucios[i] = 'sucio'; }); sucio = true; msg('Platos libres, sucios.'); }, { off: sinDia });
  b(f, 'Lavar todo', () => { if (!enJuego()) return; D.sucios = D.sucios.map(() => false); D.pileta = [null]; sucio = true; msg('Platos limpios.'); }, { off: sinDia });
  sub('Eventos de hoy');
  f = el('div', 'grilla', null, destino);
  b(f, 'Hora pico ya', () => { if (!enJuego()) return; D.evento = 'horaPico'; D.picoDesde = D.t; D.picoVisto = D.picoFin = false; msg('Hora pico: 30 s.'); }, { off: sinDia });
  b(f, 'Corte de luz en 5 s', () => { if (!enJuego()) return; D.evento = 'luz'; D.luzDesde = D.t + CFG.eventos.luzAviso; D.luzCortada = D.luzVolvio = false; msg('Se corta en 5 s.'); }, { off: sinDia });
  b(f, 'Lluvia', () => { if (!enJuego()) return; D.evento = D.evento === 'lluvia' ? null : 'lluvia'; aplicarLugar(); msg(D.evento ? 'Llueve: llegan de a 3.' : 'Sin lluvia.'); }, { off: sinDia, on: () => D && D.evento === 'lluvia' });
  b(f, 'Fiesta', () => { if (!enJuego()) return; D.fiesta = !D.fiesta; aplicarLugar(); msg(D.fiesta ? 'Fiesta (solo música, banderines y llegada).' : 'Sin fiesta.'); }, { off: sinDia, on: () => D && D.fiesta });
  b(f, 'Crítico ya', () => { if (!enJuego()) return; D.critico = true; D.criticoVino = false; D.t = Math.max(D.t, 21); D.prox = 0; msg('El próximo cliente es el crítico.'); }, { off: sinDia });
  b(f, 'Regalo de regreso', () => { if (!enJuego()) return; D.regalo = true; msg('La próxima Propina vale doble.'); }, { off: sinDia });
  b(f, 'Mano que señala', () => { if (!enJuego()) return; D.quieto = CFG.mano + 1; msg('Aparece si hay un pedido esperando. Se va al primer clic.'); }, { off: sinDia });
  b(f, 'Cuenta 3-2-1', () => { if (modo !== 'jugando') return msg('Primero empezá un día.'); volverDePausa(); });
  f = fila();
  b(f, 'Vaciar platos y estaciones', () => { if (!enJuego()) return; cancelar(); D.platos = D.platos.map(() => null); ['plancha', 'horno', 'freidora', 'gaseosa', 'tabla', 'calentador', 'licuadora', 'pileta', 'maquina'].forEach(k => D[k] = D[k].map(() => null)); D.sucios = D.sucios.map(() => false); sucio = true; msg('Todo vacío.'); }, { off: sinDia });
  sub('Tutorial');
  f = fila(); si(f, 'Guía y consejos', 'guia');
  sub('Minijuegos');
  f = fila(); si(f, 'Minijuegos', 'minijuegos');
  b(f, 'Cortar ya', () => { if (!enJuego()) return; if (!recetaActiva('tabla')) return msg('La Tabla empieza el día 6.'); cancelar(); D.tabla[0] = { tipo: 'lechuga', cortes: 0 }; miniCortar(D.tabla[0], 'tabla:0'); msg('Minijuego de cortar abierto.'); }, { off: sinDia });
  b(f, 'Repetir práctica', () => { S.miniVistos = {}; guardar(); msg('La próxima vez de cada minijuego es práctica.'); });
  nota('Repetir la guía de una receta:');
  f = el('div', 'grilla', null, destino);
  MENU.forEach(m => b(f, m.nombre, () => {
    if (!enJuego()) return;
    if (!recetaActiva(m.id)) return msg(`${m.nombre} empieza el día ${m.desde}.`);
    D.nueva = m.id; D.guiaHecha = false; DBG.guia = true; msg('Guía activa. Traé un cliente con esa receta.');
  }, { off: sinDia }));
  f = fila(); b(f, 'Volver a mostrar las pistas de error', () => { S.vistos = {}; guardar(); msg('Las pistas de error vuelven a salir.'); });

  // ---- Partida
  pag('partida');
  const ahorros = sub(''); ahorros._txt = () => `Ahorros: $${S.plata}`; vivos.push(ahorros);
  const cambioPlata = t => { guardar(); if (modo === 'tienda') pantallaTienda(); msg(t); };
  f = fila();
  b(f, '+$100', () => { S.plata += 100; cambioPlata(`Ahorros: $${S.plata}.`); });
  b(f, '+$1000', () => { S.plata += 1000; cambioPlata(`Ahorros: $${S.plata}.`); });
  b(f, 'En $0', () => { S.plata = 0; cambioPlata('Ahorros en $0.'); });
  sub('Meta del día');
  let metaFija = null;
  numero('Meta', () => metaFija == null ? `$${meta()}` : `$${metaFija}`, s => {
    metaFija = Math.max(0, (metaFija == null ? meta() : metaFija) + s * 10);
    CFG.meta = () => metaFija; msg(`Meta fija en $${metaFija}.`);
  });
  f = fila(); b(f, 'Meta normal', () => { metaFija = null; CFG.meta = meta0; msg('Meta normal.'); }, { on: () => metaFija == null });
  sub('Tienda');
  f = el('div', 'grilla', null, destino);
  // Cada clic sube un nivel; después del último vuelve a 0
  TIENDA.forEach(t => {
    const x = b(f, '', () => { const n = (nivel(t.id) + 1) % (t.niveles.length + 1); if (n) S.mejoras[t.id] = n; else delete S.mejoras[t.id]; tiendaCambio(); }, { on: () => tiene(t.id) });
    x._txt = () => `${t.nombre}: ${nivel(t.id)} de ${t.niveles.length}`; x.title = t.niveles.map(v => '$' + v.precio).join(' · ');
  });
  f = fila();
  b(f, 'Todas', () => { TIENDA.forEach(t => S.mejoras[t.id] = t.niveles.length); tiendaCambio(); msg('Todas las mejoras al máximo.'); });
  b(f, 'Ninguna', () => { S.mejoras = {}; tiendaCambio(); msg('Sin mejoras.'); });
  b(f, 'Abrir Tienda', () => { cancelar(); pantallaTienda(); });
  sub('Decoración');
  f = fila();
  b(f, 'Comprar toda', () => { S.decoCompradas = {}; DECO.forEach(x => S.decoCompradas[x.id] = 1); S.deco = { techo: 'guirnalda', rincon: 'plantas', pared: 'cartel', color: 'menta' }; guardar(); aplicarLugar(); msg('Toda la decoración, puesta.'); });
  b(f, 'Sacar toda', () => { S.decoCompradas = {}; S.deco = {}; guardar(); aplicarLugar(); msg('Sin decoración.'); });
  sub('Ayuda dinámica y récords');
  f = fila();
  b(f, 'Sumar una derrota hoy', () => { S.derrotas = S.derrotas || {}; S.derrotas[S.dia] = (S.derrotas[S.dia] || 0) + 1; guardar(); msg(`Derrotas en el Día ${S.dia}: ${S.derrotas[S.dia]}. Con 2, más paciencia; con 3, se ofrece Sin apuro.`); });
  b(f, 'Borrar récords', () => { S.record = { dia: S.dia, plata: 0 }; guardar(); msg('Récords borrados.'); });
  sub('Partida');
  f = fila();
  b(f, 'Ir al título', () => { cancelar(); D = null; pantallaTitulo(); });
  b(f, 'Borrar partida', () => {
    if (!confirm('¿Borrar la partida guardada? Se pierde el día, la plata y las mejoras.')) return;
    localStorage.removeItem(CLAVE); S = nuevaPartida(); guardarReal(); D = null; pantallaTitulo(); msg('Partida borrada.');
  });

  // ---- Números (CFG)
  pag('numeros');
  nota('Cambian el juego hasta que recargues.');
  const rutas = [];
  (function listar(o, ruta) { for (const k in o) { const v = o[k]; if (typeof v === 'number') rutas.push(ruta.concat(k)); else if (v && typeof v === 'object') listar(v, ruta.concat(k)); } })(CFG, []);
  const leer = (r, o) => r.reduce((x, k) => x[k], o || CFG);
  const escribir = (r, v) => { r.slice(0, -1).reduce((x, k) => x[k], CFG)[r[r.length - 1]] = v; for (const k in cachePosible) delete cachePosible[k]; }; // la plata posible se recalcula con los números nuevos
  const paso = v => { const a = Math.abs(v); return a >= 50 ? 5 : a >= 10 ? 1 : a >= 1 ? 0.5 : a > 0 ? 0.05 : 1; };
  rutas.sort((a, b) => (a.length > 1) - (b.length > 1)); // primero los sueltos (General), después cada grupo
  let grupo = null;
  rutas.forEach(r => {
    if (r.length > 1 && r[0] !== grupo) { grupo = r[0]; sub(grupo); } else if (r.length === 1 && grupo !== '') { grupo = ''; sub('General'); }
    const nombre = r.length > 1 ? r.slice(1).join(' · ') : r[0];
    numero(nombre, () => fmt(leer(r)), s => { const v = leer(r); escribir(r, Math.max(0, Math.round((v + s * paso(leer(r, CFG0))) * 1000) / 1000)); msg(`${r.join('.')} = ${fmt(leer(r))}`); });
  });
  f = fila(); b(f, 'Valores del juego', () => { rutas.forEach(r => escribir(r, leer(r, CFG0))); CFG.meta = meta0; metaFija = null; msg('Valores del juego.'); }, { pri: true });
  // Jugador simulado: estima la plata de cada Día para un jugador bueno, medio o flojo y la compara con la Meta.
  // Modelo simple (aproximado): llegan clientes como en el juego, el jugador atiende de a uno y tarda X s por plato.
  sub('Jugador simulado');
  nota('Estima si la Meta de cada Día se puede alcanzar. El detalle sale en la consola.');
  const PRECIO_MEDIO = { hamburguesa: 8, helado: 4, papas: 4, pizza: 11, pancho: 5, licuado: 6 };
  const simular = (d, seg) => {
    const menu = MENU.filter(m => m.desde <= d).map(m => m.id), pm = menu.reduce((s, k) => s + PRECIO_MEDIO[k], 0) / menu.length;
    const dur = CFG.duracionDia, carga = cargaDia(d), ayu = valorMejora('sillas', 1);
    let t = 1.5, libre = 0, plata = 0, perdidos = 0; const mostrador = [];
    for (let reloj = 0; reloj < dur + 60; reloj += 0.25) {
      if (reloj < dur && reloj >= t) { if (mostrador.length < CFG.maxClientes(d)) { const n = d >= 3 && Math.random() < 0.15 + 0.05 * Math.min(d, 12) ? 2 : 1; mostrador.push({ llega: reloj, n, pac: (CFG.paciencia + CFG.pacienciaPorItem * (n - 1)) * ayu }); } t = reloj + CFG.llegada(d, reloj) / carga; }
      for (let i = mostrador.length - 1; i >= 0; i--) if (reloj - mostrador[i].llega > mostrador[i].pac) { mostrador.splice(i, 1); perdidos++; }
      if (reloj >= libre && mostrador.length) {
        const c = mostrador.shift(), espera = (reloj - c.llega) / c.pac;
        libre = reloj + seg * c.n;
        if (libre - c.llega <= c.pac) plata += Math.round(pm * c.n * (1 + CFG.propinaMax * Math.max(0, 1 - espera)));
        else perdidos++;
      }
      if (reloj >= dur && !mostrador.length) break;
    }
    return { plata, perdidos };
  };
  const correrSim = (nombre, seg) => {
    const filas = []; let fallan = 0;
    for (let d = 1; d <= 42; d++) {
      const r = [0, 1, 2, 3, 4].map(() => simular(d, seg)), plata = Math.round(r.reduce((s, x) => s + x.plata, 0) / r.length);
      const metaD = CFG.meta(d); if (plata < metaD) fallan++;
      filas.push({ Día: d, Meta: metaD, Plata: plata, Llega: plata >= metaD ? 'sí' : 'NO', Perdidos: Math.round(r.reduce((s, x) => s + x.perdidos, 0) / r.length) });
    }
    console.table(filas);
    msg(`${nombre}: no llega a la Meta en ${fallan} de 42 Días.`);
  };
  f = fila();
  b(f, 'Bueno (5 s)', () => correrSim('Bueno', 5)); b(f, 'Medio (8 s)', () => correrSim('Medio', 8)); b(f, 'Flojo (12 s)', () => correrSim('Flojo', 12));
  sub('Herramientas');
  const cargarAuditoria = hecho => {
    if (window.auditar) return hecho();
    const s = document.createElement('script'); s.src = 'auditoria.js'; s.onload = () => { window.grilla(false); hecho(); }; document.body.appendChild(s);
  };
  f = fila();
  b(f, 'Cuadrícula', () => cargarAuditoria(() => { const g = document.getElementById('grilla-auditoria'); window.grilla(!g || g.style.display === 'none'); }));
  b(f, 'Medir UI', () => cargarAuditoria(() => {
    const r = window.auditar(); console.log('auditar()', r);
    msg(`Chicos: ${r.objetivos.filter(o => o.chico).length} · Pisados: ${r.superposiciones.length} · Textos mal: ${r.textos.filter(t => t.falla || t.chico).length}`);
  }), { titulo: 'El detalle sale en la consola' });

  // ---- Abrir y cerrar
  const ancha = () => matchMedia(`(min-width: ${ANCHA}px)`).matches; // el mismo corte que el CSS
  // Con la hoja cerrada, el juego deja libre el ancho de la pestaña DEBUG: si no, en pantallas angostas la pestaña tapa el Tacho
  const margen = () => { DBG.margen = !capa.hidden && ancha() ? ANCHO : capa.hidden ? tab.offsetWidth : 0; ajustar(); };
  const abrir = s => {
    capa.hidden = !s; tab.hidden = s;
    sesion('cocina-dbg-abierto', s ? '1' : '0');
    margen();
    if (s) { if (document.activeElement !== cuerpo) diaElegido = S.dia; refrescar(); }
  };
  tab.onclick = () => abrir(true);
  cerrar.onclick = () => abrir(false);
  capa.addEventListener('click', e => { if (e.target === capa) abrir(false); });
  document.addEventListener('keydown', e => { if (e.key === 'F2') { e.preventDefault(); abrir(capa.hidden); } });
  addEventListener('resize', margen);

  let fps = 0, cuadros = 0, t0 = performance.now();
  (function contar(ahora) { cuadros++; if (ahora - t0 >= 1000) { fps = cuadros; cuadros = 0; t0 = ahora; } requestAnimationFrame(contar); })(t0);
  setInterval(() => {
    if (capa.hidden) return;
    const d = D ? `Reloj ${Math.max(0, duracion() - D.t).toFixed(1)} s de ${duracion()} · $${D.ventas + D.propinas} de Meta $${meta()} · ${lugarDe(S.dia).nombre}${D.fiesta ? ' · fiesta' : ''}${D.evento ? ' · ' + D.evento : ''}${D.ayuda ? ' · ayuda' : ''}\n` +
      `Fila ${D.fila.length} · sucios ${D.sucios.filter(Boolean).length} · luz ${hayLuz() ? 'sí' : 'no'} · quieto ${D.quieto ? D.quieto.toFixed(0) : 0} s\n` +
      `Clientes ${D.clientes.filter(Boolean).length} de ${CFG.maxClientes(S.dia)} · racha ${D.racha} · ★${estrellasDe(D.ventas + D.propinas)} · guía ${D.nueva && !D.guiaHecha ? D.nueva : '—'}` : 'Sin día en juego';
    info.textContent = `Pantalla ${modo} · ${fps} fps · Día ${S.dia} · ahorros $${S.plata}${DBG.prueba ? ' · MODO PRUEBA' : ''}\n${d}`;
    if (tMsg && performance.now() - tMsg > 4000) { msgEl.textContent = ''; tMsg = 0; }
    refrescar();
  }, 250);

  verPestana(sesion('cocina-dbg-pestana') || 'dia');
  abrir(location.search.includes('debug') || sesion('cocina-dbg-abierto') === '1');
})();
