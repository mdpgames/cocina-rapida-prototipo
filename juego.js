'use strict';
// Prototipo de juego de cocina y servicio. Todo en un solo archivo para iterar rápido.
// Ver documentos/GDD.md para las reglas y documentos/GLOSARIO.md para los nombres.

const $ = s => document.querySelector(s);
const azar = (a, b) => a + Math.random() * (b - a);
const elegir = arr => arr[Math.floor(Math.random() * arr.length)];

// ---------- Configuración (balance: todo lo que se toca seguido está acá) ----------
const CFG = {
  duracionDia: 120,                              // segundos de cada día
  meta: d => 40 + (d - 1) * 25,                  // plata que hay que juntar en el día
  maxClientes: d => Math.min(4, d),              // clientes a la vez: 1, 2, 3, 4
  llegada: (d, t) => {                           // segundos entre clientes; se acelera dentro del día
    const base = Math.max(5, 11 - d);
    return azar(base, base + 5) * (1 - 0.3 * Math.min(1, t / CFG.duracionDia));
  },
  paciencia: 45, pacienciaPorItem: 18,           // segundos que espera un cliente
  plancha:  { coccion: 6, quema: 14 },
  horno:    { coccion: 7, quema: 16 },
  freidora: { coccion: 5, quema: 14 },
  gaseosa:  { coccion: 3, quema: 6 },            // se llena en 3 s y se rebalsa a los 6 s
  cortes: 3,                                     // clics en la Tabla para cortar (2 con Cuchillo afilado)
  racha: [[6, 2], [3, 1.5]],                     // [clientes seguidos, multiplicador de la Propina]
  estrellas: [1, 1.4, 1.8],                      // plata del día para cada estrella, por la Meta
  apurado: { paciencia: 0.6, propina: 2 },       // cliente apurado: espera menos, deja más Propina
  importante: { pago: 2 },                       // cliente importante: paga el doble
  probTipo: { apurado: 0.2, importante: 0.1 },
  propinaMax: 0.5,                               // propina = precio × 0.5 × paciencia que queda
  precios: { hamburguesa: 6, extra: 1, helado: 4, papas: 4, pizza: 10, pepperoni: 2 },
};

// Interruptores del modo debug (debug.js: pestaña DEBUG siempre a mano; ?debug la abre al arrancar). Si no se tocan, no cambian el juego.
const DBG = { velocidad: 1, reloj: true, llegada: true, paciencia: true, quema: true, guia: true, margen: 0 };

// Recetas y el día en que aparecen
const MENU = [
  { id: 'hamburguesa', desde: 1, nombre: 'Hamburguesa' },
  { id: 'helado',      desde: 2, nombre: 'Helado' },
  { id: 'papas',       desde: 3, nombre: 'Papas fritas' },
  { id: 'pizza',       desde: 4, nombre: 'Pizza' },
];
// Lo nuevo que no es receta: un día cada uno (una novedad por día, ver INVESTIGACION.md)
const NOVEDADES = [
  { id: 'gaseosa',    desde: 5, titulo: 'Nuevo: la Gaseosa', img: 'vaso_lleno' },
  { id: 'tabla',      desde: 6, titulo: 'Nuevo: la Tabla', img: 'tabla' },
  { id: 'apurado',    desde: 7, titulo: 'Nuevo: cliente apurado', img: 'reloj_apurado' },
  { id: 'importante', desde: 8, titulo: 'Nuevo: cliente importante', img: 'corona' },
];

// Cajones: qué te da cada uno y para qué receta está
const CAJONES = [
  { id: 'pan',       da: 'pan',          receta: 'hamburguesa' },
  { id: 'carne',     da: 'carne_cruda',  receta: 'hamburguesa' },
  { id: 'lechuga',   da: 'lechuga',      receta: 'hamburguesa' },
  { id: 'tomate',    da: 'tomate',       receta: 'hamburguesa' },
  { id: 'queso',     da: 'queso',        receta: 'hamburguesa' },
  { id: 'masa',      da: 'masa',         receta: 'pizza' },
  { id: 'salsa',     da: 'salsa',        receta: 'pizza' },
  { id: 'pepperoni', da: 'pepperoni',    receta: 'pizza' },
  { id: 'papas',     da: 'papas_crudas', receta: 'papas' },
  { id: 'cucurucho', da: 'cucurucho',    receta: 'helado' },
  { id: 'vaso',      da: 'vaso',         receta: 'gaseosa' },
];

const TIENDA = [
  { id: 'plancha3',  ico: 'ico_plancha_grande', nombre: 'Plancha grande', texto: '1 lugar más en la plancha.', precio: 60, receta: 'hamburguesa' },
  { id: 'planchaR',  ico: 'ico_plancha_rapida', nombre: 'Plancha rápida', texto: 'La carne se cocina en 4 segundos en vez de 6.', precio: 70, receta: 'hamburguesa' },
  { id: 'sillas',    ico: 'ico_sillas', nombre: 'Sillas cómodas', texto: 'Los clientes esperan 25 % más.', precio: 80, receta: 'hamburguesa' },
  { id: 'freidora2', ico: 'ico_freidora_doble', nombre: 'Freidora doble', texto: '1 lugar más en la freidora.', precio: 50, receta: 'papas' },
  { id: 'hornoR',    ico: 'ico_horno_doble', nombre: 'Horno rápido', texto: 'La pizza se cocina en 5 segundos en vez de 7.', precio: 90, receta: 'pizza' },
  { id: 'canilla',   ico: 'vaso_lleno', nombre: 'Canilla rápida', texto: 'La gaseosa se llena en 2 segundos en vez de 3.', precio: 60, receta: 'gaseosa' },
  { id: 'cuchillo',  ico: 'cuchillo', nombre: 'Cuchillo afilado', texto: 'Cortás con 2 clics en vez de 3.', precio: 70, receta: 'tabla' },
  { id: 'parrillero',ico: 'parrillero', nombre: 'Parrillero', texto: 'Llena la plancha solo. La carne no se quema.', precio: 150, receta: 'hamburguesa', ayudante: true },
  { id: 'heladero',  ico: 'heladero', nombre: 'Heladero', texto: 'Arma los helados y los entrega solo.', precio: 120, receta: 'helado', ayudante: true },
  { id: 'mozo',      ico: 'mozo', nombre: 'Mozo', texto: 'Lleva al cliente la comida que ya está lista.', precio: 200, receta: 'hamburguesa', ayudante: true },
];

const PERSONAS = [1, 2, 3, 4, 5, 6]; // arte/clienteN_feliz|normal|enojado.png

// ---------- Guardado ----------
const CLAVE = 'cocina-prototipo-v1';
let S = null;
S = cargar();
function cargar() {
  try { const s = JSON.parse(localStorage.getItem(CLAVE)); if (s && s.dia) return s; } catch (e) {}
  return nuevaPartida();
}
function nuevaPartida() { const vol = (S && S.vol) || { musica: 0.5, efectos: 0.8 }; return { dia: 1, plata: 0, mejoras: {}, vol }; }
function guardar() { localStorage.setItem(CLAVE, JSON.stringify(S)); }
const tiene = id => !!S.mejoras[id];
const recetaActiva = id => (MENU.find(m => m.id === id) || NOVEDADES.find(n => n.id === id)).desde <= S.dia;
const cortesTabla = () => tiene('cuchillo') ? 2 : CFG.cortes;
// Lo que da cada cajón: desde que está la Tabla, la lechuga y el tomate vienen enteros
const cajonDa = id => { const c = CAJONES.find(x => x.id === id); return recetaActiva('tabla') && (id === 'lechuga' || id === 'tomate') ? (id === 'lechuga' ? 'lechuga_entera' : 'tomate_entero') : c.da; };
const ENTEROS = { lechuga_entera: 'lechuga', tomate_entero: 'tomate' };

// El sonido está en sonido.js (Son) y los efectos en efectos.js (Fx).

// ---------- Estado del día ----------
let modo = 'titulo';   // titulo | inicioDia | jugando | pausa | resumen | tienda
let D = null;          // estado del día en curso
let mano = null;       // lo que tenés agarrado: { tipo, dish?, origen?, t? }
let sucio = true;      // hay que redibujar la cocina
let idCliente = 0;

function nuevoDia() {
  D = {
    t: 0, fin: false, ventas: 0, propinas: 0, atendidos: 0, perdidos: 0,
    clientes: [null, null, null, null], prox: 1.5,
    platos: [null, null, null],
    plancha: Array(tiene('plancha3') ? 3 : 2).fill(null),
    horno: [null],
    gaseosa: [null], tabla: [null], calentador: [null, null], racha: 0, mejorRacha: 0,
    freidora: Array(tiene('freidora2') ? 2 : 1).fill(null),
    heladero: [], mozoEspera: 0,
    enVuelo: 0, estrVistas: 0, ticT: 0, avisoFinal: false, // efectos: plata que todavía vuela al contador, estrellas ya festejadas
    impacientes: {},
    nueva: (MENU.find(m => m.desde === S.dia) || NOVEDADES.find(n => n.desde === S.dia && n.id === 'gaseosa') || {}).id || null, // receta que se estrena hoy (guía y marco de "nuevo")
    guiaHecha: false,
  };
  mano = null; sucio = true;
}

// ---------- Pedidos ----------
function generarItem() {
  const disp = MENU.filter(m => m.desde <= S.dia).map(m => m.id);
  let tipo = (disp.includes(D.nueva) && Math.random() < 0.5) ? D.nueva : elegir(disp);
  if (tipo === 'hamburguesa') {
    const extras = ['lechuga', 'tomate', 'queso'].sort(() => Math.random() - 0.5);
    const n = Math.floor(azar(0, Math.min(3, S.dia) + 0.999));
    return { tipo, capas: ['pan', 'carne', ...extras.slice(0, Math.min(n, 3))] };
  }
  if (tipo === 'pizza') return { tipo, capas: ['masa', 'salsa', 'queso', ...(Math.random() < 0.5 ? ['pepperoni'] : [])] };
  return { tipo };
}
function precio(item) {
  const P = CFG.precios;
  if (item.tipo === 'hamburguesa') return P.hamburguesa + (item.capas.length - 2) * P.extra;
  if (item.tipo === 'pizza') return P.pizza + (item.capas.includes('pepperoni') ? P.pepperoni : 0);
  return P[item.tipo];
}
const mismas = (a, b) => a.length === b.length && a.every(x => b.includes(x));
function coincide(item, cosa) {
  if (item.hecho) return false;
  if (item.tipo === 'hamburguesa') return cosa.tipo === 'plato' && cosa.dish.tipo === 'hamburguesa' && mismas(cosa.dish.capas, item.capas);
  if (item.tipo === 'pizza') return cosa.tipo === 'plato' && cosa.dish.tipo === 'pizza' && estadoHorno(cosa.dish.t) === 'cocida' && mismas(cosa.dish.capas, item.capas);
  return cosa.tipo === item.tipo;
}

function llegaCliente() {
  const libres = D.clientes.map((c, i) => c ? -1 : i).filter(i => i >= 0);
  const ocupados = D.clientes.filter(Boolean).length;
  if (!libres.length || ocupados >= CFG.maxClientes(S.dia)) return false;
  const nItems = S.dia >= 3 && Math.random() < 0.15 + 0.05 * S.dia ? 2 : 1;
  const pedido = Array.from({ length: nItems }, generarItem);
  // Tipo de cliente. El día que se estrena un tipo, sale más seguido
  let tipo = 'normal';
  const prob = k => recetaActiva(k) ? (NOVEDADES.find(n => n.id === k).desde === S.dia ? 0.5 : CFG.probTipo[k]) : 0;
  const r = Math.random();
  if (r < prob('importante')) tipo = 'importante'; else if (r < prob('importante') + prob('apurado')) tipo = 'apurado';
  const total = (CFG.paciencia + CFG.pacienciaPorItem * (nItems - 1)) * (tiene('sillas') ? 1.25 : 1) * (tipo === 'apurado' ? CFG.apurado.paciencia : 1);
  D.clientes[libres[0]] = { id: ++idCliente, cara: elegir(PERSONAS), tipo, pedido, pac: 1, total, saliendo: null, nuevo: true, tomo: false };
  if (tipo === 'apurado') pista('apurado', 'Apurado: espera menos y deja doble Propina.', 'cliente:' + libres[0]);
  if (tipo === 'importante') pista('importante', 'Importante: paga el doble.', 'cliente:' + libres[0]);
  Son.tocar('llega'); Fx.pulso('cliente:' + libres[0], 'salta', '.persona'); sucio = true;
  return true;
}

function entregar(ci, ii, desde) {
  const c = D.clientes[ci];
  c.pedido[ii].hecho = true; sucio = true;
  const sel = `[data-t="cliente:${ci}"]`;
  // Llega al cliente: salta, anillo y estrellitas (la acción central lleva más respuesta)
  const alLlegar = () => { Fx.pulso('cliente:' + ci, 'salta', '.persona'); Fx.anillo(sel + ' .persona', '#ffe27a', 70); Fx.estrellitas(sel + ' .persona', 5); };
  if (desde) { Son.tocar('mozo'); volar(desde, sel, c.pedido[ii], alLlegar); } else alLlegar();
  if (c.pedido.every(p => p.hecho)) {
    const pago = c.pedido.reduce((s, p) => s + precio(p), 0) * (c.tipo === 'importante' ? CFG.importante.pago : 1);
    D.racha++; D.mejorRacha = Math.max(D.mejorRacha, D.racha);
    const mult = multRacha();
    const propina = Math.round(pago * CFG.propinaMax * c.pac * mult * (c.tipo === 'apurado' ? CFG.apurado.propina : 1));
    D.ventas += pago; D.propinas += propina; D.atendidos++;
    if (CFG.racha.some(([n]) => n === D.racha)) { Son.tocar('racha'); Fx.pulso('hud-racha', 'pop'); pista('racha', `Racha: ${D.racha} clientes seguidos. Propina ×1,5.`, 'hud-racha'); }
    c.saliendo = 'feliz';
    // El cobro sube un semitono por cliente de la Racha (tope 12). La plata vuela al contador.
    const tono = Son.semi(Math.min(D.racha, 12) - 1);
    Son.tocar('cobro', tono); if (propina > 0) setTimeout(() => Son.tocar('propina', tono), 90);
    flotante(sel, `+$${pago + propina}`);
    const n = Math.min(8, Math.max(2, Math.round((pago + propina) / 4)));
    const total = pago + propina; let falta = total; D.enVuelo += total;
    Fx.monedas(sel + ' .persona', '#hud .dinero', n, i => { const v = i === n - 1 ? falta : Math.round(total / n); falta -= v; D.enVuelo -= v; Son.tocar('moneda', Son.semi(i)); Fx.animar('#hud .dinero', 'pop'); });
    setTimeout(() => { if (D.clientes[ci] === c) { D.clientes[ci] = null; sucio = true; } }, 600);
  } else Son.tocar('soltar');
}

// Racha: clientes atendidos seguidos sin que nadie se vaya enojado (adaptado de la cadena de Diner Dash)
const multRacha = () => (CFG.racha.find(([n]) => D.racha >= n) || [0, 1])[1];

// ---------- Estaciones ----------
const vel = () => tiene('planchaR') ? 6 / 4 : 1;
function estadoPlancha(t) { const p = CFG.plancha; return t < p.coccion ? 'cruda' : (tiene('parrillero') || t < p.quema || !DBG.quema) ? 'cocida' : 'quemada'; }
function estadoHorno(t) { const p = CFG.horno; return t < p.coccion ? 'cruda' : (t < p.quema || !DBG.quema) ? 'cocida' : 'quemada'; }
function estadoGaseosa(t) { const p = CFG.gaseosa, ll = tiene('canilla') ? 2 : p.coccion; return t < ll ? 'cruda' : (t < ll + (p.quema - p.coccion) || !DBG.quema) ? 'cocida' : 'quemada'; }
function estadoFreidora(t) { const p = CFG.freidora; return t < p.coccion ? 'cruda' : (t < p.quema || !DBG.quema) ? 'cocida' : 'quemada'; }

// ---------- Agarrar y soltar ----------
function agarrar(t) {
  const [k, i] = t.split(':'), n = +i;
  if (k === 'cajon') return { tipo: cajonDa(i) };
  if (k === 'gaseosa' && D.gaseosa[n]) {
    const s = D.gaseosa[n]; D.gaseosa[n] = null;
    return { tipo: { cruda: 'vaso', cocida: 'gaseosa', quemada: 'gaseosa_rebalsada' }[estadoGaseosa(s.t)], t: s.t, origen: t };
  }
  if (k === 'calentador' && D.calentador[n]) { const tipo = D.calentador[n]; D.calentador[n] = null; return { tipo, origen: t }; }
  if (k === 'tabla' && D.tabla[n]) {
    const s = D.tabla[n];
    if (s.cortes < cortesTabla()) { // cada clic es un corte; no se agarra hasta que está cortado
      s.cortes++; Son.tocar('corte', 1 + s.cortes * 0.08); Fx.chispas(`[data-t="${t}"]`, 6, s.tipo === 'tomate' ? '#e23b2e' : '#5fbf3a');
      const el = document.querySelector(`[data-t="${t}"]`); if (el) { el.classList.remove('corta'); void el.offsetWidth; el.classList.add('corta'); }
      if (s.cortes >= cortesTabla()) { Son.tocar('listo'); Fx.anillo(`[data-t="${t}"]`, '#3b8fe0'); setTimeout(() => sucio = true, 170); }
      return null;
    }
    D.tabla[n] = null; return { tipo: s.tipo, origen: t };
  }
  if (k === 'plato' && D.platos[n]) { const dish = D.platos[n]; D.platos[n] = null; return { tipo: 'plato', dish, origen: t }; }
  if (k === 'plancha' && D.plancha[n]) {
    const s = D.plancha[n]; D.plancha[n] = null;
    return { tipo: { cruda: 'carne_cruda', cocida: 'carne', quemada: 'carne_quemada' }[estadoPlancha(s.t)], t: s.t, origen: t };
  }
  if (k === 'horno' && D.horno[n]) { const dish = D.horno[n]; D.horno[n] = null; return { tipo: 'plato', dish, origen: t }; }
  if (k === 'freidora' && D.freidora[n]) {
    const s = D.freidora[n]; D.freidora[n] = null;
    return { tipo: { cruda: 'papas_crudas', cocida: 'papas', quemada: 'papas_quemadas' }[estadoFreidora(s.t)], t: s.t, origen: t };
  }
  return null;
}

// Devuelve true si lo que tenés en la mano se usó
function soltar(t) {
  const [k, i] = t.split(':'), n = +i, h = mano;
  switch (k) {
    case 'tacho':
      mano = null; Son.tocar('tacho'); Fx.pulso(t, 'aplasta'); return true;
    case 'cajon': {
      if (cajonDa(i) === h.tipo && !h.origen) { mano = null; Son.tocar('soltar'); Fx.pulso(t, 'aplasta'); return true; }
      return false;
    }
    case 'plato': return soltarEnPlato(n, h);
    case 'plancha':
      if (h.tipo.startsWith('carne') && !D.plancha[n]) { D.plancha[n] = { t: h.t || 0 }; mano = null; Son.tocar('soltar'); Fx.pulso(t, 'aplasta'); return true; }
      return false;
    case 'horno':
      if (h.tipo === 'plato' && h.dish.tipo === 'pizza' && !D.horno[n]) { D.horno[n] = h.dish; mano = null; Son.tocar('soltar'); Fx.pulso(t, 'aplasta'); return true; }
      return false;
    case 'freidora':
      if (h.tipo.startsWith('papas') && !D.freidora[n]) { D.freidora[n] = { t: h.t || 0 }; mano = null; Son.tocar('soltar'); Fx.pulso(t, 'aplasta'); return true; }
      return false;
    case 'gaseosa':
      if (h.tipo === 'vaso' && !D.gaseosa[n]) { D.gaseosa[n] = { t: h.t || 0 }; mano = null; Son.tocar('gaseosa'); Fx.pulso(t, 'aplasta'); return true; }
      return false;
    // Calentador: la carne y las papas ya hechas esperan ahí sin quemarse
    case 'calentador':
      if ((h.tipo === 'carne' || h.tipo === 'papas') && !D.calentador[n]) { D.calentador[n] = h.tipo; mano = null; Son.tocar('soltar'); Fx.pulso(t, 'aplasta'); return true; }
      return false;
    case 'tabla':
      if (ENTEROS[h.tipo] && !D.tabla[n]) { D.tabla[n] = { tipo: ENTEROS[h.tipo], cortes: 0 }; mano = null; Son.tocar('soltar'); Fx.pulso(t, 'aplasta'); return true; }
      return false;
    case 'maquina':
      if (h.tipo === 'cucurucho') { h.tipo = 'helado'; Son.tocar('helado'); Fx.estrellitas(`[data-t="${t}"]`, 4); Fx.pulso(t, 'aplasta'); return true; }
      return false;
    case 'cliente': {
      const c = D.clientes[n];
      if (!c || c.saliendo) return false;
      // La gaseosa no se pide: se regala y le llena la paciencia (Diner Dash, ver INVESTIGACION.md). Una por cliente.
      if (h.tipo === 'gaseosa') {
        if (c.tomo) return false;
        c.tomo = true; c.pac = 1; mano = null; Son.tocar('tomar'); Fx.pulso(t, 'salta', '.persona'); Fx.anillo(`[data-t="${t}"] .barra`, '#3cb357', 80); sucio = true;
        if (D.nueva === 'gaseosa') D.guiaHecha = true;
        return true;
      }
      const ii = c.pedido.findIndex(p => coincide(p, h));
      if (ii < 0) return false;
      mano = null;
      if (D.nueva && c.pedido[ii].tipo === D.nueva) { D.guiaHecha = true; if (S.dia === 1) D.pista = { texto: '¡Bien! También podés arrastrar en vez de hacer clic.', ancla: 'plato:1', hasta: D.t + 4 }; }
      entregar(n, ii);
      return true;
    }
  }
  return false;
}

function soltarEnPlato(n, h) {
  const t = 'plato:' + n;
  const p = D.platos[n];
  if (!p) {
    if (h.tipo === 'pan') D.platos[n] = { tipo: 'hamburguesa', capas: ['pan'] };
    else if (h.tipo === 'masa') D.platos[n] = { tipo: 'pizza', capas: ['masa'], t: 0 };
    else if (h.tipo === 'plato') D.platos[n] = h.dish;
    else return false;
  } else if (p.tipo === 'hamburguesa' && ['carne', 'lechuga', 'tomate', 'queso'].includes(h.tipo) && !p.capas.includes(h.tipo)) {
    p.capas.push(h.tipo);
  } else if (p.tipo === 'pizza' && estadoHorno(p.t) === 'cruda' && ['salsa', 'queso', 'pepperoni'].includes(h.tipo) && !p.capas.includes(h.tipo)) {
    p.capas.push(h.tipo);
  } else return false;
  mano = null; Fx.pulso(t, 'aplasta');
  const d = D.platos[n];
  const pide = d && D.clientes.some(c => c && !c.saliendo && c.pedido.some(p => !p.hecho && p.tipo === d.tipo && p.capas && mismas(p.capas, d.capas)));
  if (pide && d.capas.length > 1) { Son.tocar('completo'); Fx.estrellitas(`[data-t="${t}"]`, 5); }
  else Son.tocar(d && d.capas ? 'capa' : 'soltar', d && d.capas ? Son.semi(d.capas.length * 2) : 1);
  return true;
}

// Si lo soltás en cualquier lado, vuelve a donde estaba
function cancelar() {
  if (!mano) return;
  const h = mano; mano = null;
  if (h.origen) {
    const [k, i] = h.origen.split(':'), n = +i;
    if (k === 'plato' && !D.platos[n]) D.platos[n] = h.dish;
    else if (k === 'horno' && !D.horno[n]) D.horno[n] = h.dish;
    else if (k === 'plancha' && !D.plancha[n]) D.plancha[n] = { t: h.t };
    else if (k === 'freidora' && !D.freidora[n]) D.freidora[n] = { t: h.t };
    else if (k === 'gaseosa' && !D.gaseosa[n]) D.gaseosa[n] = { t: h.t };
    else if (k === 'calentador' && !D.calentador[n]) D.calentador[n] = h.tipo;
    else if (k === 'tabla' && !D.tabla[n]) D.tabla[n] = { tipo: h.tipo, cortes: cortesTabla() };
  }
  sucio = true; dibujarMano();
}

// ---------- Entrada: clic-clic o arrastrar ----------
let apretado = null; // { x, y, agarroRecien, arrastra }
const objetivo = e => { const el = document.elementFromPoint(e.clientX, e.clientY); const d = el && el.closest('[data-t]'); return d ? d.dataset.t : null; };
function pista(clave, texto, ancla, seg = 4) { S.vistos = S.vistos || {}; if (S.vistos[clave]) return; S.vistos[clave] = 1; guardar(); D.pista = { texto, ancla, hasta: D.t + seg }; }
function nop(t) {
  if (t && t.startsWith('cliente:') && mano?.tipo === 'gaseosa') pista('ya-tomo', 'Ya tomó una. Es una gaseosa por cliente.', t, 3);
  else if (t && t.startsWith('cliente:') && mano) pista('mal-pedido', 'No es lo que pidió. Mirá su globo.', t, 3);
  if (t && t.startsWith('plato:') && mano && ENTEROS[mano.tipo]) pista('cortar', mano.tipo === 'lechuga_entera' ? 'Primero cortala en la Tabla.' : 'Primero cortalo en la Tabla.', 'tabla:0', 3); const el = document.querySelector(`[data-t="${t}"]`); if (el) { el.classList.remove('nop'); void el.offsetWidth; el.classList.add('nop'); } Son.tocar('no'); }

function alApretar(e) {
  if (e.button === 2) return;
  if (modo === 'inicioDia') { empezarDia(); return; }
  if (modo !== 'jugando') return;
  apretado = { x: e.clientX, y: e.clientY, agarroRecien: false, arrastra: false };
  if (!mano) {
    const t = objetivo(e);
    if (!t) return;
    const cosa = agarrar(t);
    if (cosa) { mano = cosa; apretado.agarroRecien = true; Son.tocar('agarrar'); sucio = true; moverMano(e); }
  }
}
function alMover(e) {
  if (mano) moverMano(e);
  if (apretado && apretado.agarroRecien && Math.hypot(e.clientX - apretado.x, e.clientY - apretado.y) > 12) apretado.arrastra = true;
}
// La acción se confirma al soltar el botón (WCAG 2.5.2)
function alSoltar(e) {
  if (modo !== 'jugando' || !apretado) { apretado = null; return; }
  const a = apretado; apretado = null;
  if (!mano) return;
  if (a.agarroRecien && !a.arrastra) return; // fue un clic: queda en la mano hasta el próximo clic
  const t = objetivo(e);
  if (!t) { cancelar(); return; }
  if (soltar(t)) { sucio = true; dibujarMano(); return; }
  nop(t);
  if (a.arrastra) cancelar();
}

// ---------- Ayudantes ----------
function ayudantes(dt) {
  if (tiene('parrillero')) D.plancha.forEach((s, i) => { if (!s && mano?.origen !== `plancha:${i}`) { D.plancha[i] = { t: 0 }; sucio = true; } });
  if (tiene('heladero') && recetaActiva('helado')) {
    D.clientes.forEach((c, ci) => c && !c.saliendo && c.pedido.forEach((p, ii) => {
      if (p.tipo === 'helado' && !p.hecho && !D.heladero.some(j => j.id === c.id && j.ii === ii)) D.heladero.push({ id: c.id, ii, t: 3 });
    }));
    D.heladero = D.heladero.filter(j => {
      j.t -= dt;
      const ci = D.clientes.findIndex(c => c && c.id === j.id);
      if (ci < 0 || D.clientes[ci].saliendo) return false;
      if (j.t <= 0) { entregar(ci, j.ii, '[data-t="maquina:0"]'); return false; }
      return true;
    });
  }
  if (tiene('mozo')) {
    D.mozoEspera -= dt;
    if (D.mozoEspera > 0) return;
    const fuentes = [];
    D.platos.forEach((d, i) => d && fuentes.push({ t: `plato:${i}`, cosa: { tipo: 'plato', dish: d }, sacar: () => D.platos[i] = null }));
    D.horno.forEach((d, i) => d && fuentes.push({ t: `horno:${i}`, cosa: { tipo: 'plato', dish: d }, sacar: () => D.horno[i] = null }));
    D.calentador.forEach((x, i) => x === 'papas' && fuentes.push({ t: `calentador:${i}`, cosa: { tipo: 'papas' }, sacar: () => D.calentador[i] = null }));
    D.freidora.forEach((s, i) => s && estadoFreidora(s.t) === 'cocida' && fuentes.push({ t: `freidora:${i}`, cosa: { tipo: 'papas' }, sacar: () => D.freidora[i] = null }));
    D.gaseosa.forEach((s, i) => {
      if (!s || estadoGaseosa(s.t) !== 'cocida' || D.mozoEspera > 0) return;
      const ci = D.clientes.map((c, j) => ({ c, j })).filter(x => x.c && !x.c.saliendo && !x.c.tomo && x.c.pac < 0.6).sort((a, b) => a.c.pac - b.c.pac)[0];
      if (ci) { volar(`[data-t="gaseosa:${i}"]`, `[data-t="cliente:${ci.j}"]`, { tipo: 'gaseosa' }); ci.c.tomo = true; ci.c.pac = 1; D.gaseosa[i] = null; D.mozoEspera = 1.2; sucio = true; }
    });
    if (D.mozoEspera > 0) return;
    for (const f of fuentes) {
      // primero al que tiene menos paciencia
      const orden = D.clientes.map((c, i) => ({ c, i })).filter(x => x.c && !x.c.saliendo).sort((a, b) => a.c.pac - b.c.pac);
      for (const { c, i } of orden) {
        const ii = c.pedido.findIndex(p => coincide(p, f.cosa));
        if (ii >= 0) { entregar(i, ii, `[data-t="${f.t}"]`); f.sacar(); D.mozoEspera = 1.2; sucio = true; return; }
      }
    }
  }
}

// ---------- Bucle ----------
let ultimo = performance.now();
function bucle(ahora) {
  const dt = Math.min(0.1, (ahora - ultimo) / 1000) * DBG.velocidad; ultimo = ahora;
  if (modo === 'jugando') paso(dt);
  Son.ambienteMusical(modo, D ? D.clientes.filter(c => c && !c.saliendo).length : 0, !!D && modo === 'jugando' && !D.fin && CFG.duracionDia - D.t <= 20);
  if (D && modo === 'jugando') efectosCocina(dt);
  if (D && (modo === 'jugando' || modo === 'pausa' || modo === 'inicioDia')) {
    if (sucio) { dibujarCocina(); sucio = false; }
    Fx.reaplicar();
    actualizarBarras();
    dibujarConsejo();
  }
  requestAnimationFrame(bucle);
}

function paso(dt) {
  if (DBG.reloj) D.t += dt;
  if (!D.fin && D.t >= CFG.duracionDia) { D.fin = true; $('#aviso').textContent = '¡Se terminó el día! Atendé a los que quedan.'; }
  if (!D.fin && DBG.llegada) { D.prox -= dt; if (D.prox <= 0) { llegaCliente(); D.prox = CFG.llegada(S.dia, D.t); } }

  D.clientes.forEach((c, i) => {
    if (!c || c.saliendo) return;
    if (DBG.paciencia) c.pac -= dt / c.total;
    if (c.pac <= 0) {
      c.pac = 0; c.saliendo = 'enojado'; D.perdidos++; const rachaAntes = D.racha; D.racha = 0; pista('se-fue', 'Se fue sin comer. No pagó.', 'cliente:' + i, 3); Son.tocar('enojo'); if (CFG.racha.some(([n]) => rachaAntes >= n)) Son.tocar('rachaCorta'); sucio = true;
      setTimeout(() => { if (D.clientes[i] === c) { D.clientes[i] = null; sucio = true; } }, 600);
    }
  });

  const avanzar = (arr, k, estado, v = 1) => arr.forEach((s, i) => { if (!s) return; const antes = estado(s.t); s.t += dt * v; const ahora = estado(s.t); if (antes !== ahora) { sucio = true; const sel = `[data-t="${k}:${i}"]`; if (ahora === 'quemada') { Son.tocar('quema'); Fx.chispas(sel, 12); Fx.humo(sel); if (k === 'gaseosa') pista('rebalso', 'Se rebalsó. Tiralo al Tacho.', k + ':' + i); else pista('quemado', 'Se quemó. Tirala al Tacho.', k + ':' + i); } else { Son.tocar('listo'); Fx.anillo(sel, '#3b8fe0'); Fx.estrellitas(sel, 3); } } });
  avanzar(D.plancha, "plancha", estadoPlancha, vel());
  avanzar(D.horno, "horno", estadoHorno, tiene('hornoR') ? 7 / 5 : 1);
  avanzar(D.gaseosa, "gaseosa", estadoGaseosa);
  // Si algo listo está por quemarse y hay lugar en el Calentador, se cuenta una vez
  if (D.calentador.some(x => !x)) {
    const ap = (arr, p) => arr.some(s => s && s.t >= p.coccion && p.quema - s.t < 3);
    if (!tiene('parrillero') && ap(D.plancha, { coccion: CFG.plancha.coccion, quema: CFG.plancha.quema })) pista('calentador', 'Pasala al Calentador. Ahí no se quema.', 'calentador:' + D.calentador.findIndex(x => !x));
    else if (ap(D.freidora, CFG.freidora)) pista('calentador', 'Pasalas al Calentador. Ahí no se queman.', 'calentador:' + D.calentador.findIndex(x => !x));
  }
  avanzar(D.freidora, "freidora", estadoFreidora);
  ayudantes(dt);

  if (D.fin && D.clientes.every(c => !c)) terminarDia();
}

// ---------- Dibujo de comidas ----------
function htmlCosa(c, clase = '') {
  const t = c.tipo;
  if (t === 'plato' || t === 'hamburguesa' || t === 'pizza') {
    const d = c.dish || c; // pedido o plato
    if (d.tipo === 'hamburguesa') return htmlBurger(d.capas, clase);
    const est = c.dish ? estadoHorno(d.t) : 'cocida';
    return htmlPizza(d.capas, est, clase);
  }
  return `<div class="it ${clase}">${img(IMGS[t] || t, 'ing')}</div>`;
}
const IMGS = { vaso: 'vaso_vacio', gaseosa: 'vaso_lleno', gaseosa_rebalsada: 'vaso_rebalsado' };
const img = (nombre, clase = '') => `<img class="${clase}" src="arte/${nombre}.png" draggable="false" alt="">`;
// Hamburguesa vista de costado: las capas se apilan con imágenes del mismo ancho
function htmlBurger(capas, clase) {
  const orden = ['lechuga', 'tomate', 'queso', 'carne'];
  const medio = orden.filter(x => capas.includes(x)).map(x => img('capa_' + x, 'capa capa-' + x)).join('');
  return `<div class="it burger ${clase}">${img('capa_pan_tapa', 'capa capa-tapa')}${medio}${img('capa_pan_base', 'capa capa-base')}</div>`;
}
// Pizza vista desde arriba: una imagen por combinación de ingredientes
function htmlPizza(capas, estado, clase) {
  const k = (capas.includes('salsa') ? 's' : '') + (capas.includes('queso') ? 'q' : '') + (capas.includes('pepperoni') ? 'p' : '');
  let nombre = k ? 'pizza_' + k : 'pizza_masa', filtro = '';
  if (estado === 'cocida') { if (k === 'sq' || k === 'sqp') nombre += '_cocida'; else filtro = 'horneada'; }
  if (estado === 'quemada') filtro = 'quemado';
  return `<div class="it ${clase}">${img(nombre, 'pizza-img ' + filtro)}</div>`;
}

// ---------- Dibujo de la cocina ----------
const marcaNuevo = () => '';
function dibujarCocina() {
  const guia = calcularGuia();
  const g = t => guia.includes(t) ? ' guia' : '';

  // Clientes
  $('#clientes').innerHTML = D.clientes.map((c, i) => {
    if (!c) return `<div class="cliente vacio" data-t="cliente:${i}"></div>`;
    const anim = c.saliendo ? (c.saliendo === 'feliz' ? ' se-va-feliz' : ' se-va-enojado') : (c.nuevo ? ' llega' : '');
    c.nuevo = false;
    const items = c.pedido.map(p => `<div class="pedido-item${p.hecho ? ' hecho' : ''}">${htmlCosa(p, c.pedido.length > 1 ? 'mini-chico' : 'mini')}</div>`).join('');
    const insignia = c.tipo === 'apurado' ? img('reloj_apurado', 'insignia') : c.tipo === 'importante' ? img('corona', 'insignia') : '';
    return `<div class="cliente${anim}${g('cliente:' + i)}" data-t="cliente:${i}">
      <div class="persona">${img(`cliente${c.cara}_normal`, "cara")}</div>${insignia}${c.tomo ? img('vaso_lleno', 'tomo') : ''}
      <div class="globo">${items}</div>
      <div class="barra"><i></i></div></div>`;
  }).join('');

  // Cajones de las recetas activas
  $('#fila-ingredientes').innerHTML = CAJONES.filter(c => recetaActiva(c.receta) && !['papas', 'helado', 'gaseosa'].includes(c.receta))
    .map(c => `<div class="cajon${g('cajon:' + c.id)}" data-t="cajon:${c.id}">${htmlCosa({ tipo: cajonDa(c.id) }, 'mini')}</div>`).join('');

  // Mesada: Tabla, platos y Tacho
  const lugar = (k, i, contenido, extra = '') => `<div class="lugar${g(k + ':' + i)}${extra}" data-t="${k}:${i}">${contenido}<div class="prog"><i data-prog="${k}:${i}"></i></div></div>`;
  let m = tiene('mozo') ? img('mozo', 'ayudante ayudante-mozo') : '';
  if (recetaActiva('tabla')) m += `<div class="estacion tablacorte"><h4>Tabla</h4><div class="lugares">${D.tabla.map((s, i) => {
    if (!s) return lugar('tabla', i, '');
    const listo = s.cortes >= cortesTabla();
    return lugar('tabla', i, htmlCosa({ tipo: listo ? s.tipo : s.tipo + (s.tipo === 'lechuga' ? '_entera' : '_entero') }, 'mini') + (listo ? '' : img('cuchillo', 'cuchillo')), listo ? ' listo' : '');
  }).join('')}</div></div>`;
  m += D.platos.map((d, i) => `<div class="plato${g('plato:' + i)}" data-t="plato:${i}">${d ? htmlCosa({ tipo: 'plato', dish: d }) : ''}</div>`).join('');
  m += `<div class="estacion calentador"><h4>Calentador</h4><div class="lugares">${D.calentador.map((x, i) => `<div class="lugar${g('calentador:' + i)}${x ? ' listo' : ''}" data-t="calentador:${i}">${x ? htmlCosa({ tipo: x }, 'mini') : ''}</div>`).join('')}</div></div>`;
  m += `<div class="estacion tacho"><h4>Tacho</h4><div class="lugares"><div class="lugar${g('tacho:0')}" data-t="tacho:0">${img("tacho")}</div></div></div>`;
  $('#fila-platos').innerHTML = m;

  // Estaciones
  let h = '';
  h += `<div class="estacion plancha"><h4>${tiene("parrillero") ? img("parrillero", "ayudante") : ""}Plancha</h4><div class="lugares">${D.plancha.map((s, i) => {
    if (!s) return lugar('plancha', i, '');
    const e = estadoPlancha(s.t);
    return lugar('plancha', i, htmlCosa({ tipo: { cruda: 'carne_cruda', cocida: 'carne', quemada: 'carne_quemada' }[e] }, 'mini'), e === 'cocida' ? ' listo' : e === 'quemada' ? ' quemada' : '');
  }).join('')}</div></div>`;
  if (recetaActiva('pizza')) h += `<div class="estacion horno"><h4>Horno</h4><div class="lugares">${D.horno.map((d, i) => {
    if (!d) return lugar('horno', i, '');
    const e = estadoHorno(d.t);
    return lugar('horno', i, htmlCosa({ tipo: 'plato', dish: d }, 'mini'), e === 'cocida' ? ' listo' : e === 'quemada' ? ' quemada' : '');
  }).join('')}</div></div>`;
  if (recetaActiva('papas')) h += `<div class="estacion freidora"><h4>Freidora</h4><div class="lugares">
    <div class="cajon cajon-est${g('cajon:papas')}" data-t="cajon:papas">${htmlCosa({ tipo: 'papas_crudas' }, 'mini')}</div>
    ${D.freidora.map((s, i) => {
      if (!s) return lugar('freidora', i, '');
      const e = estadoFreidora(s.t);
      return lugar('freidora', i, htmlCosa({ tipo: { cruda: 'papas_crudas', cocida: 'papas', quemada: 'papas_quemadas' }[e] }, 'mini'), e === 'cocida' ? ' listo' : e === 'quemada' ? ' quemada' : '');
    }).join('')}</div></div>`;
  if (recetaActiva('helado')) h += `<div class="estacion maquina"><h4>${tiene("heladero") ? img("heladero", "ayudante") : ""}Helado</h4><div class="lugares">
    <div class="cajon cajon-est${g('cajon:cucurucho')}" data-t="cajon:cucurucho">${htmlCosa({ tipo: 'cucurucho' }, 'mini')}</div>
    <div class="lugar${g('maquina:0')}" data-t="maquina:0">${img("maquina_helado")}</div></div></div>`;
  if (recetaActiva('gaseosa')) h += `<div class="estacion gaseosa"><h4>Gaseosa</h4><div class="lugares">
    <div class="cajon cajon-est${g('cajon:vaso')}" data-t="cajon:vaso">${htmlCosa({ tipo: 'vaso' }, 'mini')}</div>
    ${D.gaseosa.map((s, i) => {
      if (!s) return lugar('gaseosa', i, '');
      const e = estadoGaseosa(s.t);
      return lugar('gaseosa', i, htmlCosa({ tipo: { cruda: 'vaso', cocida: 'gaseosa', quemada: 'gaseosa_rebalsada' }[e] }, 'mini'), e === 'cocida' ? ' listo' : e === 'quemada' ? ' quemada' : '');
    }).join('')}</div></div>`;
  $('#fila-estaciones').innerHTML = h;
}

// Barras que cambian cada cuadro: paciencia, cocción, reloj y plata
function actualizarBarras() {
  D.clientes.forEach((c, i) => {
    if (!c) return;
    const el = document.querySelector(`[data-t="cliente:${i}"]`); if (!el) return;
    const bar = el.querySelector('.barra i'), cara = el.querySelector('.cara');
    if (bar) { bar.style.width = (c.pac * 100) + '%'; bar.style.background = c.pac > 0.6 ? '#3cb357' : c.pac > 0.3 ? '#f0b429' : '#e23b2e'; }
    el.classList.toggle('apura', !c.saliendo && c.pac <= 0.3);
    if (cara) { const m = c.saliendo === 'feliz' || (!c.saliendo && c.pac > 0.6) ? 'feliz' : c.pac > 0.3 ? 'normal' : 'enojado'; const src = `arte/cliente${c.cara}_${m}.png`; if (!cara.src.endsWith(src)) cara.src = src; }
  });
  const prog = (k, arr, p, val = s => s.t) => arr.forEach((s, i) => {
    const el = document.querySelector(`[data-prog="${k}:${i}"]`); if (!el) return;
    const lug = el.closest('.lugar');
    if (!s) { el.style.width = 0; return; }
    const t = val(s);
    if (t < p.coccion) { el.style.width = (t / p.coccion * 100) + '%'; el.style.background = '#f5c542'; lug.classList.remove('peligro'); }
    else if (k === 'plancha' && tiene('parrillero')) { el.style.width = '100%'; el.style.background = '#3cb357'; }
    else if (t < p.quema) { el.style.width = ((t - p.coccion) / (p.quema - p.coccion) * 100) + '%'; el.style.background = '#ff7a00'; lug.classList.toggle('peligro', p.quema - t < 3); }
    else { el.style.width = '100%'; el.style.background = '#222'; lug.classList.remove('peligro'); }
  });
  prog('plancha', D.plancha, { coccion: CFG.plancha.coccion, quema: CFG.plancha.quema }, s => s.t * 1); // t ya avanza con la velocidad
  prog('horno', D.horno, CFG.horno);
  prog('freidora', D.freidora, CFG.freidora);
  const ll = tiene('canilla') ? 2 : CFG.gaseosa.coccion;
  prog('gaseosa', D.gaseosa, { coccion: ll, quema: ll + CFG.gaseosa.quema - CFG.gaseosa.coccion });
  D.tabla.forEach((s, i) => { const el = document.querySelector(`[data-prog="tabla:${i}"]`); if (el) { el.style.width = s ? Math.min(100, s.cortes / cortesTabla() * 100) + '%' : 0; el.style.background = '#f5c542'; } });
  const hoy = Math.round(D.ventas + D.propinas - D.enVuelo), meta = CFG.meta(S.dia);
  const nE = estrellasDe(hoy), clE = nE + '';
  festejarEstrellas(nE);
  const est = $('#hud .estrellas'); if (est.dataset.n !== clE) { est.dataset.n = clE; est.innerHTML = [0, 1, 2].map(k => img(k < nE ? 'estrella_llena' : 'estrella_vacia', k < nE ? 'llena' : '')).join(''); }
  const rr = $('#hud-racha'), m = multRacha(), txt = m > 1 ? `Racha ×${String(m).replace('.', ',')}` : '';
  if (rr.textContent !== txt) { rr.textContent = txt; rr.classList.remove('sube'); void rr.offsetWidth; if (txt) rr.classList.add('sube'); }
  $('#hud .dia').textContent = `Día ${S.dia}`;
  $('#hud .reloj i').style.width = (Math.max(0, 1 - D.t / CFG.duracionDia) * 100) + '%';
  $('#hud .tiempo').classList.toggle('apuro', !D.fin && CFG.duracionDia - D.t <= 20);
  $('#hud .plata').innerHTML = `<span class="${hoy >= meta ? 'ok' : ''}">$${hoy}</span> / $${meta}${hoy >= meta ? ' ✔' : ''}`;
  $('#hud .meta i').style.width = Math.min(100, hoy / meta * 100) + '%';
}

// ---------- Efectos de la cocina (cada cuadro) ----------
// Vapor sobre lo listo, humo sobre lo quemado, tic-tac 2 s antes de quemarse, chisporroteo y burbujeo,
// aviso de los últimos 20 s y el pie que golpea del cliente impaciente.
function efectosCocina(dt) {
  const est = (arr, k, estado) => arr.forEach((s, i) => {
    if (!s) return;
    const e = estado(s.t), sel = `[data-t="${k}:${i}"]`;
    if (e === 'cocida' && Math.random() < dt * 4) Fx.vapor(sel);
    if (e === 'quemada' && Math.random() < dt * 5) Fx.humo(sel);
  });
  est(D.plancha, 'plancha', estadoPlancha); est(D.horno, 'horno', estadoHorno); est(D.freidora, 'freidora', estadoFreidora);
  // tic-tac: cuando algo está a 2 s o menos de quemarse (el lugar ya titila en naranja)
  const porQuemar = (arr, p, v = 1) => arr.some(s => s && s.t >= p.coccion && (p.quema - s.t) / v <= 2);
  const peligro = (!tiene('parrillero') && porQuemar(D.plancha, CFG.plancha, vel())) || porQuemar(D.horno, CFG.horno, tiene('hornoR') ? 7 / 5 : 1) || porQuemar(D.freidora, CFG.freidora);
  if (DBG.quema && peligro) { D.ticT -= dt; if (D.ticT <= 0) { Son.tocar('tic'); D.ticT = 0.5; } } else D.ticT = 0;
  Son.loop('plancha', D.plancha.filter(s => s && estadoPlancha(s.t) !== 'quemada').length);
  Son.loop('freidora', D.freidora.filter(s => s && estadoFreidora(s.t) !== 'quemada').length);
  if (!D.avisoFinal && !D.fin && CFG.duracionDia - D.t <= 20) { D.avisoFinal = true; Son.tocar('quedan20'); Fx.animar('#hud .tiempo', 'pop'); }
  D.clientes.forEach(c => {
    if (!c || c.saliendo) return;
    if (c.pac <= 0.3 && !D.impacientes[c.id]) { D.impacientes[c.id] = 1; Son.tocar('impaciente'); }
  });
}
// Cada estrella nueva del Día se festeja cuando llega la plata; la primera es la Meta (confeti y fanfarria, sin pausar).
function festejarEstrellas(n) {
  if (n <= D.estrVistas) { D.estrVistas = Math.min(D.estrVistas, n); return; }
  D.estrVistas = n;
  setTimeout(() => {
    const img = document.querySelectorAll('#hud .estrellas img')[n - 1];
    Fx.estrellitas(img, 8);
    if (n === 1) { Son.tocar('meta'); Fx.confeti('#hud .dinero', 70); Son.tocar('confeti'); }
    else Son.tocar('estrella', Son.semi((n - 1) * 3));
  }, 30);
}

// Estrellas del día: 1 con la Meta, 2 y 3 con más plata (Overcooked, ver INVESTIGACION.md)
const umbrales = () => CFG.estrellas.map(f => Math.round(CFG.meta(S.dia) * f));
const estrellasDe = plata => umbrales().filter(u => plata >= u).length;

// ---------- Guía: marca lo próximo que hay que tocar en la receta nueva ----------
function calcularGuia() { const r = pasoGuia(); return r ? r.t : []; }
// Devuelve { t: [objetivos a marcar], texto } para el próximo paso de la receta nueva.
// Textos: máximo 8 palabras, verbo primero, un paso por vez (ver INVESTIGACION.md, tutorial).
const ART = { vaso: 'un vaso', pan: 'el pan', carne: 'la carne', lechuga: 'la lechuga', tomate: 'el tomate', queso: 'el queso', masa: 'la masa', salsa: 'la salsa', pepperoni: 'el pepperoni', papas: 'las papas', cucurucho: 'un cucurucho' };
function pasoGuia() {
  if (!D || modo !== 'jugando' || !DBG.guia) return null;
  const tg = guiaTabla(); if (tg) return tg;
  if (D.nueva === 'gaseosa' && !D.guiaHecha) return guiaGaseosa();
  if (!D.nueva || D.guiaHecha || D.nueva === 'gaseosa') return null;
  const ci = D.clientes.findIndex(c => c && !c.saliendo && c.pedido.some(p => !p.hecho && p.tipo === D.nueva));
  if (ci < 0) return null;
  const item = D.clientes[ci].pedido.find(p => !p.hecho && p.tipo === D.nueva);
  const cli = 'cliente:' + ci, h = mano, primera = S.dia === 1;
  const P = (t, texto, ancla) => ({ t: [].concat(t), texto, ancla });
const ocupado = (arr, k) => k + ':' + Math.max(0, arr.findIndex(Boolean));
  const agarrar = x => P('cajon:' + x, primera && x === 'pan' ? 'Hacé clic en el pan para agarrarlo.' : `Agarrá ${ART[x]}.`);
  const libres = (arr, k) => arr.map((s, i) => !s ? k + ':' + i : null).filter(Boolean);
  const platoCon = f => D.platos.findIndex(d => d && f(d));
  const platoLibre = () => 'plato:' + Math.max(0, D.platos.findIndex(d => !d));
  const alCliente = P(cli, 'Llevá el pedido al cliente.');
  if (item.tipo === 'helado') {
    if (h?.tipo === 'helado') return alCliente;
    if (h?.tipo === 'cucurucho') return P('maquina:0', 'Llevá el cucurucho a la máquina.');
    return agarrar('cucurucho');
  }
  if (item.tipo === 'papas') {
    if (h?.tipo === 'papas') return alCliente;
    if (h?.tipo === 'papas_crudas') return P(libres(D.freidora, 'freidora'), 'Ponelas en la Freidora.');
    if (!h && D.calentador.includes('papas')) return P('calentador:' + D.calentador.indexOf('papas'), 'Agarrá las papas del Calentador.');
    const lista = D.freidora.findIndex(s => s && estadoFreidora(s.t) === 'cocida');
    if (lista >= 0) return P('freidora:' + lista, 'Listas. Sacalas de la Freidora.');
    if (D.freidora.some(Boolean)) return P([], 'Esperá a que la barra se llene.', ocupado(D.freidora, 'freidora'));
    return agarrar('papas');
  }
  if (item.tipo === 'hamburguesa') {
    if (h?.tipo === 'plato' && h.dish.tipo === 'hamburguesa') return mismas(h.dish.capas, item.capas) ? alCliente : P('tacho:0', 'No es lo que pidió. Tirala al Tacho.');
    const pi = platoCon(d => d.tipo === 'hamburguesa');
    if (h?.tipo === 'pan') return P(platoLibre(), 'Hacé clic en un plato para dejarlo.');
    if (pi < 0) return h ? null : agarrar('pan');
    const d = D.platos[pi], falta = item.capas.filter(x => !d.capas.includes(x));
    if (!falta.length) return P('plato:' + pi, 'Lista. Agarrá el plato.');
    if (h && falta.includes(h.tipo)) return P('plato:' + pi, h.tipo === 'carne' ? 'Ponela sobre el pan.' : `Poné ${ART[h.tipo]} en el plato.`);
    if (h?.tipo === 'carne_cruda') return P(libres(D.plancha, 'plancha'), 'Ponela en la Plancha.');
    if (h) return null;
    if (falta.includes('carne')) {
      const cal = D.calentador.indexOf('carne');
      if (cal >= 0) return P('calentador:' + cal, 'Agarrá la carne del Calentador.');
      const lista = D.plancha.findIndex(s => s && estadoPlancha(s.t) === 'cocida');
      if (lista >= 0) return P('plancha:' + lista, 'Lista. Sacala de la Plancha.');
      if (!D.plancha.some(Boolean)) return agarrar('carne');
      const otro = falta.find(x => x !== 'carne');
      return otro ? P('cajon:' + otro, `Mientras se cocina, agarrá ${ART[otro]}.`) : P([], 'Esperá a que la barra se llene.', ocupado(D.plancha, 'plancha'));
    }
    return agarrar(falta[0]);
  }
  if (item.tipo === 'pizza') {
    if (h?.tipo === 'plato' && h.dish.tipo === 'pizza') {
      const e = estadoHorno(h.dish.t);
      if (e === 'cocida') return alCliente;
      if (e === 'cruda' && mismas(h.dish.capas, item.capas)) return P(libres(D.horno, 'horno'), 'Metela en el Horno.');
      return null;
    }
    const hi = D.horno.findIndex(d => d && estadoHorno(d.t) !== 'cruda');
    if (hi >= 0) return P('horno:' + hi, 'Lista. Sacala del Horno.');
    if (D.horno.some(Boolean)) return P([], 'Esperá a que la barra se llene.', ocupado(D.horno, 'horno'));
    if (h?.tipo === 'masa') return P(platoLibre(), 'Dejala en un plato.');
    const pi = platoCon(d => d.tipo === 'pizza');
    if (pi < 0) return h ? null : agarrar('masa');
    const falta = item.capas.filter(x => !D.platos[pi].capas.includes(x));
    if (!falta.length) return P('plato:' + pi, 'Lista. Agarrá el plato.');
    if (h && falta.includes(h.tipo)) return P('plato:' + pi, `Poné ${ART[h.tipo]} en la pizza.`);
    return h ? null : agarrar(falta[0]);
  }
  return null;
}

// La Tabla se enseña cuando la usás por primera vez, el día que aparece
function guiaTabla() {
  const dia = NOVEDADES.find(n => n.id === 'tabla').desde;
  if (S.dia !== dia || D.tablaHecha) return null;
  const P = (t, texto, ancla) => ({ t: [].concat(t), texto, ancla });
  const s = D.tabla[0];
  if (mano && ENTEROS[mano.tipo]) return s ? null : P('tabla:0', mano.tipo === 'lechuga_entera' ? 'Ponela en la Tabla para cortarla.' : 'Ponelo en la Tabla para cortarlo.');
  if (s && s.cortes < cortesTabla()) return P('tabla:0', s.cortes === 0 ? `Hacé clic en la Tabla ${cortesTabla()} veces.` : cortesTabla() - s.cortes === 1 ? 'Un clic más.' : `${cortesTabla() - s.cortes} clics más.`);
  if (s) return P('tabla:0', s.tipo === 'lechuga' ? 'Cortada. Agarrala.' : 'Cortado. Agarralo.');
  if (mano && (mano.tipo === 'lechuga' || mano.tipo === 'tomate')) { D.tablaHecha = true; return null; }
  return null;
}
// La Gaseosa no se pide: se regala para llenar la paciencia
function guiaGaseosa() {
  const P = (t, texto, ancla) => ({ t: [].concat(t), texto, ancla });
  const ci = D.clientes.map((c, i) => ({ c, i })).filter(x => x.c && !x.c.saliendo && !x.c.tomo).sort((a, b) => a.c.pac - b.c.pac)[0];
  if (mano?.tipo === 'gaseosa') return ci ? P('cliente:' + ci.i, 'Dásela a un cliente: le llena la paciencia.') : null;
  if (mano?.tipo === 'vaso') return P('gaseosa:0', 'Ponelo en la máquina de Gaseosa.');
  if (mano) return null;
  const s = D.gaseosa[0];
  if (s && estadoGaseosa(s.t) === 'cocida') return P('gaseosa:0', 'Llena. Sacala antes de que rebalse.');
  if (s) return null;
  return ci && ci.c.pac < 0.85 ? P('cajon:vaso', 'Agarrá un vaso.') : null;
}

// ---------- Consejo: un globo corto que señala el próximo paso ----------
// Informa, no es botón: placa plana, sin borde de botón, sin sombra y sin cursor (regla de Lutte e INVESTIGACION.md).
let consejoTexto = '';
function dibujarConsejo() {
  const el = $('#consejo');
  let c = null;
  if (modo === 'jugando' && D) {
    if (D.pista && D.t < D.pista.hasta) c = D.pista;
    else { D.pista = null; const g = pasoGuia(); if (g) c = { texto: g.texto, ancla: g.ancla || g.t[0] }; }
  }
  if (!c || !c.texto) { el.style.display = 'none'; consejoTexto = ''; return; }
  if (consejoTexto !== c.texto) { el.textContent = c.texto; consejoTexto = c.texto; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; }
  el.style.display = 'block';
  const a = c.ancla && (document.querySelector('[data-t="' + c.ancla + '"]') || document.getElementById(c.ancla));
  const b = $('#escenario').getBoundingClientRect(), s = b.width / 1600;
  let x = 990, y = 300, abajo = false;
  if (a) {
    const r = a.getBoundingClientRect();
    x = (r.left - b.left + r.width / 2) / s;
    const arriba = (r.top - b.top) / s, piso = (r.bottom - b.top) / s;
    if (arriba > 230) y = arriba - 18; else { y = piso + 18; abajo = true; }
  }
  const w = el.offsetWidth;
  // Para los clientes, el globo va a la derecha de la tarjeta, así no tapa el pedido del cliente de abajo
  if (a && c.ancla.startsWith('cliente')) {
    const r = a.getBoundingClientRect();
    el.classList.remove('abajo'); el.classList.add('derecha');
    el.style.left = ((r.right - b.left) / s + 22) + 'px';
    el.style.top = ((r.top - b.top + r.height / 2) / s - el.offsetHeight / 2) + 'px';
    return;
  }
  el.classList.remove('derecha');
  const xi = Math.max(10, Math.min(1590 - w, x - w / 2));
  el.style.left = xi + 'px';
  el.style.top = (abajo ? y : y - el.offsetHeight) + 'px';
  el.classList.toggle('abajo', abajo);
  el.style.setProperty('--flecha', (x - xi) + 'px');
}

// ---------- Efectos visuales ----------
let escala = 1;
function moverMano(e) { const m = $('#mano'); m.style.left = e.clientX + 'px'; m.style.top = e.clientY + 'px'; dibujarMano(); }
let manoDibujada = null;
function dibujarMano() {
  const m = $('#mano'), clave = mano ? JSON.stringify([mano.tipo, mano.dish]) : '';
  m.style.transform = `scale(${escala})`;
  if (clave === manoDibujada) return;
  manoDibujada = clave;
  m.innerHTML = mano ? `<div>${htmlCosa(mano)}</div>` : '';
}
function volar(desdeSel, haciaSel, cosa, alLlegar) {
  Fx.arco(desdeSel, haciaSel, htmlCosa(cosa.tipo === 'plato' || cosa.capas ? cosa : { tipo: cosa.tipo }, 'mini'), alLlegar);
}
function flotante(sel, texto) {
  const el = document.querySelector(sel); if (!el) return;
  const f = document.createElement('div'); f.className = 'flotante'; f.textContent = texto;
  f.style.left = '150px'; f.style.top = (el.offsetTop + 40) + 'px';
  $('#escenario').appendChild(f); setTimeout(() => f.remove(), 1000);
}

// ---------- Pantallas ----------
function capa(html) { const c = $('#capa'); if (html) Son.tocar('panel'); c.innerHTML = html; c.classList.toggle('visible', !!html); }

function pantallaTitulo() {
  modo = 'titulo'; $('#hud').style.visibility = 'hidden';
  const hayPartida = S.dia > 1 || S.plata > 0;
  capa(`<div class="panel"><img class="logo" src="arte/logo.png" alt="Cocina Rápida" draggable="false">
    ${hayPartida ? `<button class="btn" id="b-seguir">Seguir (día ${S.dia})</button><br><button class="btn sec" id="b-nueva">Partida nueva</button>`
                 : `<button class="btn" id="b-jugar">JUGAR</button>`}</div>`);
  const ir = () => { Son.iniciar(); prepararDia(); };
  $('#b-jugar')?.addEventListener('click', ir);
  $('#b-seguir')?.addEventListener('click', ir);
  $('#b-nueva')?.addEventListener('click', () => { S = nuevaPartida(); guardar(); ir(); });
}

function prepararDia() {
  nuevoDia(); modo = 'inicioDia'; $('#hud').style.visibility = 'visible'; $('#aviso').textContent = '';
  const nueva = MENU.find(m => m.desde === S.dia), novedad = NOVEDADES.find(n => n.desde === S.dia);
  const muestra = nueva && { hamburguesa: { tipo: 'hamburguesa', capas: ['pan', 'carne', 'lechuga', 'tomate', 'queso'] }, pizza: { tipo: 'pizza', capas: ['masa', 'salsa', 'queso', 'pepperoni'] }, helado: { tipo: 'helado' }, papas: { tipo: 'papas' } }[nueva.id];
  capa(`<div class="panel"><h2>Día ${S.dia}</h2>
    <p class="grande">Meta: $${CFG.meta(S.dia)}</p>
    ${nueva ? `<div class="nuevo-menu">${htmlCosa(muestra)}<p class="grande">Nuevo en el menú: ${nueva.nombre}</p></div>` : ''}
    ${novedad ? `<div class="nuevo-menu">${img(novedad.img, 'novedad')}<p class="grande">${novedad.titulo}</p></div>` : ''}
    <p class="empezar">Hacé clic para empezar</p></div>`);
  sucio = true;
}
function empezarDia() { Son.iniciar(); capa(''); modo = 'jugando'; sucio = true; }

function pausar() {
  if (modo !== 'jugando') return;
  cancelar(); modo = 'pausa';
  capa(`<div class="panel"><h2>Pausa</h2>
    <div class="ajuste">🎵 Música <input type="range" id="v-musica" min="0" max="1" step="0.05" value="${S.vol.musica}"></div>
    <div class="ajuste">🔊 Efectos <input type="range" id="v-efectos" min="0" max="1" step="0.05" value="${S.vol.efectos}"></div>
    <div class="ajuste">Menos movimiento <button class="btn sec chico" id="b-mov">${S.menosMov ? 'Sí' : 'No'}</button></div>
    <button class="btn" id="b-volver">Seguir</button><button class="btn sec" id="b-reiniciar">Reiniciar día</button></div>`);
  $('#b-mov').onclick = () => { S.menosMov = !S.menosMov; guardar(); $('#b-mov').textContent = S.menosMov ? 'Sí' : 'No'; document.body.classList.toggle('menos-mov', !!S.menosMov); };
  $('#v-musica').oninput = e => { S.vol.musica = +e.target.value; Son.volumen(); guardar(); };
  $('#v-efectos').oninput = e => { S.vol.efectos = +e.target.value; Son.volumen(); guardar(); Son.tocar('agarrar'); };
  $('#b-volver').onclick = () => { capa(''); modo = 'jugando'; };
  $('#b-reiniciar').onclick = () => prepararDia();
}

function terminarDia() {
  modo = 'resumen'; cancelar();
  const total = D.ventas + D.propinas, meta = CFG.meta(S.dia), ok = total >= meta;
  const u = umbrales(), nE = estrellasDe(total);
  S.estrellas = S.estrellas || {}; S.estrellas[S.dia] = Math.max(S.estrellas[S.dia] || 0, nE);
  S.plata += total;
  const dia = S.dia;
  if (ok) S.dia++;
  guardar();
  capa(`<div class="panel"><h2>Día ${dia} cerrado</h2>
    <div class="estrellas-cierre">${u.map((v, k) => `<div style="animation-delay:${0.25 + k * 0.3}s" class="${k < nE ? 'gana' : ''}">${img(k < nE ? 'estrella_llena' : 'estrella_vacia')}<span>$${v}</span></div>`).join('')}</div>
    <table class="tabla">
      <tr><td>Clientes atendidos</td><td>${D.atendidos}</td></tr>
      <tr><td>Se fueron sin comer</td><td>${D.perdidos}</td></tr>
      <tr><td>Ventas</td><td>$${D.ventas}</td></tr>
      <tr><td>Propinas</td><td>$${D.propinas}</td></tr>
      <tr><td>Mejor racha</td><td>${D.mejorRacha}</td></tr>
      <tr class="total"><td>Total del día</td><td>$${total}</td></tr>

    </table>
    <p class="grande">${ok ? '¡Meta cumplida!' : `No llegaste a la meta. Repetís el día ${dia}.`}</p>
    <button class="btn" id="b-tienda">Tienda</button></div>`);
  Son.callarLoops(); Son.stinger(ok ? 'finOk' : 'finNo');
  // Las estrellas caen de a una (cada una más aguda) y el total cuenta hasta el final. Un clic lo termina todo.
  const fila = $('.tabla .total td:last-child'), timers = [];
  let terminado = false;
  const terminar = () => { if (terminado) return; terminado = true; timers.forEach(clearTimeout); fila.textContent = '$' + total; };
  u.forEach((v, k) => { if (k < nE) timers.push(setTimeout(() => { Son.tocar('estrella', Son.semi(k * 3)); Fx.estrellitas(document.querySelectorAll('.estrellas-cierre > div')[k], 8); if (k === nE - 1 && ok) Fx.confeti(null, 90); }, (0.25 + k * 0.3) * 1000 + 250)); });
  if (!Fx.menosMov() && total > 0) {
    fila.textContent = '$0';
    const pasos = 20;
    for (let i = 1; i <= pasos; i++) timers.push(setTimeout(() => { fila.textContent = '$' + Math.round(total * i / pasos); if (i % 2) Son.tocar('contar', 1 + i / pasos); if (i === pasos) terminado = true; }, 400 + i * 35));
  }
  $('#capa .panel').addEventListener('pointerdown', terminar);
  $('#b-tienda').onclick = pantallaTienda;
}

function pantallaTienda() {
  modo = 'tienda';
  const lista = TIENDA.filter(p => recetaActiva(p.receta));
  capa(`<div class="panel"><h2>Tienda</h2><p class="grande">Tenés $${S.plata}</p>
    <div class="tienda">${lista.map(p => {
      const ya = tiene(p.id);
      return `<div class="producto${ya ? ' comprado' : ''}"><div class="ico">${img(p.ico)}</div><b>${p.nombre}</b><span>${p.texto}</span>
        ${ya ? '<button class="btn" disabled>Comprado</button>' : `<button class="btn" data-comprar="${p.id}" ${S.plata < p.precio ? 'disabled' : ''}>Comprar $${p.precio}</button>`}</div>`;
    }).join('')}</div>
    <button class="btn" id="b-dia">Empezar día ${S.dia}</button></div>`);
  document.querySelectorAll('[data-comprar]').forEach(b => b.onclick = () => {
    const p = TIENDA.find(x => x.id === b.dataset.comprar);
    if (S.plata < p.precio) return;
    S.plata -= p.precio; S.mejoras[p.id] = true; guardar(); Son.tocar('compra'); const r = b.closest('.producto'); const rc = r && r.getBoundingClientRect(); pantallaTienda(); if (rc) { const o = document.createElement('div'); o.style.cssText = `position:fixed;left:${rc.left}px;top:${rc.top}px;width:${rc.width}px;height:${rc.height}px;pointer-events:none`; document.body.appendChild(o); Fx.estrellitas(o, 10); Fx.confeti(o, 24); setTimeout(() => o.remove(), 50); }
  });
  $('#b-dia').onclick = prepararDia;
}

// ---------- Arranque ----------
function ajustar() {
  const ancho = innerWidth - DBG.margen;
  escala = Math.min(ancho / 1600, innerHeight / 900);
  $('#escenario').style.left = ancho / 2 + 'px';
  $('#escenario').style.transform = `translate(-50%, -50%) scale(${escala})`;
}
addEventListener('resize', ajustar);
document.addEventListener('pointerdown', alApretar);
document.addEventListener('pointermove', alMover);
document.addEventListener('pointerup', alSoltar);
document.addEventListener('contextmenu', e => { e.preventDefault(); if (modo === 'jugando') cancelar(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') modo === 'pausa' ? $('#b-volver').click() : pausar(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pausar(); });
$('#b-pausa').addEventListener('click', pausar);
ajustar();
document.body.classList.toggle('menos-mov', !!S.menosMov);
pantallaTitulo();
requestAnimationFrame(bucle);

// Atajos para probar desde la consola
window.prueba = { plata: n => { S.plata += n; guardar(); }, dia: n => { S.dia = n; guardar(); }, terminar: () => { D.t = CFG.duracionDia; D.clientes = [null, null, null, null]; } };
