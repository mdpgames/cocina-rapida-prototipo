'use strict';
// Prototipo de juego de cocina y servicio. Todo en un solo archivo para iterar rápido.
// Ver documentos/GDD.md para las reglas y documentos/GLOSARIO.md para los nombres.

const $ = s => document.querySelector(s);
const azar = (a, b) => a + Math.random() * (b - a);
const elegir = arr => arr[Math.floor(Math.random() * arr.length)];

// ---------- Configuración (balance: todo lo que se toca seguido está acá) ----------
const CFG = {
  duracionDia: 120,                              // segundos de cada día
  // Plata que hay que juntar en el Día: +$25 por Día hasta el 8, +$10 hasta el 22 y +$5 después (Días sin fin: la Meta se aplana), por la carga del Día
  meta: d => Math.round(plataPosible(d) * CFG.estrellas[0]), // la Meta es la primera estrella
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
  cortes: 3,                                     // clics en la Tabla para cortar (2 con Cuchillo afilado). Con minijuegos son las líneas del minijuego, +1
  // Minijuegos (PLAN-MINIJUEGOS.md): con la ventana abierta la cocina se pausa
  mini: { tiempo: 5, perfecto: 2.5, fallos: 1, ayuda: 2, verNota: 1, banda: 40,
          propina: { perfecto: 1.5, bien: 1, mal: 0.75 } }, // Propina por nota; con Mal el plato sale igual
  racha: [[6, 2], [3, 1.5]],                     // [clientes seguidos, multiplicador de la Propina]
  estrellas: [0.5, 0.7, 0.85],                   // parte de la plata posible del Día que pide cada estrella (la 1.ª es la Meta)
  posible: { paciencia: 0.7, corte: 10, vueltas: 30 },
  mozoArmando: 3,                                // segundos sin tocar un plato a medio armar antes de que el Mozo se lo lleve // plata posible: cada cliente atendido con 70 % de paciencia; los que llegan en los últimos 10 s no cuentan
  apurado: { paciencia: 0.6, propina: 2 },       // cliente apurado: espera menos, deja más Propina
  importante: { pago: 2 },                       // cliente importante: paga el doble
  probTipo: { apurado: 0.2, importante: 0.1 },
  propinaMax: 0.5,                               // propina = precio × 0.5 × paciencia que queda
  precios: { hamburguesa: 6, extra: 1, helado: 4, papas: 4, pizza: 10, pepperoni: 2, pancho: 5, licuado: 6 },
  // ---- Plan de nivelación (fases 2 a 6, 14/12/2026). Reglas y fuentes en documentos/INVESTIGACION.md ----
  punto: { jugosa: 4 },                          // la carne cocida es jugosa sus primeros 4 s; después, bien cocida hasta quemarse
  salchicha: { coccion: 5, quema: 13 },
  licuadora: 3,                                  // clics para licuar
  combo: 5,                                      // extra si un cliente que pidió hamburguesa y papas también tomó Gaseosa
  fuego: { tras: 5, clics: 3 },                  // lo quemado que queda 5 s en su estación se prende fuego; 3 clics con el Matafuego
  lavar: 2,                                      // clics en la Pileta para lavar un plato
  fila: { lugares: 3, espera: 25 },              // clientes que esperan en la puerta y segundos que aguantan ahí
  tranquilo: { paciencia: 1.6, propina: 0.5 },
  familia: { items: 3 },
  critico: { propina: 1.5, dias: 3 },            // si le gusta: Propina ×1,5 durante 3 Días
  ayudante: { heladero: [3, 2, 1.5], mozo: [1.2, 0.96, 0.6], lavaplatos: [4, 3, 2], parrillero: [1, 1.15, 1.3] }, // por nivel
  semana: 7,                                     // cada 7 Días: Día de fiesta, Sueldo y lugar nuevo
  carga: { fiesta: 1.25, despuesFiesta: 0.8, novedad: 0.9 }, // divide la espera entre clientes y multiplica la Meta

  sueldo: s => 40 + 30 * s,                      // plata al terminar la Semana s
  premioEstrella: [10, 15, 25],                  // plata la primera vez que ganás cada estrella de un Día
  eventos: { horaPico: 30, horaPicoLlegada: 0.4, luzAviso: 5, luzDura: 12, lluviaTanda: 3, prob: 0.35 },
  regaloHoras: 8,                                // si volvés después de 8 h, la primera Propina vale el doble
  sinApuroExtra: 60,                             // Opciones > Sin apuro: 60 s más por Día y los clientes no se van
  ayudaDinamica: { derrotas: 2, paciencia: 1.25, llegada: 1.2, ofrecerSinApuro: 3 },
  mano: 5,                                       // segundos sin hacer nada con un pedido sin empezar: aparece la mano
};

// Interruptores del modo debug (debug.js: pestaña DEBUG siempre a mano; ?debug la abre al arrancar). Si no se tocan, no cambian el juego.
const DBG = { velocidad: 1, reloj: true, llegada: true, paciencia: true, quema: true, guia: true, minijuegos: true, margen: 0 };

// Recetas y el día en que aparecen
const MENU = [
  { id: 'hamburguesa', desde: 1, nombre: 'Hamburguesa' },
  { id: 'helado',      desde: 2, nombre: 'Helado', img: 'helado' },
  { id: 'papas',       desde: 3, nombre: 'Papas fritas', img: 'papas' },
  { id: 'pizza',       desde: 4, nombre: 'Pizza', img: 'pizza_sqp_cocida' },
  { id: 'pancho',      desde: 15, nombre: 'Pancho', img: 'pancho' },
  { id: 'licuado',     desde: 36, nombre: 'Licuado', img: 'licuado' },
];
// Lo nuevo que no es receta: una novedad por día. Hasta el Día 6, una por Día; después, cada 2 Días con un Día de práctica
// en el medio, y nunca el Día de fiesta (ver INVESTIGACION.md, 14/12/2026). `evento`: pasa ese Día y después a veces.
const NOVEDADES = [
  { id: 'gaseosa',    desde: 5,  titulo: 'Nuevo: la Gaseosa', img: 'vaso_lleno', chef: 'La Gaseosa no se pide: se regala. Le llena la paciencia al cliente.' },
  { id: 'tabla',      desde: 6,  titulo: 'Nuevo: la Tabla', img: 'tabla', chef: 'Ahora la lechuga y el tomate vienen enteros. Cortalos en la Tabla.' },
  { id: 'apurado',    desde: 8,  titulo: 'Nuevo: cliente apurado', img: 'reloj_apurado', chef: 'El cliente apurado espera menos, pero deja doble Propina.' },
  { id: 'importante', desde: 10, titulo: 'Nuevo: cliente importante', img: 'corona', chef: 'El cliente importante paga el doble. Atendelo primero.' },
  { id: 'punto',      desde: 12, titulo: 'Nuevo: el punto de la carne', img: 'carne', chef: 'Algunos piden la carne jugosa y otros bien cocida. Mirá el color de la barra.' },
  { id: 'combo',      desde: 17, titulo: 'Nuevo: el Combo', img: 'bolsa_combo', chef: 'Hamburguesa, papas y una Gaseosa al mismo cliente: Combo, $5 más.' },
  { id: 'fila',       desde: 19, titulo: 'Nuevo: la fila en la puerta', img: 'reloj_apurado', chef: 'Si el mostrador está lleno, esperan en la puerta. No aguantan mucho.' },
  { id: 'sucios',     desde: 22, titulo: 'Nuevo: los platos sucios', img: 'plato_sucio', chef: 'Los platos vuelven sucios. Lavalos en la Pileta con 2 clics.' },
  { id: 'tranquilo',  desde: 24, titulo: 'Nuevo: cliente tranquilo', img: 'taza', chef: 'El cliente tranquilo espera mucho, pero deja poca Propina.' },
  { id: 'horaPico',   desde: 26, titulo: 'Nuevo: la hora pico', img: 'reloj_apurado', evento: true, chef: 'Hoy hay hora pico: durante 30 segundos llega el doble de gente.' },
  { id: 'fuego',      desde: 29, titulo: 'Nuevo: el fuego', img: 'fuego', chef: 'Si dejás algo quemado en el fuego, se prende. Apagalo con el Matafuego.' },
  { id: 'familia',    desde: 31, titulo: 'Nuevo: la familia', img: 'cliente3_feliz', chef: 'La familia ocupa 2 lugares y pide 3 cosas. Se va junta.' },
  { id: 'lluvia',     desde: 33, titulo: 'Nuevo: Día de lluvia', img: 'taza', evento: true, chef: 'Hoy llueve: la gente llega de a 3 juntos y después nada por un rato.' },
  { id: 'critico',    desde: 38, titulo: 'Nuevo: el crítico', img: 'libreta', chef: 'Viene un crítico. Si lo atendés rápido, la Propina vale más por 3 Días.' },
  { id: 'luz',        desde: 40, titulo: 'Nuevo: corte de luz', img: 'ico_reloj', evento: true, chef: 'Hoy se corta la luz un rato. Te aviso 5 segundos antes: nada cocina.' },
];
// Lugares: cambia cada Semana (7 Días) y después vuelve a empezar. `tono`: semitonos de la música.
const LUGARES = [
  { id: 'carrito',  nombre: 'el Carrito',   filtro: 'saturate(1)',                         mostrador: '#b5855a', tono: 0 },
  { id: 'cantina',  nombre: 'la Cantina',   filtro: 'hue-rotate(-25deg) saturate(1.2)', mostrador: '#9a5b3c', tono: 2 },
  { id: 'shopping', nombre: 'el Shopping',  filtro: 'hue-rotate(160deg) saturate(.8)',  mostrador: '#6f8fa8', tono: 4 },
  { id: 'estadio',  nombre: 'el Estadio',   filtro: 'hue-rotate(70deg) saturate(1.1)',  mostrador: '#5f8a4e', tono: 5 },
  { id: 'ruta',     nombre: 'la Parada de la ruta', filtro: 'sepia(.5) saturate(1.3)',  mostrador: '#a6793f', tono: 7 },
  { id: 'gran',     nombre: 'el Gran local', filtro: 'hue-rotate(250deg) saturate(.9)', mostrador: '#7c5f9a', tono: 9 },
];
const aLugar = l => l.nombre.startsWith('el ') ? 'al ' + l.nombre.slice(3) : 'a ' + l.nombre; // "a el Shopping" → "al Shopping"
const semanaDe = d => Math.floor((d - 1) / CFG.semana);          // 0, 1, 2...
const lugarDe = d => LUGARES[semanaDe(d) % LUGARES.length];
const esFiesta = d => d % CFG.semana === 0;
const novedadDe = d => NOVEDADES.find(n => n.desde === d) || MENU.find(m => m.desde === d && d > 4);
// Serrucho: la fiesta pide más, el Día de después afloja y el Día con novedad afloja un poco (desde la Semana 2)
function cargaDia(d) { const C = CFG.carga; return esFiesta(d) ? C.fiesta : d > CFG.semana && d % CFG.semana === 1 ? C.despuesFiesta : d > 8 && novedadDe(d) ? C.novedad : 1; }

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
  { id: 'panpancho', da: 'pan_pancho',   receta: 'pancho' },
  { id: 'salchicha', da: 'salchicha_cruda', receta: 'pancho' },
  { id: 'frutilla',  da: 'frutilla',     receta: 'licuado' },
];

// Tienda: cada mejora tiene hasta 3 niveles; cada nivel dice qué cambia (fase 4 del plan). `valor`: lo que usa el juego en ese nivel.
const TIENDA = [
  { id: 'plancha3',  ico: 'ico_plancha_grande', nombre: 'Plancha grande', receta: 'hamburguesa', niveles: [
    { precio: 60, texto: '3 lugares en la Plancha.', valor: 3 }, { precio: 140, texto: '4 lugares en la Plancha.', valor: 4 }] },
  { id: 'planchaR',  ico: 'ico_plancha_rapida', nombre: 'Plancha rápida', receta: 'hamburguesa', niveles: [
    { precio: 70, texto: 'La carne se cocina en 5 segundos en vez de 6.', valor: 6 / 5 }, { precio: 130, texto: 'La carne se cocina en 4 segundos.', valor: 6 / 4 }, { precio: 220, texto: 'La carne se cocina en 3 segundos.', valor: 2 }] },
  { id: 'sillas',    ico: 'ico_sillas', nombre: 'Sillas cómodas', receta: 'hamburguesa', niveles: [
    { precio: 80, texto: 'Los clientes esperan 15 % más.', valor: 1.15 }, { precio: 150, texto: 'Los clientes esperan 25 % más.', valor: 1.25 }, { precio: 260, texto: 'Los clientes esperan 35 % más.', valor: 1.35 }] },
  { id: 'freidora2', ico: 'ico_freidora_doble', nombre: 'Freidora doble', receta: 'papas', niveles: [
    { precio: 50, texto: '2 lugares en la Freidora.', valor: 2 }, { precio: 130, texto: '3 lugares en la Freidora.', valor: 3 }] },
  { id: 'hornoR',    ico: 'ico_horno_doble', nombre: 'Horno rápido', receta: 'pizza', niveles: [
    { precio: 90, texto: 'La pizza se cocina en 5 segundos en vez de 7.', valor: 7 / 5 }, { precio: 180, texto: 'La pizza se cocina en 4 segundos.', valor: 7 / 4 }] },
  { id: 'canilla',   ico: 'vaso_lleno', nombre: 'Canilla rápida', receta: 'gaseosa', niveles: [
    { precio: 60, texto: 'La Gaseosa se llena en 2 segundos en vez de 3.', valor: 2 }, { precio: 120, texto: 'La Gaseosa se llena en 1 segundo.', valor: 1 }] },
  { id: 'cuchillo',  ico: 'cuchillo', nombre: 'Cuchillo afilado', receta: 'tabla', niveles: [
    { precio: 70, texto: 'Cortás con 2 clics en vez de 3.', valor: 2 }, { precio: 160, texto: 'Cortás con 1 clic.', valor: 1 }] },
  { id: 'parrillero',ico: 'parrillero', nombre: 'Parrillero', receta: 'hamburguesa', ayudante: true, niveles: [
    { precio: 150, texto: 'Llena la Plancha solo. La carne no se quema.' }, { precio: 220, texto: 'La carne se cocina 15 % más rápido.' }, { precio: 320, texto: 'La carne se cocina 30 % más rápido.' }] },
  { id: 'heladero',  ico: 'heladero', nombre: 'Heladero', receta: 'helado', ayudante: true, niveles: [
    { precio: 120, texto: 'Arma los helados y los entrega solo, en 3 segundos.' }, { precio: 180, texto: 'Tarda 2 segundos por helado.' }, { precio: 260, texto: 'Tarda 1,5 segundos por helado.' }] },
  { id: 'mozo',      ico: 'mozo', nombre: 'Mozo', receta: 'hamburguesa', ayudante: true, niveles: [
    { precio: 200, texto: 'Lleva al cliente la comida que ya está lista.' }, { precio: 260, texto: 'Entrega 25 % más rápido.' }, { precio: 340, texto: 'Entrega el doble de rápido.' }] },
  { id: 'lavaplatos',ico: 'lavaplatos', nombre: 'Lavaplatos', receta: 'sucios', ayudante: true, niveles: [
    { precio: 140, texto: 'Lava los platos sucios solo, uno cada 4 segundos.' }, { precio: 200, texto: 'Lava uno cada 3 segundos.' }, { precio: 280, texto: 'Lava uno cada 2 segundos.' }] },
];
// Decoración: no cambia el juego, solo cómo se ve el local (fase 4). Se elige una por grupo.
const DECO = [
  { id: 'guirnalda', ico: 'guirnalda', nombre: 'Guirnalda de luces', precio: 60, grupo: 'techo' },
  { id: 'banderines',ico: 'banderines', nombre: 'Banderines', precio: 60, grupo: 'techo' },
  { id: 'plantas',   ico: 'planta', nombre: 'Plantas', precio: 80, grupo: 'rincon' },
  { id: 'cartel',    ico: 'cartel_neon', nombre: 'Cartel de neón', precio: 120, grupo: 'pared' },
  { id: 'menta',     ico: 'pintura_menta', nombre: 'Mostrador verde menta', precio: 100, grupo: 'color', color: '#6fae96' },
  { id: 'cereza',    ico: 'pintura_cereza', nombre: 'Mostrador rojo cereza', precio: 100, grupo: 'color', color: '#b64a4a' },
  { id: 'cielo',     ico: 'pintura_cielo', nombre: 'Mostrador celeste', precio: 100, grupo: 'color', color: '#5e9cc7' },
];

const PERSONAS = [1, 2, 3, 4, 5, 6]; // arte/clienteN_feliz|normal|enojado.png

// ---------- Guardado ----------
const CLAVE = 'cocina-prototipo-v1';
let S = null;
S = cargar();
function cargar() {
  try { const s = JSON.parse(localStorage.getItem(CLAVE)); if (s && s.dia) { s.vol = s.vol || { musica: 0.5, efectos: 0.8 }; s.mejoras = s.mejoras || {}; return s; } } catch (e) {}
  return nuevaPartida();
}
// Opciones del jugador: sobreviven a Partida nueva (como el volumen)
function nuevaPartida() {
  const vol = (S && S.vol) || { musica: 0.5, efectos: 0.8 }, op = (S && S.op) || {};
  return { dia: 1, plata: 0, mejoras: {}, vol, op, menosMov: S && S.menosMov, deco: {}, record: (S && S.record) || { dia: 1, plata: 0 } };
}
function guardar() { S.ultimaVez = Date.now(); localStorage.setItem(CLAVE, JSON.stringify(S)); }
// Nivel de una mejora (0 si no la compraste). Las partidas viejas guardaban true: cuenta como nivel 1.
const nivel = id => +S.mejoras[id] || 0;
const tiene = id => nivel(id) > 0;
const valorMejora = (id, sinNada) => { const n = nivel(id); return n ? TIENDA.find(t => t.id === id).niveles[n - 1].valor : sinNada; };
const recetaActiva = id => (MENU.find(m => m.id === id) || NOVEDADES.find(n => n.id === id)).desde <= S.dia;
const opcion = k => !!(S.op && S.op[k]);
const cortesTabla = () => valorMejora('cuchillo', CFG.cortes);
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
    platos: [null, null, null], sucios: [false, false, false], // sucios: el plato de ese lugar volvió sucio (Pileta)
    plancha: Array(valorMejora('plancha3', 2)).fill(null),
    horno: [null],
    gaseosa: [null], tabla: [null], calentador: [null, null], racha: 0, mejorRacha: 0,
    freidora: Array(valorMejora('freidora2', 1)).fill(null),
    licuadora: [null], pileta: [null], maquina: [null],
    fila: [],                                    // clientes esperando en la puerta
    heladero: [], mozoEspera: 0, lavaT: 0,
    enVuelo: 0, estrVistas: 0, ticT: 0, avisoFinal: false, // efectos: plata que todavía vuela al contador, estrellas ya festejadas
    impacientes: {}, combos: 0,
    nueva: (MENU.find(m => m.desde === S.dia) || NOVEDADES.find(n => n.desde === S.dia && n.id === 'gaseosa') || {}).id || null, // receta que se estrena hoy (guía y marco de "nuevo")
    guiaHecha: false,
    duracion: CFG.duracionDia + (opcion('sinApuro') ? CFG.sinApuroExtra : 0),
    fiesta: esFiesta(S.dia),
    evento: elegirEvento(S.dia),               // null | horaPico | lluvia | luz
    critico: S.dia >= NOVEDADES.find(n => n.id === 'critico').desde && !esFiesta(S.dia) && semanaDe(S.dia) !== S.criticoSemana && (S.dia % CFG.semana === 3 || S.dia === NOVEDADES.find(n => n.id === 'critico').desde),
    ayuda: ((S.derrotas || {})[S.dia] || 0) >= CFG.ayudaDinamica.derrotas, // ayuda dinámica: no se anuncia
    regalo: regaloPendiente,                    // primera Propina doble
    quieto: 0,                                   // segundos sin hacer nada (para la mano que señala)
    estrellasPagas: 0,
  };
  // Eventos: cuándo pasan dentro del Día
  const ev = D.evento, dur = D.duracion;
  if (ev === 'horaPico') D.picoDesde = azar(0.3, 0.6) * dur;
  if (ev === 'luz') D.luzDesde = azar(0.35, 0.6) * dur;
  mano = null; sucio = true;
}
// Un evento por Día como máximo: el Día que se presenta siempre, después a veces (nunca el Día de fiesta ni con otra novedad)
function elegirEvento(d) {
  const nov = NOVEDADES.find(n => n.desde === d);
  if (nov && nov.evento) return nov.id;
  if (esFiesta(d) || novedadDe(d)) return null;
  const listos = NOVEDADES.filter(n => n.evento && n.desde < d).map(n => n.id);
  return listos.length && Math.random() < CFG.eventos.prob ? elegir(listos) : null;
}
const duracion = () => D ? D.duracion : CFG.duracionDia;
const hayLuz = () => !(D && D.luzDesde != null && D.t >= D.luzDesde && D.t < D.luzDesde + CFG.eventos.luzDura);
const enHoraPico = () => D && D.picoDesde != null && D.t >= D.picoDesde && D.t < D.picoDesde + CFG.eventos.horaPico;
let regaloPendiente = false;
const novHoy = id => (NOVEDADES.find(n => n.desde === S.dia) || {}).id === id;

// ---------- Pedidos ----------
function generarItem() {
  const disp = MENU.filter(m => m.desde <= S.dia).map(m => m.id);
  let tipo = (disp.includes(D.nueva) && Math.random() < 0.5) ? D.nueva : elegir(disp);
  if (tipo === 'hamburguesa') return generarHamburguesa();
  if (tipo === 'pizza') return { tipo, capas: ['masa', 'salsa', 'queso', ...(Math.random() < 0.5 ? ['pepperoni'] : [])] };
  if (tipo === 'pancho') return { tipo, capas: ['pan_pancho', 'salchicha'] };
  return { tipo };
}
function generarHamburguesa() {
  const extras = ['lechuga', 'tomate', 'queso'].sort(() => Math.random() - 0.5);
  const n = Math.floor(azar(0, Math.min(3, S.dia) + 0.999));
  const it = { tipo: 'hamburguesa', capas: ['pan', 'carne', ...extras.slice(0, Math.min(n, 3))] };
  if (recetaActiva('punto') && Math.random() < (novHoy('punto') ? 0.8 : 0.5)) it.punto = Math.random() < 0.5 ? 'jugosa' : 'bien';
  return it;
}
// El punto de la carne: jugosa los primeros segundos después de cocida, bien cocida después
const puntoDe = t => t < tiemposPlancha('carne').coccion + CFG.punto.jugosa ? 'jugosa' : 'bien';
function precio(item) {
  const P = CFG.precios;
  if (item.tipo === 'hamburguesa') return P.hamburguesa + (item.capas.length - 2) * P.extra + (item.punto ? 1 : 0);
  if (item.tipo === 'pizza') return P.pizza + (item.capas.includes('pepperoni') ? P.pepperoni : 0);
  return P[item.tipo];
}
const mismas = (a, b) => a.length === b.length && a.every(x => b.includes(x));
function coincide(item, cosa) {
  if (item.hecho) return false;
  if (item.tipo === 'hamburguesa') return cosa.tipo === 'plato' && cosa.dish.tipo === 'hamburguesa' && mismas(cosa.dish.capas, item.capas) && (!item.punto || cosa.dish.punto === item.punto);
  if (item.tipo === 'pancho') return cosa.tipo === 'plato' && cosa.dish.tipo === 'pancho' && cosa.dish.capas.length === 2;
  if (item.tipo === 'pizza') return cosa.tipo === 'plato' && cosa.dish.tipo === 'pizza' && estadoHorno(cosa.dish.t) === 'cocida' && mismas(cosa.dish.capas, item.capas);
  return cosa.tipo === item.tipo;
}

// Lugares del mostrador: la familia ocupa el suyo y el de abajo
const reservado = i => { const c = D.clientes[i - 1]; return !!(c && c.familia); };
const libresMostrador = () => D.clientes.map((c, i) => c || reservado(i) ? -1 : i).filter(i => i >= 0);
const ocupadosMostrador = () => D.clientes.reduce((n, c) => n + (c ? (c.familia ? 2 : 1) : 0), 0);
function armarCliente() {
  // Tipo de cliente. El día que se estrena un tipo, sale más seguido
  let tipo = 'normal';
  const prob = k => recetaActiva(k) ? (novHoy(k) ? 0.5 : CFG.probTipo[k] || 0.12) : 0;
  const r = Math.random();
  if (r < prob('importante')) tipo = 'importante';
  else if (r < prob('importante') + prob('apurado')) tipo = 'apurado';
  else if (r < prob('importante') + prob('apurado') + prob('tranquilo')) tipo = 'tranquilo';
  // El crítico viene una vez, el Día que le toca, después de los primeros 20 s
  if (D.critico && !D.criticoVino && D.t > 20) { tipo = 'critico'; D.criticoVino = true; S.criticoSemana = semanaDe(S.dia); }
  const familia = tipo === 'normal' && recetaActiva('familia') && Math.random() < (novHoy('familia') ? 0.4 : 0.12);
  let nItems = familia ? CFG.familia.items : S.dia >= 3 && Math.random() < 0.15 + 0.05 * Math.min(S.dia, 12) ? 2 : 1;
  const pedido = Array.from({ length: nItems }, generarItem);
  // Combo: desde que se presenta, algunos piden hamburguesa y papas juntas
  const combo = !familia && recetaActiva('combo') && Math.random() < (novHoy('combo') ? 0.6 : 0.25);
  if (combo) { pedido.length = 0; pedido.push(generarHamburguesa(), { tipo: 'papas' }); nItems = 2; }
  const mult = { apurado: CFG.apurado.paciencia, tranquilo: CFG.tranquilo.paciencia }[tipo] || 1;
  const total = (CFG.paciencia + CFG.pacienciaPorItem * (nItems - 1)) * valorMejora('sillas', 1) * mult * (D.ayuda ? CFG.ayudaDinamica.paciencia : 1);
  const c = { id: ++idCliente, cara: elegir(PERSONAS), tipo, pedido, pac: 1, total, saliendo: null, nuevo: true, tomo: false, combo };
  if (familia) { c.familia = true; c.cara2 = elegir(PERSONAS.filter(p => p !== c.cara)); }
  return c;
}
const esCombo = c => !!c.combo;
// Plata posible del Día: lo que pagarían todos los clientes que llegan si los atendés bien (Propina con 70 % de paciencia, Racha y Combo).
// La Meta y las estrellas son una parte de esto, así nunca piden más de lo que se puede ganar. Sin eventos ni ayuda: el mismo Día da siempre lo mismo.
const cachePosible = {};
function plataPosible(d) {
  if (cachePosible[d]) return cachePosible[d];
  const S0 = S, D0 = D, r0 = Math.random, id0 = idCliente, P = CFG.posible;
  let semilla = d * 7919 + 13;
  Math.random = () => (semilla = semilla * 16807 % 2147483647) / 2147483647;
  let tot = 0;
  try {
    S = { ...S0, dia: d, derrotas: {} };
    const nueva = (MENU.find(m => m.desde === d) || NOVEDADES.find(n => n.desde === d && n.id === 'gaseosa') || {}).id || null;
    for (let k = 0; k < P.vueltas; k++) {
      D = { t: 1.5, nueva, critico: false, ayuda: false };
      let racha = 0;
      while (D.t < CFG.duracionDia - P.corte) {
        const c = armarCliente(); racha++;
        const pago = c.pedido.reduce((s, p) => s + precio(p), 0) * (c.tipo === 'importante' ? CFG.importante.pago : 1);
        const mult = (CFG.racha.find(([n]) => racha >= n) || [0, 1])[1], extra = { apurado: CFG.apurado.propina, tranquilo: CFG.tranquilo.propina }[c.tipo] || 1;
        tot += pago + Math.round(pago * CFG.propinaMax * P.paciencia * mult * extra) + (c.combo ? CFG.combo : 0);
        D.t += CFG.llegada(d, D.t) / cargaDia(d);
      }
    }
  } finally { S = S0; D = D0; Math.random = r0; idCliente = id0; }
  return (cachePosible[d] = Math.round(tot / P.vueltas));
}
function sentar(c) {
  const libres = libresMostrador();
  const i = c.familia ? libres.find(j => j < 3 && libres.includes(j + 1)) : libres[0];
  if (i == null) return false;
  if (c.familia && ocupadosMostrador() + 2 > Math.max(2, CFG.maxClientes(S.dia))) return false;
  if (!c.familia && ocupadosMostrador() >= CFG.maxClientes(S.dia)) return false;
  c.nuevo = true; D.clientes[i] = c;
  if (c.tipo === 'apurado') pista('apurado', 'Apurado: espera menos y deja doble Propina.', 'cliente:' + i);
  if (c.tipo === 'importante') pista('importante', 'Importante: paga el doble.', 'cliente:' + i);
  if (c.tipo === 'tranquilo') pista('tranquilo', 'Tranquilo: espera mucho y deja poca Propina.', 'cliente:' + i);
  if (c.tipo === 'critico') pista('critico', 'Crítico: atendelo rápido y la Propina vale más por 3 Días.', 'cliente:' + i, 5);
  if (c.familia) pista('familia', 'Familia: pide 3 cosas y se va junta.', 'cliente:' + i);
  if (esCombo(c)) pista('combo', 'Combo: dale también una Gaseosa y paga $' + CFG.combo + ' más.', 'cliente:' + i, 5);
  Son.tocar(c.tipo === 'critico' ? 'critico' : 'llega'); Fx.pulso('cliente:' + i, 'salta', '.persona'); sucio = true;
  return true;
}
function llegaCliente() {
  // Primero se sienta el que espera en la puerta
  sentarFila();
  const c = armarCliente();
  if (!D.fila.length && sentar(c)) return true;
  // Mostrador lleno: desde que está la fila, espera en la puerta (su paciencia baja hasta la mitad mientras espera)
  if (recetaActiva('fila') && D.fila.length < CFG.fila.lugares) {
    c.espera = 0; D.fila.push(c); Son.tocar('fila'); sucio = true;
    pista('fila', 'Fila: esperan en la puerta. Se van a los ' + CFG.fila.espera + ' segundos.', 'fila', 5);
    return true;
  }
  if (c.tipo === 'critico') { D.criticoVino = false; S.criticoSemana = null; }
  return false;
}
// Se sienta el primero de la fila que entra (la familia necesita 2 lugares juntos: si no entra, pasa el de atrás)
function sentarFila() { for (let k = 0; k < D.fila.length; k++) if (sentar(D.fila[k])) { D.fila.splice(k, 1); k--; } }

function entregar(ci, ii, desde, cosa) {
  const c = D.clientes[ci];
  const notas = cosa && (cosa.dish ? cosa.dish.notas : cosa.notas);
  if (notas && notas.length) c.notas = (c.notas || []).concat(notas);
  c.pedido[ii].hecho = true; sucio = true;
  const sel = `[data-t="cliente:${ci}"]`;
  // Llega al cliente: salta, anillo y estrellitas (la acción central lleva más respuesta)
  const alLlegar = () => { Fx.pulso('cliente:' + ci, 'salta', '.persona'); Fx.anillo(sel + ' .persona', '#ffe27a', 70); Fx.estrellitas(sel + ' .persona', 5); };
  if (desde) { Son.tocar('mozo'); volar(desde, sel, c.pedido[ii], alLlegar); } else alLlegar();
  if (c.pedido.every(p => p.hecho)) {
    const pago = c.pedido.reduce((s, p) => s + precio(p), 0) * (c.tipo === 'importante' ? CFG.importante.pago : 1);
    D.racha++; D.mejorRacha = Math.max(D.mejorRacha, D.racha);
    const mult = multRacha();
    const extra = { apurado: CFG.apurado.propina, tranquilo: CFG.tranquilo.propina }[c.tipo] || 1;
    const critico = (S.criticoHasta || 0) >= S.dia ? CFG.critico.propina : 1;
    // Nota de los minijuegos: el promedio de las notas del pedido (Perfecto ×1,5, Bien ×1, Mal ×0,75)
    const nm = c.notas && c.notas.length ? c.notas.reduce((s, n) => s + (CFG.mini.propina[n] || 1), 0) / c.notas.length : 1;
    let propina = Math.round(pago * CFG.propinaMax * c.pac * mult * extra * critico * nm);
    if (D.regalo && propina > 0) { propina *= 2; D.regalo = false; regaloPendiente = false; flotanteEn(sel, 'Regalo ×2', '#c2185b'); }
    const combo = esCombo(c) && c.tomo ? CFG.combo : 0;
    if (combo) { D.combos++; Son.tocar('combo'); setTimeout(() => flotanteEn(sel, 'Combo +$' + combo, '#b85c00'), 250); Fx.confeti(sel + ' .persona', 20); }
    if (c.tipo === 'critico') {
      if (c.pac > 0.5) { S.criticoHasta = S.dia + CFG.critico.dias; D.criticoOk = true; Son.tocar('critico'); Fx.confeti(sel + ' .persona', 40); setTimeout(() => flotanteEn(sel, '¡Le gustó!', '#6a1b9a'), 400); }
      else D.criticoOk = false;
    }
    D.ventas += pago + combo; D.propinas += propina; D.atendidos++;
    if (CFG.racha.some(([n]) => n === D.racha)) { Son.tocar('racha'); Fx.pulso('hud-racha', 'pop'); pista('racha', `Racha: ${D.racha} clientes seguidos. Propina ×${String(multRacha()).replace('.', ',')}.`, 'hud-racha'); }
    c.saliendo = 'feliz';
    // El cobro sube un semitono por cliente de la Racha (tope 12). La plata vuela al contador.
    const tono = Son.semi(Math.min(D.racha, 12) - 1);
    Son.tocar('cobro', tono); if (propina > 0) setTimeout(() => Son.tocar('propina', tono), 90);
    flotante(sel, `+$${pago + propina + combo}`);
    const n = Math.min(8, Math.max(2, Math.round((pago + propina + combo) / 4)));
    const total = pago + propina + combo; let falta = total; D.enVuelo += total;
    Fx.monedas(sel + ' .persona', '#hud .dinero', n, i => { const v = i === n - 1 ? falta : Math.round(total / n); falta -= v; D.enVuelo -= v; Son.tocar('moneda', Son.semi(i)); Fx.animar('#hud .dinero', 'pop'); });
    setTimeout(() => { if (D.clientes[ci] === c) { D.clientes[ci] = null; sucio = true; } }, 600);
  } else Son.tocar('soltar');
}

// Racha: clientes atendidos seguidos sin que nadie se vaya enojado (adaptado de la cadena de Diner Dash)
const multRacha = () => (CFG.racha.find(([n]) => D.racha >= n) || [0, 1])[1];

// ---------- Estaciones ----------
const vel = () => valorMejora('planchaR', 1) * (tiene('parrillero') ? CFG.ayudante.parrillero[nivel('parrillero') - 1] : 1);
const velHorno = () => valorMejora('hornoR', 1);
const llenadoGaseosa = () => valorMejora('canilla', CFG.gaseosa.coccion);
// Las mejoras de velocidad solo acortan la cocción: el tiempo hasta quemarse y la zona jugosa siguen en segundos reales
const tiemposPlancha = (tipo = 'carne') => { if (tipo === 'salchicha') return CFG.salchicha; const c = CFG.plancha.coccion / vel(); return { coccion: c, quema: c + CFG.plancha.quema - CFG.plancha.coccion }; };
const tiemposHorno = () => { const c = CFG.horno.coccion / velHorno(); return { coccion: c, quema: c + CFG.horno.quema - CFG.horno.coccion }; };
function estadoPlancha(t, tipo = 'carne') { const p = tiemposPlancha(tipo); return t < p.coccion ? 'cruda' : ((tipo === 'carne' && tiene('parrillero')) || t < p.quema || !DBG.quema) ? 'cocida' : 'quemada'; }
function estadoHorno(t) { const p = tiemposHorno(); return t < p.coccion ? 'cruda' : (t < p.quema || !DBG.quema) ? 'cocida' : 'quemada'; }
function estadoGaseosa(t) { const p = CFG.gaseosa, ll = llenadoGaseosa(); return t < ll ? 'cruda' : (t < ll + (p.quema - p.coccion) || !DBG.quema) ? 'cocida' : 'quemada'; }
function estadoFreidora(t) { const p = CFG.freidora; return t < p.coccion ? 'cruda' : (t < p.quema || !DBG.quema) ? 'cocida' : 'quemada'; }
const NOMBRE_PLANCHA = { carne: { cruda: 'carne_cruda', cocida: 'carne', quemada: 'carne_quemada' }, salchicha: { cruda: 'salchicha_cruda', cocida: 'salchicha', quemada: 'salchicha_quemada' } };
// Lo que hay en un lugar de la Plancha, como cosa que se agarra. La carne cocida lleva su punto desde que existe la novedad.
function cosaPlancha(s) {
  const tipo = s.tipo || 'carne', e = estadoPlancha(s.t, tipo), c = { tipo: NOMBRE_PLANCHA[tipo][e], t: s.t };
  if (tipo === 'carne' && e === 'cocida' && recetaActiva('punto')) c.punto = puntoDe(s.t);
  return c;
}
const clicsFuego = () => opcion('sinApuro') ? 1 : CFG.fuego.clics;
const ELECTRICAS = ['maquina', 'gaseosa', 'licuadora', 'horno', 'freidora', 'plancha'];

// ---------- Agarrar y soltar ----------
function agarrar(t) {
  const [k, i] = t.split(':'), n = +i;
  if (Array.isArray(D[k]) && D[k][n] && D[k][n].fuego) { pista('fuego-click', 'Agarrá el Matafuego y hacé clic en el fuego.', 'matafuego:0', 4); Son.tocar('no'); return null; }
  if (k === 'cajon') return { tipo: cajonDa(i) };
  if (k === 'matafuego') return { tipo: 'matafuego' };
  // Máquina de helado: el helado queda servido en la máquina hasta que lo agarrás (así también anda arrastrando con el dedo)
  if (k === 'maquina' && D.maquina[n]) { D.maquina[n] = null; return { tipo: 'helado', origen: t }; }
  if (k === 'gaseosa' && D.gaseosa[n]) {
    const s = D.gaseosa[n]; D.gaseosa[n] = null;
    return { tipo: { cruda: 'vaso', cocida: 'gaseosa', quemada: 'gaseosa_rebalsada' }[estadoGaseosa(s.t)], t: s.t, origen: t };
  }
  if (k === 'calentador' && D.calentador[n]) { const x = D.calentador[n]; D.calentador[n] = null; return { tipo: x.tipo, punto: x.punto, t: x.t, origen: t }; }
  if (k === 'tabla' && D.tabla[n]) {
    const s = D.tabla[n];
    if (s.cortes < cortesTabla()) { // cada clic es un corte; no se agarra hasta que está cortado
      s.cortes++; Son.tocar('corte', 1 + s.cortes * 0.08); Fx.chispas(`[data-t="${t}"]`, 6, s.tipo === 'tomate' ? '#e23b2e' : '#5fbf3a');
      golpe(t);
      if (s.cortes >= cortesTabla()) { Son.tocar('listo'); Fx.anillo(`[data-t="${t}"]`, '#3b8fe0'); setTimeout(() => sucio = true, 170); }
      return null;
    }
    D.tabla[n] = null; return { tipo: s.tipo, nota: s.nota, origen: t };
  }
  // Licuadora: la frutilla se licúa con clics, como la Tabla. Sin luz no anda.
  if (k === 'licuadora' && D.licuadora[n]) {
    const s = D.licuadora[n];
    if (s.vueltas < CFG.licuadora) {
      if (!hayLuz()) { pista('sin-luz', 'Sin luz no anda. Vuelve en unos segundos.', t, 3); Son.tocar('no'); return null; }
      s.vueltas++; Son.tocar('licuar', 1 + s.vueltas * 0.12); Fx.chispas(`[data-t="${t}"]`, 8, '#ff6f91'); golpe(t);
      if (s.vueltas >= CFG.licuadora) { Son.tocar('listo'); Fx.anillo(`[data-t="${t}"]`, '#3b8fe0'); setTimeout(() => sucio = true, 170); }
      return null;
    }
    D.licuadora[n] = null; return { tipo: 'licuado', origen: t };
  }
  // Pileta: cada clic lava; al terminar, el plato vuelve solo a su lugar
  if (k === 'pileta' && D.pileta[n]) {
    const s = D.pileta[n];
    s.lavado++; Son.tocar('lavar', 1 + s.lavado * 0.1); Fx.chispas(`[data-t="${t}"]`, 10, '#bfe6ff'); golpe(t);
    if (s.lavado >= CFG.lavar) { D.pileta[n] = null; limpiarPlato(s.de, t); }
    sucio = true; return null;
  }
  if (k === 'plato' && D.sucios[n] === 'sucio') { D.sucios[n] = 'fuera'; sucio = true; return { tipo: 'plato_sucio', de: n, origen: t }; }
  if (k === 'plato' && D.platos[n]) { const dish = D.platos[n]; D.platos[n] = null; return { tipo: 'plato', dish, origen: t }; }
  if (k === 'plancha' && D.plancha[n]) { const s = D.plancha[n]; D.plancha[n] = null; return Object.assign(cosaPlancha(s), { origen: t }); }
  if (k === 'horno' && D.horno[n]) { const dish = D.horno[n]; D.horno[n] = null; return { tipo: 'plato', dish, origen: t }; }
  if (k === 'freidora' && D.freidora[n]) {
    const s = D.freidora[n]; D.freidora[n] = null;
    return { tipo: { cruda: 'papas_crudas', cocida: 'papas', quemada: 'papas_quemadas' }[estadoFreidora(s.t)], t: s.t, origen: t };
  }
  return null;
}
// Sacudón corto del lugar en cada clic (Tabla, Licuadora, Pileta)
function golpe(t) { const el = document.querySelector(`[data-t="${t}"]`); if (el) { el.classList.remove('corta'); void el.offsetWidth; el.classList.add('corta'); } }
// El plato lavado vuela de la Pileta a su lugar
function limpiarPlato(n, desde) {
  Son.tocar('limpio');
  const fin = () => { if (D.sucios[n]) { D.sucios[n] = false; sucio = true; } Fx.estrellitas(`[data-t="plato:${n}"]`, 5); };
  if (desde) Fx.arco(`[data-t="${desde}"]`, `[data-t="plato:${n}"]`, `<div class="it">${img('plato', 'ing')}</div>`, fin); else fin();
}
// Después de comer, el plato vuelve sucio a su lugar (o al primero libre)
function volverSucio(dish) {
  if (!recetaActiva('sucios') || !dish) return;
  const dia = D;
  setTimeout(() => { if (D === dia) ponerSucio(dish.casa || 0); }, 900);
}
// Un lugar de plato está libre si no tiene comida, no está sucio y la comida que tenés en la mano no salió de ahí
const platoLibre = j => !D.platos[j] && !D.sucios[j] && mano?.origen !== 'plato:' + j;
function ponerSucio(n) {
  if (!platoLibre(n)) n = D.platos.findIndex((d, j) => platoLibre(j));
  if (n < 0) { D.sucioPend = (D.sucioPend || 0) + 1; return; }
  D.sucios[n] = 'sucio'; sucio = true; Fx.pulso('plato:' + n, 'aplasta'); Son.tocar('soltar', 0.7);
  pista('sucios', 'Plato sucio. Llevalo a la Pileta y hacé 2 clics.', 'plato:' + n, 5);
}

// Devuelve true si lo que tenés en la mano se usó
function soltar(t) {
  const [k, i] = t.split(':'), n = +i, h = mano, sel = `[data-t="${t}"]`;
  // Matafuego: cada clic sobre el fuego lo achica; con 3 se apaga y lo quemado desaparece
  if (h.tipo === 'matafuego') {
    const s = Array.isArray(D[k]) && D[k][n];
    if (s && s.fuego) {
      s.apagar = (s.apagar || 0) + 1; Son.tocar('matafuego', 1 + s.apagar * 0.1); Fx.humo(sel); Fx.chispas(sel, 10, '#ffffff');
      if (s.apagar >= clicsFuego()) { D[k][n] = null; mano = null; Son.tocar('apagado'); Fx.anillo(sel, '#9fd3ff'); }
      sucio = true; return true;
    }
    if (k === 'matafuego') { mano = null; Son.tocar('soltar'); return true; }
    return false;
  }
  // Plato sucio: a la Pileta, o de vuelta a su lugar
  if (h.tipo === 'plato_sucio') {
    if (k === 'pileta' && !D.pileta[n]) { D.pileta[n] = { de: h.de, lavado: 0 }; mano = null; Son.tocar('soltar'); Fx.pulso(t, 'aplasta'); return true; }
    if (k === 'plato' && n === h.de) { D.sucios[n] = 'sucio'; mano = null; Son.tocar('soltar'); return true; }
    return false;
  }
  if (ELECTRICAS.includes(k) && !hayLuz() && (k === 'maquina' || k === 'licuadora')) return false;
  switch (k) {
    case 'tacho':
      mano = null; Son.tocar('tacho'); Fx.pulso(t, 'aplasta'); return true;
    case 'cajon': {
      if (cajonDa(i) === h.tipo && !h.origen) { mano = null; Son.tocar('soltar'); Fx.pulso(t, 'aplasta'); return true; }
      return false;
    }
    case 'plato': return soltarEnPlato(n, h);
    case 'plancha':
      if ((h.tipo.startsWith('carne') || h.tipo.startsWith('salchicha')) && !D.plancha[n]) { D.plancha[n] = { t: h.t || 0, tipo: h.tipo.startsWith('salchicha') ? 'salchicha' : 'carne' }; mano = null; Son.tocar('soltar'); Fx.pulso(t, 'aplasta'); return true; }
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
    // Calentador: la carne, la salchicha y las papas ya hechas esperan ahí sin quemarse
    case 'calentador':
      if (['carne', 'papas', 'salchicha'].includes(h.tipo) && !D.calentador[n]) { D.calentador[n] = { tipo: h.tipo, punto: h.punto, t: h.t }; mano = null; Son.tocar('soltar'); Fx.pulso(t, 'aplasta'); return true; }
      return false;
    case 'tabla':
      if (ENTEROS[h.tipo] && !D.tabla[n]) {
        const s = D.tabla[n] = { tipo: ENTEROS[h.tipo], cortes: 0 }; mano = null; Son.tocar('soltar'); Fx.pulso(t, 'aplasta');
        if (DBG.minijuegos) miniCortar(s, t);
        return true;
      }
      return false;
    case 'licuadora':
      if (h.tipo === 'frutilla' && !D.licuadora[n]) { D.licuadora[n] = { vueltas: 0 }; mano = null; Son.tocar('soltar'); Fx.pulso(t, 'aplasta'); return true; }
      return false;
    case 'maquina':
      if (h.tipo === 'cucurucho' && !D.maquina[n]) { D.maquina[n] = { tipo: 'helado' }; mano = null; Son.tocar('helado'); Fx.estrellitas(sel, 4); Fx.pulso(t, 'aplasta'); return true; }
      return false;
    case 'cliente': {
      const c = D.clientes[n];
      if (!c || c.saliendo) return false;
      // La gaseosa no se pide: se regala y le llena la paciencia (Diner Dash, ver INVESTIGACION.md). Una por cliente.
      if (h.tipo === 'gaseosa') {
        if (c.tomo) return false;
        c.tomo = true; c.pac = 1; mano = null; Son.tocar('tomar'); Fx.pulso(t, 'salta', '.persona'); Fx.anillo(`${sel} .barra`, '#3cb357', 80); sucio = true;
        if (D.nueva === 'gaseosa') D.guiaHecha = true;
        return true;
      }
      const ii = c.pedido.findIndex(p => coincide(p, h));
      if (ii < 0) return false;
      mano = null;
      if (D.nueva && c.pedido[ii].tipo === D.nueva) { D.guiaHecha = true; if (S.dia === 1) D.pista = { texto: '¡Bien! También podés arrastrar en vez de hacer clic.', ancla: 'plato:1', hasta: D.t + 4 }; }
      if (h.tipo === 'plato') volverSucio(h.dish);
      entregar(n, ii, undefined, h);
      return true;
    }
  }
  return false;
}

function soltarEnPlato(n, h) {
  const t = 'plato:' + n;
  if (D.sucios[n]) return false;
  const p = D.platos[n];
  if (!p) {
    if (h.tipo === 'pan') D.platos[n] = { tipo: 'hamburguesa', capas: ['pan'], casa: n };
    else if (h.tipo === 'masa') D.platos[n] = { tipo: 'pizza', capas: ['masa'], t: 0, casa: n };
    else if (h.tipo === 'pan_pancho') D.platos[n] = { tipo: 'pancho', capas: ['pan_pancho'], casa: n };
    else if (h.tipo === 'plato') { D.platos[n] = h.dish; h.dish.casa = n; }
    else return false;
  } else if (p.tipo === 'hamburguesa' && ['carne', 'lechuga', 'tomate', 'queso'].includes(h.tipo) && !p.capas.includes(h.tipo)) {
    p.capas.push(h.tipo); if (h.tipo === 'carne' && h.punto) p.punto = h.punto;
    if (h.nota) (p.notas = p.notas || []).push(h.nota);
  } else if (p.tipo === 'pizza' && estadoHorno(p.t) === 'cruda' && ['salsa', 'queso', 'pepperoni'].includes(h.tipo) && !p.capas.includes(h.tipo)) {
    p.capas.push(h.tipo);
  } else if (p.tipo === 'pancho' && h.tipo === 'salchicha' && p.capas.length === 1) {
    p.capas.push('salchicha');
  } else return false;
  mano = null; Fx.pulso(t, 'aplasta');
  const d = D.platos[n]; d.tocado = D.t;
  const pide = d && D.clientes.some(c => c && !c.saliendo && c.pedido.some(p => !p.hecho && p.tipo === d.tipo && p.capas && mismas(p.capas, d.capas)));
  if (pide && d.capas.length > 1) { Son.tocar('completo'); Fx.estrellitas(`[data-t="${t}"]`, 5); }
  else Son.tocar(d && d.capas ? 'capa' : 'soltar', d && d.capas ? Son.semi(d.capas.length * 2) : 1);
  return true;
}

// Si lo soltás en cualquier lado, vuelve a donde estaba
function cancelar() {
  if (!mano) return;
  const h = mano; mano = null;
  if (h.tipo === 'plato_sucio') { if (D.sucios[h.de] === 'fuera') D.sucios[h.de] = 'sucio'; }
  else if (h.origen) {
    const [k, i] = h.origen.split(':'), n = +i;
    if (k === 'plato') { const j = !D.platos[n] && !D.sucios[n] ? n : D.platos.findIndex((d, x) => !d && !D.sucios[x]); if (j >= 0) { D.platos[j] = h.dish; h.dish.casa = j; } else { mano = h; return; } } // si su lugar quedó sucio, va a otro libre; si no hay, sigue en la mano
    else if (k === 'horno' && !D.horno[n]) D.horno[n] = h.dish;
    else if (k === 'plancha' && !D.plancha[n]) D.plancha[n] = { t: h.t, tipo: h.tipo.startsWith('salchicha') ? 'salchicha' : 'carne' };
    else if (k === 'freidora' && !D.freidora[n]) D.freidora[n] = { t: h.t };
    else if (k === 'gaseosa' && !D.gaseosa[n]) D.gaseosa[n] = { t: h.t };
    else if (k === 'calentador' && !D.calentador[n]) D.calentador[n] = { tipo: h.tipo, punto: h.punto, t: h.t };
    else if (k === 'tabla' && !D.tabla[n]) D.tabla[n] = { tipo: h.tipo, cortes: cortesTabla(), nota: h.nota };
    else if (k === 'licuadora' && !D.licuadora[n]) D.licuadora[n] = { vueltas: CFG.licuadora };
    else if (k === 'maquina' && !D.maquina[n]) D.maquina[n] = { tipo: 'helado' };
  }
  sucio = true; dibujarMano();
}

// ---------- Entrada: clic-clic o arrastrar ----------
let apretado = null; // { x, y, agarroRecien, arrastra }
// Con el dedo, si el toque cae justo al lado de algo, cuenta igual (zonas de toque más grandes, ver INVESTIGACION.md)
const CERCA = [[0, 0], [0, -24], [0, 24], [-24, 0], [24, 0], [-18, -18], [18, -18], [-18, 18], [18, 18]];
const objetivo = e => {
  for (const [dx, dy] of e.pointerType === 'touch' ? CERCA : [[0, 0]]) {
    const el = document.elementFromPoint(e.clientX + dx, e.clientY + dy); const d = el && el.closest('[data-t]');
    if (d) return d.dataset.t;
  }
  return null;
};
let tactil = false;
function pista(clave, texto, ancla, seg = 4) { S.vistos = S.vistos || {}; if (S.vistos[clave]) return; S.vistos[clave] = 1; guardar(); D.pista = { texto, ancla, hasta: D.t + seg }; }
function nop(t) {
  if (t && t.startsWith('cliente:') && mano?.tipo === 'gaseosa') pista('ya-tomo', 'Ya tomó una. Es una gaseosa por cliente.', t, 3);
  else if (t && t.startsWith('cliente:') && mano) pista('mal-pedido', 'No es lo que pidió. Mirá su globo.', t, 3);
  if (t && !hayLuz() && (t.startsWith('maquina') || t.startsWith('licuadora'))) pista('sin-luz', 'Sin luz no anda. Vuelve en unos segundos.', t, 3);
  if (t === 'tacho:0' && mano?.tipo === 'plato_sucio') pista('sucio-tacho', 'Los platos no se tiran. Llevalo a la Pileta.', 'pileta:0', 3);
  if (t && t.startsWith('plato:') && mano && D.sucios[+t.split(':')[1]]) pista('sucio-ocupado', 'Ese plato está sucio. Llevalo a la Pileta.', 'pileta:0', 3);
  if (t && t.startsWith('plato:') && mano && ENTEROS[mano.tipo]) pista('cortar', mano.tipo === 'lechuga_entera' ? 'Primero cortala en la Tabla.' : 'Primero cortalo en la Tabla.', 'tabla:0', 3); const el = document.querySelector(`[data-t="${t}"]`); if (el) { el.classList.remove('nop'); void el.offsetWidth; el.classList.add('nop'); } Son.tocar('no'); }

function alApretar(e) {
  if (e.button === 2) return;
  tactil = e.pointerType === 'touch';
  if (modo === 'inicioDia') { empezarDia(); return; }
  if (modo !== 'jugando' || D.cuenta) return;
  D.quieto = 0;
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
  // Con el dedo, un toque que se corre un poco sigue siendo toque (24 px en vez de 12)
  if (apretado && apretado.agarroRecien && Math.hypot(e.clientX - apretado.x, e.clientY - apretado.y) > (tactil ? 24 : 12)) apretado.arrastra = true;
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

// ---------- Ayudantes (cada uno con 3 niveles: CFG.ayudante) ----------
const porNivel = id => CFG.ayudante[id][nivel(id) - 1];
function ayudantes(dt) {
  // Parrillero: llena la Plancha de carne. Desde que está el Pancho deja libre el último lugar, para la salchicha.
  if (tiene('parrillero')) D.plancha.forEach((s, i) => { if (!s && mano?.origen !== `plancha:${i}` && !(recetaActiva('pancho') && i === D.plancha.length - 1)) { D.plancha[i] = { t: 0, tipo: 'carne' }; sucio = true; } });
  if (tiene('heladero') && recetaActiva('helado') && hayLuz()) {
    D.clientes.forEach((c, ci) => c && !c.saliendo && c.pedido.forEach((p, ii) => {
      if (p.tipo === 'helado' && !p.hecho && !D.heladero.some(j => j.id === c.id && j.ii === ii)) D.heladero.push({ id: c.id, ii, t: porNivel('heladero') });
    }));
    D.heladero = D.heladero.filter(j => {
      j.t -= dt;
      const ci = D.clientes.findIndex(c => c && c.id === j.id);
      if (ci < 0 || D.clientes[ci].saliendo) return false;
      if (j.t <= 0) { entregar(ci, j.ii, '[data-t="maquina:0"]'); return false; }
      return true;
    });
  }
  // Parrillero atento: si alguien pide la carne jugosa y no hay ninguna jugosa ni cocinándose, cambia la carne más hecha por una nueva
  if (tiene('parrillero') && recetaActiva('punto') && D.clientes.some(c => c && !c.saliendo && c.pedido.some(p => !p.hecho && p.punto === 'jugosa'))) {
    const carnes = D.plancha.map((s, i) => ({ s, i })).filter(x => x.s && !x.s.fuego && (x.s.tipo || 'carne') === 'carne' && mano?.origen !== 'plancha:' + x.i);
    if (carnes.length && !carnes.some(x => estadoPlancha(x.s.t) === 'cruda' || puntoDe(x.s.t) === 'jugosa')) {
      const vieja = carnes.sort((a, b) => b.s.t - a.s.t)[0]; D.plancha[vieja.i] = { t: 0, tipo: 'carne' }; sucio = true;
    }
  }
  // Lavaplatos: lava solo un plato sucio cada tantos segundos (primero el que está en la Pileta)
  if (tiene('lavaplatos') && recetaActiva('sucios')) {
    D.lavaT -= dt;
    if (D.lavaT <= 0) {
      const enPileta = D.pileta.findIndex(Boolean), n = D.sucios.findIndex(x => x === 'sucio');
      if (enPileta >= 0) { const s = D.pileta[enPileta]; D.pileta[enPileta] = null; limpiarPlato(s.de, 'pileta:' + enPileta); D.lavaT = porNivel('lavaplatos'); sucio = true; }
      else if (n >= 0) { D.sucios[n] = 'fuera'; limpiarPlato(n); D.lavaT = porNivel('lavaplatos'); }
      else D.lavaT = 0.3;
    }
  }
  if (tiene('mozo')) {
    D.mozoEspera -= dt;
    if (D.mozoEspera > 0) return;
    const espera = porNivel('mozo');
    const fuentes = [];
    // El Mozo no se lleva un plato que todavía estás armando: si otro pedido lleva más ingredientes encima, espera 3 s sin cambios
    const armando = d => D.t - (d.tocado || 0) < CFG.mozoArmando && D.clientes.some(c => c && !c.saliendo && c.pedido.some(p => !p.hecho && p.tipo === d.tipo && p.capas && p.capas.length > d.capas.length && d.capas.every(x => p.capas.includes(x))));
    D.platos.forEach((d, i) => d && !armando(d) && fuentes.push({ t: `plato:${i}`, cosa: { tipo: 'plato', dish: d }, sacar: () => D.platos[i] = null }));
    D.horno.forEach((d, i) => d && !d.fuego && fuentes.push({ t: `horno:${i}`, cosa: { tipo: 'plato', dish: d }, sacar: () => D.horno[i] = null }));
    D.calentador.forEach((x, i) => x && x.tipo === 'papas' && fuentes.push({ t: `calentador:${i}`, cosa: { tipo: 'papas' }, sacar: () => D.calentador[i] = null }));
    D.freidora.forEach((s, i) => s && estadoFreidora(s.t) === 'cocida' && fuentes.push({ t: `freidora:${i}`, cosa: { tipo: 'papas' }, sacar: () => D.freidora[i] = null }));
    D.licuadora.forEach((s, i) => s && s.vueltas >= CFG.licuadora && fuentes.push({ t: `licuadora:${i}`, cosa: { tipo: 'licuado' }, sacar: () => D.licuadora[i] = null }));
    D.gaseosa.forEach((s, i) => {
      if (!s || estadoGaseosa(s.t) !== 'cocida' || D.mozoEspera > 0) return;
      const ci = D.clientes.map((c, j) => ({ c, j })).filter(x => x.c && !x.c.saliendo && !x.c.tomo && (x.c.pac < 0.6 || esCombo(x.c))).sort((a, b) => a.c.pac - b.c.pac)[0];
      if (ci) { volar(`[data-t="gaseosa:${i}"]`, `[data-t="cliente:${ci.j}"]`, { tipo: 'gaseosa' }); ci.c.tomo = true; ci.c.pac = 1; D.gaseosa[i] = null; D.mozoEspera = espera; sucio = true; }
    });
    if (D.mozoEspera > 0) return;
    for (const f of fuentes) {
      // primero al que tiene menos paciencia
      const orden = D.clientes.map((c, i) => ({ c, i })).filter(x => x.c && !x.c.saliendo).sort((a, b) => a.c.pac - b.c.pac);
      for (const { c, i } of orden) {
        const ii = c.pedido.findIndex(p => coincide(p, f.cosa));
        if (ii >= 0) { if (f.cosa.tipo === 'plato') volverSucio(f.cosa.dish); entregar(i, ii, `[data-t="${f.t}"]`, f.cosa); f.sacar(); D.mozoEspera = espera; sucio = true; return; }
      }
    }
  }
}

// ---------- Minijuegos (PLAN-MINIJUEGOS.md) ----------
// Ventana encima de la cocina. Mientras está abierta, modo = 'mini' y la cocina queda quieta (lo decidió Lutte, 15/12/2026).
// La primera vez de cada uno es práctica: sin reloj y sin Mal. Si dudás CFG.mini.ayuda segundos, aparece la mano.
let mini = null;
const zonaXY = (m, e) => { const r = m.zona.getBoundingClientRect(), k = m.zona.offsetWidth / r.width; return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k }; };
function abrirMini(m) {
  const vistos = S.miniVistos || (S.miniVistos = {});
  Object.assign(m, { practica: !vistos[m.id], t: 0, quieto: 0, fallos: 0, listo: false, apreto: null });
  mini = m; modo = 'mini';
  const el = $('#mini');
  el.innerHTML = `<div class="mini-caja mini-${m.id}"><div class="mini-verbo">${m.verbo}</div>
    <div class="mini-zona">${m.html}${img('mano_senala', 'mini-mano')}</div>
    ${m.practica ? '' : '<div class="mini-tiempo"><i></i></div>'}<div class="mini-nota"></div></div>`;
  el.classList.add('visible');
  $('#consejo').style.display = 'none'; consejoTexto = ''; $('#mano-ayuda').style.display = 'none';
  Son.tocar('panel');
  m.zona = el.querySelector('.mini-zona');
  m.zona.addEventListener('pointerdown', e => { e.stopPropagation(); if (m.listo || e.button === 2) return; const p = zonaXY(m, e); m.apreto = { ...p, hizo: false }; m.quieto = 0; if (m.apretar(p)) m.apreto.hizo = true; });
  m.zona.addEventListener('pointermove', e => { if (!m.apreto || m.listo) return; if (m.mover && m.mover(zonaXY(m, e), m.apreto)) m.apreto.hizo = true; });
  const suelta = e => { const a = m.apreto; m.apreto = null; if (!a || m.listo || a.hizo) return; m.fallos++; Son.tocar('no'); m.errar && m.errar(); };
  m.zona.addEventListener('pointerup', suelta);
  m.zona.addEventListener('pointercancel', () => m.apreto = null);
}
function pasoMini(dt) {
  const m = mini; if (m.listo) return;
  m.t += dt; m.quieto += dt;
  if (!m.practica) {
    const b = $('#mini .mini-tiempo i'); if (b) b.style.width = Math.max(0, 100 * (1 - m.t / CFG.mini.tiempo)) + '%';
    if (m.t >= CFG.mini.tiempo) { m.agotado && m.agotado(); terminarMini('mal'); return; }
  }
  const mn = m.zona.querySelector('.mini-mano'), dest = m.siguiente && m.siguiente();
  const ver = dest && (m.practica || m.quieto >= CFG.mini.ayuda);
  mn.style.display = ver ? 'block' : 'none';
  if (ver) { mn.style.left = (dest.x - 40) + 'px'; mn.style.top = (dest.y - 84) + 'px'; }
}
// Nota: Perfecto (rápido y sin fallar), Bien o Mal. Con Mal el plato sale igual: solo baja la Propina.
function notaMini(m) { return m.fallos === 0 && m.t <= CFG.mini.perfecto ? 'perfecto' : m.fallos <= CFG.mini.fallos ? 'bien' : 'mal'; }
function terminarMini(nota) {
  const m = mini; if (!m || m.listo) return; m.listo = true;
  if (m.practica && nota === 'mal') nota = 'bien';
  S.miniVistos[m.id] = true; guardar();
  m.fin(nota);
  m.zona.querySelector('.mini-mano').style.display = 'none';
  const n = $('#mini .mini-nota'), mult = CFG.mini.propina[nota];
  n.className = 'mini-nota ' + nota;
  n.innerHTML = `<b>${{ perfecto: '¡Perfecto!', bien: 'Bien', mal: 'Mal' }[nota]}</b>${mult !== 1 ? `<span>Propina ×${String(mult).replace('.', ',')}</span>` : ''}`;
  Son.tocar(nota === 'mal' ? 'no' : nota === 'perfecto' ? 'completo' : 'listo');
  if (nota === 'perfecto') Fx.estrellitas('#mini .mini-nota b', 8);
  setTimeout(cerrarMini, CFG.mini.verNota * 1000);
}
function cerrarMini() {
  const el = $('#mini'); el.classList.remove('visible'); el.innerHTML = '';
  mini = null; if (modo === 'mini') modo = 'jugando'; if (D) D.quieto = 0; sucio = true;
}

// Cortar verdura: tocá cada línea punteada, o pasá el dedo de arriba abajo por la línea. Las líneas cambian de lugar cada vez.
function miniCortar(s, t) {
  const n = cortesTabla() + 1, vw = 340, x0 = (560 - vw) / 2, paso = vw / (n + 1);
  const xs = Array.from({ length: n }, (_, i) => Math.round(x0 + paso * (i + 1) + (Math.random() * 2 - 1) * paso * 0.25));
  const hechas = xs.map(() => false), color = s.tipo === 'tomate' ? '#e23b2e' : '#5fbf3a';
  const cerca = p => { let mejor = -1, d = CFG.mini.banda; xs.forEach((x, i) => { if (!hechas[i] && Math.abs(p.x - x) <= d) { d = Math.abs(p.x - x); mejor = i; } }); return p.y > 20 && p.y < 340 ? mejor : -1; };
  const cortar = i => {
    hechas[i] = true; m.quieto = 0;
    m.zona.querySelector('#mc-l' + i).classList.add('cortada');
    Son.tocar('corte', 1 + hechas.filter(Boolean).length * 0.08); Fx.chispas('#mc-l' + i, 6, color);
    if (hechas.every(Boolean)) { m.zona.querySelector('.mc-tabla').classList.add('lista'); terminarMini(notaMini(m)); }
    return true;
  };
  const m = {
    id: 'cortar', verbo: '¡Cortá!',
    html: `<div class="mc-tabla">${img('tabla', 'mc-fondo')}${img(s.tipo === 'lechuga' ? 'lechuga_entera' : 'tomate_entero', 'mc-verdura mc-entera')}${img(s.tipo, 'mc-verdura mc-cortada')}${xs.map((x, i) => `<div class="mc-linea" id="mc-l${i}" style="left:${x}px"></div>`).join('')}</div>`,
    siguiente: () => { const i = hechas.indexOf(false); return i < 0 ? null : { x: xs[i], y: 180 }; },
    apretar: p => { const i = cerca(p); return i >= 0 && cortar(i); },
    mover: (p, a) => { if (Math.abs(p.y - a.y) < 30) return false; const i = cerca(p); return i >= 0 && cortar(i); },
    errar: () => { const v = m.zona.querySelector('.mc-entera'); v.classList.remove('nop'); void v.offsetWidth; v.classList.add('nop'); },
    agotado: () => xs.forEach((x, i) => { if (!hechas[i]) { hechas[i] = true; m.zona.querySelector('#mc-l' + i).classList.add('cortada'); } }),
    fin: nota => { s.cortes = cortesTabla(); s.nota = nota; m.zona.querySelector('.mc-tabla').classList.add('lista'); sucio = true; },
  };
  abrirMini(m);
}

// ---------- Bucle ----------
let ultimo = performance.now();
function bucle(ahora) {
  const dt = Math.min(0.1, (ahora - ultimo) / 1000) * DBG.velocidad; ultimo = ahora;
  if (modo === 'jugando' && !D.cuenta) paso(dt);
  if (modo === 'mini' && mini) pasoMini(dt);
  const lug = D ? lugarDe(S.dia) : LUGARES[0];
  Son.ambienteMusical(modo, D ? D.clientes.filter(c => c && !c.saliendo).length : 0, !!D && modo === 'jugando' && !D.fin && duracion() - D.t <= 20,
    { tono: lug.tono, fiesta: !!D && D.fiesta && modo === 'jugando', pico: modo === 'jugando' && enHoraPico() });
  if (D && modo === 'jugando') efectosCocina(dt);
  if (D && (modo === 'jugando' || modo === 'pausa' || modo === 'inicioDia' || modo === 'mini')) {
    if (sucio) { dibujarCocina(); sucio = false; }
    Fx.reaplicar();
    actualizarBarras();
    dibujarConsejo();
    dibujarManoAyuda();
  }
  requestAnimationFrame(bucle);
}

// Espera hasta el próximo cliente: se acelera dentro del Día; la fiesta y la hora pico traen más gente; la ayuda dinámica, menos
function proximaLlegada() {
  let s = CFG.llegada(S.dia, D.t) / cargaDia(S.dia);
  if (enHoraPico()) s *= CFG.eventos.horaPicoLlegada;
  if (D.ayuda) s *= CFG.ayudaDinamica.llegada;
  if (D.evento === 'lluvia') s *= CFG.eventos.lluviaTanda; // de a tandas: llegan 3 juntos y después nada
  return s;
}

function paso(dt) {
  if (DBG.reloj) D.t += dt;
  if (!D.quieto && D.quieto !== 0) D.quieto = 0;
  D.quieto += dt;
  if (!D.fin && D.t >= duracion()) { D.fin = true; D.fila = []; avisar('¡Se terminó el día! Atendé a los que quedan.'); }
  if (!D.fin && DBG.llegada) {
    D.prox -= dt;
    if (D.prox <= 0) {
      const tanda = D.evento === 'lluvia' ? CFG.eventos.lluviaTanda : 1;
      for (let k = 0; k < tanda; k++) llegaCliente();
      if (tanda > 1) Son.tocar('trueno');
      D.prox = proximaLlegada();
    }
  }
  eventos(dt);

  // Fila en la puerta: la paciencia baja hasta la mitad; si se cumple el tiempo, se van (no cortan la Racha)
  D.fila = D.fila.filter(c => {
    c.espera += dt;
    if (DBG.paciencia && !opcion('sinApuro') && c.tipo !== 'critico') c.pac = 1 - 0.5 * Math.min(1, c.espera / CFG.fila.espera);
    if (c.espera >= CFG.fila.espera && !opcion('sinApuro')) { D.perdidos++; Son.tocar('rachaCorta'); sucio = true; if (c.tipo === 'critico') D.criticoOk = false; return false; }
    return true;
  });
  sentarFila();
  if (D.sucioPend > 0 && D.platos.some((d, j) => platoLibre(j))) { D.sucioPend--; ponerSucio(0); }

  D.clientes.forEach((c, i) => {
    if (!c || c.saliendo) return;
    // Sin apuro: los clientes no se van (la paciencia baja hasta 20 % y ahí se queda)
    if (DBG.paciencia) c.pac -= dt / c.total;
    if (opcion('sinApuro')) c.pac = Math.max(0.2, c.pac);
    if (c.pac <= 0) {
      c.pac = 0; c.saliendo = 'enojado'; D.perdidos++; const rachaAntes = D.racha; D.racha = 0; pista('se-fue', 'Se fue sin comer. No pagó.', 'cliente:' + i, 3); Son.tocar('enojo'); if (CFG.racha.some(([n]) => rachaAntes >= n)) Son.tocar('rachaCorta'); sucio = true;
      if (c.tipo === 'critico') D.criticoOk = false;
      setTimeout(() => { if (D.clientes[i] === c) { D.clientes[i] = null; sucio = true; } }, 600);
    }
  });

  const luz = hayLuz();
  // Lo quemado que queda en su estación se prende fuego (desde que existe la novedad). El fuego bloquea ese lugar.
  const avanzar = (arr, k, estado, v = 1) => arr.forEach((s, i) => {
    if (!s || s.fuego) return;
    const tipo = s.tipo, antes = estado(s.t, tipo);
    if (luz) s.t += dt * (typeof v === 'function' ? v(s) : v);
    const ahora = estado(s.t, tipo), sel = `[data-t="${k}:${i}"]`;
    if (antes !== ahora) {
      sucio = true;
      if (ahora === 'quemada') { Son.tocar('quema'); Fx.chispas(sel, 12); Fx.humo(sel); if (k === 'gaseosa') pista('rebalso', 'Se rebalsó. Tiralo al Tacho.', k + ':' + i); else if (k === 'freidora') pista('quemado', recetaActiva('fuego') ? 'Se quemaron. Tiralas al Tacho antes de que se prendan fuego.' : 'Se quemaron. Tiralas al Tacho.', k + ':' + i); else pista('quemado', recetaActiva('fuego') ? 'Se quemó. Tirala al Tacho antes de que se prenda fuego.' : 'Se quemó. Tirala al Tacho.', k + ':' + i); }
      else { Son.tocar('listo'); Fx.anillo(sel, '#3b8fe0'); Fx.estrellitas(sel, 3); }
    }
    // Jugosa → bien cocida: cambia el color de la barra; un anillo marrón lo avisa
    if (k === 'plancha' && tipo !== 'salchicha' && recetaActiva('punto') && ahora === 'cocida' && !s.bien && puntoDe(s.t) === 'bien') { s.bien = true; Fx.anillo(sel, '#7a4a28'); sucio = true; }
    if (ahora === 'quemada' && k !== 'gaseosa' && recetaActiva('fuego') && DBG.quema && luz) {
      s.qt = (s.qt || 0) + dt;
      if (s.qt >= CFG.fuego.tras) { s.fuego = true; sucio = true; Son.tocar('fuego'); Fx.chispas(sel, 20, '#ff9800'); pista('fuego', 'Fuego. Agarrá el Matafuego y hacé ' + clicsFuego() + (clicsFuego() > 1 ? ' clics' : ' clic') + ' en el fuego.', 'matafuego:0', 5); }
    }
  });
  avanzar(D.plancha, 'plancha', estadoPlancha);
  avanzar(D.horno, 'horno', estadoHorno);
  avanzar(D.gaseosa, 'gaseosa', estadoGaseosa);
  // Si algo listo está por quemarse y hay lugar en el Calentador, se cuenta una vez
  if (D.calentador.some(x => !x)) {
    const ap = (arr, p) => arr.some(s => s && !s.fuego && (s.tipo || 'carne') !== 'salchicha' && s.t >= p.coccion && p.quema - s.t < 3);
    if (!tiene('parrillero') && ap(D.plancha, tiemposPlancha())) pista('calentador', 'Pasala al Calentador. Ahí no se quema.', 'calentador:' + D.calentador.findIndex(x => !x));
    else if (ap(D.freidora, CFG.freidora)) pista('calentador', 'Pasalas al Calentador. Ahí no se queman.', 'calentador:' + D.calentador.findIndex(x => !x));
  }
  avanzar(D.freidora, 'freidora', estadoFreidora);
  ayudantes(dt);

  if (D.fin && D.clientes.every(c => !c)) terminarDia();
}

// Avisos de una línea arriba de la cocina (informan: placa plana)
function avisar(texto) { const a = $('#aviso'); if (a.textContent !== texto) a.textContent = texto; }
// Eventos del Día: hora pico, corte de luz avisado y lluvia
function eventos() {
  if (D.fin) return;
  const E = CFG.eventos;
  if (D.picoDesde != null) {
    const falta = D.picoDesde + E.horaPico - D.t;
    if (enHoraPico()) { if (!D.picoVisto) { D.picoVisto = true; Son.tocar('quedan20'); Fx.animar('#aviso', 'pop'); } avisar(`Hora pico: ${Math.ceil(falta)} s`); }
    else if (D.picoVisto && !D.picoFin) { D.picoFin = true; avisar(''); }
  }
  if (D.luzDesde != null) {
    const antes = D.luzDesde - D.t, dura = D.luzDesde + E.luzDura - D.t;
    if (antes > 0 && antes <= E.luzAviso) { const s = Math.ceil(antes); if (D.luzCuenta !== s) { D.luzCuenta = s; Son.tocar('luzAviso'); } avisar(`Se corta la luz en ${s} s. Nada cocina sin luz.`); }
    else if (!hayLuz()) { if (!D.luzCortada) { D.luzCortada = true; Son.tocar('luzCorte'); Son.callarLoops(); document.body.classList.add('sin-luz'); } avisar(`Sin luz: vuelve en ${Math.ceil(dura)} s`); }
    else if (D.luzCortada && !D.luzVolvio) { D.luzVolvio = true; Son.tocar('luzVuelve'); document.body.classList.remove('sin-luz'); avisar(''); }
  }
}

// ---------- Dibujo de comidas ----------
// Punto de la carne: ícono redondo (corte de carne) además del color: rosa = jugosa, marrón = bien cocida
const htmlPunto = p => p ? `<i class="punto punto-${p}"></i>` : '';
function htmlCosa(c, clase = '') {
  const t = c.tipo;
  if (t === 'plato' || t === 'hamburguesa' || t === 'pizza' || t === 'pancho') {
    const d = c.dish || c; // pedido o plato
    if (d.tipo === 'hamburguesa') return htmlBurger(d.capas, clase, d.punto);
    if (d.tipo === 'pancho') return `<div class="it ${clase}">${img(d.capas.length > 1 ? 'pancho' : 'pan_pancho', 'ing')}</div>`;
    const est = c.dish ? estadoHorno(d.t) : 'cocida';
    return htmlPizza(d.capas, est, clase);
  }
  return `<div class="it ${clase}">${img(IMGS[t] || t, 'ing')}${htmlPunto(c.punto)}</div>`;
}
const IMGS = { vaso: 'vaso_vacio', gaseosa: 'vaso_lleno', gaseosa_rebalsada: 'vaso_rebalsado' };
const img = (nombre, clase = '') => `<img class="${clase}" src="arte/${nombre}.png" draggable="false" alt="">`;
// Hamburguesa vista de costado: las capas se apilan con imágenes del mismo ancho
function htmlBurger(capas, clase, punto) {
  const orden = ['lechuga', 'tomate', 'queso', 'carne'];
  const medio = orden.filter(x => capas.includes(x)).map(x => img('capa_' + x, 'capa capa-' + x)).join('');
  return `<div class="it burger ${clase}">${img('capa_pan_tapa', 'capa capa-tapa')}${medio}${img('capa_pan_base', 'capa capa-base')}${htmlPunto(punto)}</div>`;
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
// Si una fila no entra en los 1200 px de la cocina, se achica entera (zoom) en vez de cortarse
function encajar(el) {
  el.style.zoom = '';
  const cs = getComputedStyle(el), gap = parseFloat(cs.columnGap) || 0, pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
  const hijos = [...el.children].filter(h => getComputedStyle(h).display !== 'none');
  const ancho = hijos.reduce((s, h) => s + h.offsetWidth, 0) + gap * Math.max(0, hijos.length - 1) + pad;
  const max = $('#cocina').clientWidth;
  if (ancho > max) el.style.zoom = (max / ancho).toFixed(3);
}
const fuegoHtml = s => s && s.fuego ? img('fuego', 'fuego') : '';
const claseEstado = (e, s) => (s && s.fuego) ? ' en-fuego' : e === 'cocida' ? ' listo' : e === 'quemada' ? ' quemada' : '';
const mejoraClase = id => tiene(id) ? ` mej mej-${nivel(id)}` : '';
function dibujarCocina() {
  const guia = calcularGuia();
  const g = t => guia.includes(t) ? ' guia' : '';
  const ins = { apurado: 'reloj_apurado', importante: 'corona', tranquilo: 'taza', critico: 'libreta' };

  // Fila en la puerta (arriba del mostrador) y clientes
  const fila = D.fila.length ? `<div id="fila" data-t="fila">${D.fila.map(c => `<div class="en-fila" data-f="${c.id}">${img(`cliente${c.cara}_normal`, 'cara')}${c.familia ? img(`cliente${c.cara2}_normal`, 'cara cara2') : ''}<div class="barrita"><i></i></div></div>`).join('')}</div>` : '';
  $('#clientes').innerHTML = fila + D.clientes.map((c, i) => {
    if (!c) return `<div class="cliente vacio${reservado(i) ? ' reservado' : ''}" data-t="cliente:${i}"></div>`;
    const anim = c.saliendo ? (c.saliendo === 'feliz' ? ' se-va-feliz' : ' se-va-enojado') : (c.nuevo ? ' llega' : '');
    c.nuevo = false;
    const items = c.pedido.map(p => `<div class="pedido-item${p.hecho ? ' hecho' : ''}">${htmlCosa(p, c.pedido.length > 1 ? 'mini-chico' : 'mini')}</div>`).join('');
    const insignia = ins[c.tipo] ? img(ins[c.tipo], 'insignia') : '';
    const combo = esCombo(c) ? img('bolsa_combo', 'combo-ico' + (c.tomo ? ' ok' : '')) : '';
    return `<div class="cliente${c.familia ? ' familia' : ''}${anim}${g('cliente:' + i)}" data-t="cliente:${i}">
      <div class="persona">${img(`cliente${c.cara}_normal`, 'cara')}</div>${c.familia ? `<div class="persona persona2">${img(`cliente${c.cara2}_normal`, 'cara cara2')}</div>` : ''}${insignia}${c.tomo ? img('vaso_lleno', 'tomo') : ''}
      <div class="globo">${items}${combo}</div>
      <div class="barra"><i></i></div></div>`;
  }).join('');

  // Cajones de las recetas activas
  $('#fila-ingredientes').innerHTML = CAJONES.filter(c => recetaActiva(c.receta) && !['papas', 'helado', 'gaseosa', 'licuado'].includes(c.receta))
    .map(c => `<div class="cajon${g('cajon:' + c.id)}" data-t="cajon:${c.id}">${htmlCosa({ tipo: cajonDa(c.id) }, 'mini')}</div>`).join('');

  // Mesada: Tabla, platos, Calentador, Pileta y Tacho
  const lugar = (k, i, contenido, extra = '') => `<div class="lugar${g(k + ':' + i)}${extra}" data-t="${k}:${i}">${contenido}<div class="prog"><i data-prog="${k}:${i}"></i></div></div>`;
  let m = tiene('mozo') ? img('mozo', 'ayudante ayudante-mozo') : '';
  if (recetaActiva('tabla')) m += `<div class="estacion tablacorte${mejoraClase('cuchillo')}"><h4>Tabla</h4><div class="lugares">${D.tabla.map((s, i) => {
    if (!s) return lugar('tabla', i, '');
    const listo = s.cortes >= cortesTabla();
    return lugar('tabla', i, htmlCosa({ tipo: listo ? s.tipo : s.tipo + (s.tipo === 'lechuga' ? '_entera' : '_entero') }, 'mini') + (listo ? '' : img('cuchillo', 'cuchillo')), listo ? ' listo' : '');
  }).join('')}</div></div>`;
  m += D.platos.map((d, i) => {
    const est = D.sucios[i] === 'sucio' ? ' sucio' : D.sucios[i] === 'fuera' ? ' sin-plato' : '';
    return `<div class="plato${est}${g('plato:' + i)}" data-t="plato:${i}">${D.sucios[i] === 'sucio' ? img('plato_sucio', 'plato-sucio') : d ? htmlCosa({ tipo: 'plato', dish: d }) : ''}</div>`;
  }).join('');
  m += `<div class="estacion calentador"><h4>Calentador</h4><div class="lugares">${D.calentador.map((x, i) => `<div class="lugar${g('calentador:' + i)}${x ? ' listo' : ''}" data-t="calentador:${i}">${x ? htmlCosa(x, 'mini') : ''}</div>`).join('')}</div></div>`;
  if (recetaActiva('sucios')) m += `<div class="estacion pileta"><h4>${tiene('lavaplatos') ? img('lavaplatos', 'ayudante') : ''}Pileta</h4><div class="lugares">${D.pileta.map((s, i) => lugar('pileta', i, s ? img('plato_sucio', 'plato-sucio') : '')).join('')}</div></div>`;
  if (recetaActiva('fuego')) m += `<div class="estacion matafuego"><h4>Matafuego</h4><div class="lugares"><div class="lugar${g('matafuego:0')}" data-t="matafuego:0">${mano?.tipo === 'matafuego' ? '' : img('matafuego')}</div></div></div>`;
  m += `<div class="estacion tacho"><h4>Tacho</h4><div class="lugares"><div class="lugar${g('tacho:0')}" data-t="tacho:0">${img("tacho")}</div></div></div>`;
  $('#fila-platos').innerHTML = m;

  // Estaciones
  let h = '';
  h += `<div class="estacion plancha${nivel('planchaR') >= nivel('plancha3') ? mejoraClase('planchaR') : mejoraClase('plancha3')}"><h4>${tiene("parrillero") ? img("parrillero", "ayudante") : ""}Plancha</h4><div class="lugares">${D.plancha.map((s, i) => {
    if (!s) return lugar('plancha', i, '');
    const e = estadoPlancha(s.t, s.tipo);
    return lugar('plancha', i, htmlCosa(cosaPlancha(s), 'mini') + fuegoHtml(s), claseEstado(e, s));
  }).join('')}</div></div>`;
  if (recetaActiva('pizza')) h += `<div class="estacion horno${mejoraClase('hornoR')}"><h4>Horno</h4><div class="lugares">${D.horno.map((d, i) => {
    if (!d) return lugar('horno', i, '');
    const e = estadoHorno(d.t);
    return lugar('horno', i, htmlCosa({ tipo: 'plato', dish: d }, 'mini') + fuegoHtml(d), claseEstado(e, d));
  }).join('')}</div></div>`;
  if (recetaActiva('papas')) h += `<div class="estacion freidora${mejoraClase('freidora2')}"><h4>Freidora</h4><div class="lugares">
    <div class="cajon cajon-est${g('cajon:papas')}" data-t="cajon:papas">${htmlCosa({ tipo: 'papas_crudas' }, 'mini')}</div>
    ${D.freidora.map((s, i) => {
      if (!s) return lugar('freidora', i, '');
      const e = estadoFreidora(s.t);
      return lugar('freidora', i, htmlCosa({ tipo: { cruda: 'papas_crudas', cocida: 'papas', quemada: 'papas_quemadas' }[e] }, 'mini') + fuegoHtml(s), claseEstado(e, s));
    }).join('')}</div></div>`;
  if (recetaActiva('helado')) h += `<div class="estacion maquina"><h4>${tiene("heladero") ? img("heladero", "ayudante") : ""}Helado</h4><div class="lugares">
    <div class="cajon cajon-est${g('cajon:cucurucho')}" data-t="cajon:cucurucho">${htmlCosa({ tipo: 'cucurucho' }, 'mini')}</div>
    <div class="lugar${g('maquina:0')}" data-t="maquina:0">${img("maquina_helado")}${D.maquina[0] ? `<span class="servido">${htmlCosa({ tipo: 'helado' }, 'mini')}</span>` : ''}</div></div></div>`;
  if (recetaActiva('gaseosa')) h += `<div class="estacion gaseosa${mejoraClase('canilla')}"><h4>Gaseosa</h4><div class="lugares">
    <div class="cajon cajon-est${g('cajon:vaso')}" data-t="cajon:vaso">${htmlCosa({ tipo: 'vaso' }, 'mini')}</div>
    ${D.gaseosa.map((s, i) => {
      if (!s) return lugar('gaseosa', i, '');
      const e = estadoGaseosa(s.t);
      return lugar('gaseosa', i, htmlCosa({ tipo: { cruda: 'vaso', cocida: 'gaseosa', quemada: 'gaseosa_rebalsada' }[e] }, 'mini'), claseEstado(e, s));
    }).join('')}</div></div>`;
  if (recetaActiva('licuado')) h += `<div class="estacion licuadora"><h4>Licuadora</h4><div class="lugares">
    <div class="cajon cajon-est${g('cajon:frutilla')}" data-t="cajon:frutilla">${htmlCosa({ tipo: 'frutilla' }, 'mini')}</div>
    ${D.licuadora.map((s, i) => {
      if (!s) return lugar('licuadora', i, '');
      const listo = s.vueltas >= CFG.licuadora;
      return lugar('licuadora', i, htmlCosa({ tipo: listo ? 'licuado' : 'frutilla' }, 'mini'), listo ? ' listo' : '');
    }).join('')}</div></div>`;

  $('#fila-estaciones').innerHTML = h;
  ['#fila-ingredientes', '#fila-platos', '#fila-estaciones'].forEach(s => encajar($(s)));
}

// Barras que cambian cada cuadro: paciencia, cocción, reloj y plata
// Cara en 4 tramos: contento, normal, impaciente (gota de sudor y golpea el pie) y enojado
const animo = c => c.saliendo === 'feliz' || (!c.saliendo && c.pac > 0.6) ? 'feliz' : c.saliendo === 'enojado' ? 'enojado' : c.pac > 0.4 ? 'normal' : c.pac > 0.2 ? 'impaciente' : 'enojado';
function actualizarBarras() {
  D.clientes.forEach((c, i) => {
    if (!c) return;
    const el = document.querySelector(`[data-t="cliente:${i}"]`); if (!el) return;
    const bar = el.querySelector('.barra i');
    if (bar) { bar.style.width = (c.pac * 100) + '%'; bar.style.background = c.pac > 0.6 ? '#3cb357' : c.pac > 0.4 ? '#f0b429' : c.pac > 0.2 ? '#ff8a3d' : '#e23b2e'; }
    const a = animo(c);
    el.classList.toggle('apura', !c.saliendo && a !== 'feliz' && a !== 'normal');
    el.classList.toggle('sudor', !c.saliendo && a === 'impaciente');
    const m = a === 'impaciente' ? 'normal' : a;
    el.querySelectorAll('.cara').forEach(cara => { const n = cara.classList.contains('cara2') ? c.cara2 : c.cara, src = `arte/cliente${n}_${m}.png`; if (!cara.src.endsWith(src)) cara.src = src; });
  });
  D.fila.forEach(c => { const b = document.querySelector(`#fila [data-f="${c.id}"] i`); if (b) b.style.width = (c.pac * 100) + '%'; });
  const prog = (k, arr, tiempos, val = s => s.t) => arr.forEach((s, i) => {
    const el = document.querySelector(`[data-prog="${k}:${i}"]`); if (!el) return;
    const lug = el.closest('.lugar');
    if (!s) { el.style.width = 0; lug.classList.remove('peligro'); return; }
    const p = typeof tiempos === 'function' ? tiempos(s) : tiempos, t = val(s);
    if (s.fuego) { el.style.width = '100%'; el.style.background = '#ff5722'; lug.classList.remove('peligro'); return; }
    if (t < p.coccion) { el.style.width = (t / p.coccion * 100) + '%'; el.style.background = '#f5c542'; lug.classList.remove('peligro'); return; }
    // Carne con punto: primero la barra rosa (jugosa), después la marrón (bien cocida)
    if (k === 'plancha' && (s.tipo || 'carne') === 'carne' && recetaActiva('punto')) {
      const j = p.coccion + CFG.punto.jugosa;
      if (t < j) { el.style.width = ((t - p.coccion) / CFG.punto.jugosa * 100) + '%'; el.style.background = '#ff6f91'; lug.classList.remove('peligro'); return; }
      if (tiene('parrillero')) { el.style.width = '100%'; el.style.background = '#8d5a2b'; return; }
      if (t < p.quema) { el.style.width = ((t - j) / (p.quema - j) * 100) + '%'; el.style.background = '#8d5a2b'; lug.classList.toggle('peligro', p.quema - t < 3); return; }
    }
    if (k === 'plancha' && (s.tipo || 'carne') === 'carne' && tiene('parrillero')) { el.style.width = '100%'; el.style.background = '#3cb357'; return; }
    if (t < p.quema) { el.style.width = ((t - p.coccion) / (p.quema - p.coccion) * 100) + '%'; el.style.background = '#ff7a00'; lug.classList.toggle('peligro', p.quema - t < 3); }
    else { el.style.width = '100%'; el.style.background = '#222'; lug.classList.remove('peligro'); }
  });
  prog('plancha', D.plancha, s => tiemposPlancha(s.tipo));
  prog('horno', D.horno, tiemposHorno());
  prog('freidora', D.freidora, CFG.freidora);
  const ll = llenadoGaseosa();
  prog('gaseosa', D.gaseosa, { coccion: ll, quema: ll + CFG.gaseosa.quema - CFG.gaseosa.coccion });
  const clics = (k, arr, hecho, total) => arr.forEach((s, i) => { const el = document.querySelector(`[data-prog="${k}:${i}"]`); if (el) { el.style.width = s ? Math.min(100, hecho(s) / total() * 100) + '%' : 0; el.style.background = '#f5c542'; } });
  clics('tabla', D.tabla, s => s.cortes, cortesTabla);
  clics('licuadora', D.licuadora, s => s.vueltas, () => CFG.licuadora);
  clics('pileta', D.pileta, s => s.lavado, () => CFG.lavar);
  const hoy = Math.round(D.ventas + D.propinas - D.enVuelo), meta = CFG.meta(S.dia);
  const nE = estrellasDe(hoy), clE = nE + '';
  festejarEstrellas(nE);
  const est = $('#hud .estrellas'); if (est.dataset.n !== clE) { est.dataset.n = clE; est.innerHTML = [0, 1, 2].map(k => img(k < nE ? 'estrella_llena' : 'estrella_vacia', k < nE ? 'llena' : '')).join(''); }
  const rr = $('#hud-racha'), m = multRacha(), txt = m > 1 ? `Racha ×${String(m).replace('.', ',')}` : '';
  if (rr.textContent !== txt) { rr.textContent = txt; rr.classList.remove('sube'); void rr.offsetWidth; if (txt) rr.classList.add('sube'); }
  $('#hud .dia').textContent = `Día ${S.dia}`;
  $('#hud .reloj i').style.width = (Math.max(0, 1 - D.t / duracion()) * 100) + '%';
  $('#hud .tiempo').classList.toggle('apuro', !D.fin && duracion() - D.t <= 20);
  $('#hud .plata').innerHTML = `<span class="${hoy >= meta ? 'ok' : ''}">$${hoy}</span> / $${meta}${hoy >= meta ? ' ✔' : ''}`;
  $('#hud .meta i').style.width = Math.min(100, hoy / meta * 100) + '%';
}

// ---------- Efectos de la cocina (cada cuadro) ----------
// Vapor sobre lo listo, humo sobre lo quemado, llamas sobre el fuego, tic-tac 2 s antes de quemarse, chisporroteo y burbujeo,
// aviso de los últimos 20 s y el pie que golpea del cliente impaciente.
function efectosCocina(dt) {
  const est = (arr, k, estado) => arr.forEach((s, i) => {
    if (!s) return;
    const e = estado(s.t, s.tipo), sel = `[data-t="${k}:${i}"]`;
    if (s.fuego) { if (Math.random() < dt * 8) Fx.chispas(sel, 2, '#ff9800'); if (Math.random() < dt * 4) Fx.humo(sel); return; }
    if (e === 'cocida' && Math.random() < dt * 4) Fx.vapor(sel);
    if (e === 'quemada' && Math.random() < dt * 5) Fx.humo(sel);
  });
  est(D.plancha, 'plancha', estadoPlancha); est(D.horno, 'horno', estadoHorno); est(D.freidora, 'freidora', estadoFreidora);
  // tic-tac: cuando algo está a 2 s o menos de quemarse (el lugar ya titila en naranja)
  const porQuemar = (arr, p, v = 1) => arr.some(s => s && !s.fuego && s.t >= p(s).coccion && (p(s).quema - s.t) / v <= 2);
  const peligro = porQuemar(D.plancha.filter(s => s && !(tiene('parrillero') && (s.tipo || 'carne') === 'carne')), s => tiemposPlancha(s.tipo)) || porQuemar(D.horno, () => tiemposHorno()) || porQuemar(D.freidora, () => CFG.freidora);
  if (DBG.quema && peligro && hayLuz()) { D.ticT -= dt; if (D.ticT <= 0) { Son.tocar('tic'); D.ticT = 0.5; } } else D.ticT = 0;
  const luz = hayLuz() ? 1 : 0;
  Son.loop('plancha', luz * D.plancha.filter(s => s && !s.fuego && estadoPlancha(s.t, s.tipo) !== 'quemada').length);
  Son.loop('freidora', luz * D.freidora.filter(s => s && !s.fuego && estadoFreidora(s.t) !== 'quemada').length);
  if (!D.avisoFinal && !D.fin && duracion() - D.t <= 20) { D.avisoFinal = true; Son.tocar('quedan20'); Fx.animar('#hud .tiempo', 'pop'); }
  D.clientes.forEach(c => {
    if (!c || c.saliendo) return;
    if (c.pac <= 0.4 && !D.impacientes[c.id]) { D.impacientes[c.id] = 1; Son.tocar('impaciente'); }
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
const umbrales = () => CFG.estrellas.map(f => Math.round(CFG.meta(S.dia) * f / CFG.estrellas[0]));
const estrellasDe = plata => umbrales().filter(u => plata >= u).length;

// ---------- Guía: marca lo próximo que hay que tocar en la receta nueva ----------
function calcularGuia() { const r = pasoGuia(); return r ? r.t : []; }
// Devuelve { t: [objetivos a marcar], texto } para el próximo paso de la receta nueva.
// Textos: máximo 8 palabras, verbo primero, un paso por vez (ver INVESTIGACION.md, tutorial).
const ART = { vaso: 'un vaso', pan: 'el pan', carne: 'la carne', lechuga: 'la lechuga', tomate: 'el tomate', queso: 'el queso', masa: 'la masa', salsa: 'la salsa', pepperoni: 'el pepperoni', papas: 'las papas', cucurucho: 'un cucurucho', panpancho: 'el pan de pancho', salchicha: 'una salchicha', frutilla: 'una frutilla' };
function pasoGuia() {
  if (!D || modo !== 'jugando' || !DBG.guia) return null;
  const tg = guiaTabla(); if (tg) return tg;
  if (D.nueva === 'gaseosa' && !D.guiaHecha) return guiaGaseosa();
  if (!D.nueva || D.guiaHecha || D.nueva === 'gaseosa') return null;
  const ci = D.clientes.findIndex(c => c && !c.saliendo && c.pedido.some(p => !p.hecho && p.tipo === D.nueva));
  if (ci < 0) return null;
  return pasoPara(ci, D.clientes[ci].pedido.find(p => !p.hecho && p.tipo === D.nueva));
}
// El próximo paso para servirle un plato a un cliente (lo usan la guía y la mano que señala)
function pasoPara(ci, item) {
  const cli = 'cliente:' + ci, h = mano, primera = S.dia === 1;
  const P = (t, texto, ancla) => ({ t: [].concat(t), texto, ancla });
const ocupado = (arr, k) => k + ':' + Math.max(0, arr.findIndex(Boolean));
  const agarrar = x => P('cajon:' + x, primera && x === 'pan' ? 'Hacé clic en el pan para agarrarlo.' : `Agarrá ${ART[x]}.`);
  const libres = (arr, k) => arr.map((s, i) => !s ? k + ':' + i : null).filter(Boolean);
  const platoCon = f => D.platos.findIndex(d => d && f(d));
  const platoLibre = () => 'plato:' + Math.max(0, D.platos.findIndex((d, i) => !d && !D.sucios[i]));
  const alCliente = P(cli, 'Llevá el pedido al cliente.');
  if (item.tipo === 'helado') {
    if (h?.tipo === 'helado') return alCliente;
    if (h?.tipo === 'cucurucho') return P('maquina:0', 'Llevá el cucurucho a la máquina.');
    if (!h && D.maquina[0]) return P('maquina:0', 'Listo. Agarrá el helado.');
    return agarrar('cucurucho');
  }
  if (item.tipo === 'papas') {
    if (h?.tipo === 'papas') return alCliente;
    if (h?.tipo === 'papas_crudas') return P(libres(D.freidora, 'freidora'), 'Ponelas en la Freidora.');
    const calP = D.calentador.findIndex(x => x && x.tipo === 'papas');
    if (!h && calP >= 0) return P('calentador:' + calP, 'Agarrá las papas del Calentador.');
    const lista = D.freidora.findIndex(s => s && estadoFreidora(s.t) === 'cocida');
    if (lista >= 0) return P('freidora:' + lista, 'Listas. Sacalas de la Freidora.');
    if (D.freidora.some(Boolean)) return P([], 'Esperá a que la barra se llene.', ocupado(D.freidora, 'freidora'));
    return agarrar('papas');
  }
  if (item.tipo === 'hamburguesa') {
    if (h?.tipo === 'plato' && h.dish.tipo === 'hamburguesa') return mismas(h.dish.capas, item.capas) && (!item.punto || h.dish.punto === item.punto) ? alCliente : P('tacho:0', 'No es lo que pidió. Tirala al Tacho.');
    const pi = platoCon(d => d.tipo === 'hamburguesa');
    if (h?.tipo === 'pan') return P(platoLibre(), 'Hacé clic en un plato para dejarlo.');
    if (pi < 0) return h ? null : agarrar('pan');
    const d = D.platos[pi], falta = item.capas.filter(x => !d.capas.includes(x));
    if (d.capas.includes('carne') && item.punto && d.punto !== item.punto) return h ? null : P('plato:' + pi, 'No es el punto que pidió. Tirala al Tacho.');
    if (!falta.length) return P('plato:' + pi, 'Lista. Agarrá el plato.');
    if (h?.tipo === 'carne' && item.punto && h.punto !== item.punto) return P('tacho:0', 'No es el punto que pidió. Tirala al Tacho.');
    if (h && falta.includes(h.tipo)) return P('plato:' + pi, h.tipo === 'carne' ? 'Ponela sobre el pan.' : `Poné ${ART[h.tipo]} en el plato.`);
    if (h?.tipo === 'carne_cruda') return P(libres(D.plancha, 'plancha'), 'Ponela en la Plancha.');
    if (h && ENTEROS[h.tipo] && falta.includes(ENTEROS[h.tipo])) return D.tabla[0] ? null : P('tabla:0', h.tipo === 'lechuga_entera' ? 'Cortala en la Tabla.' : 'Cortalo en la Tabla.');
    if (h) return null;
    const tb = D.tabla[0];
    if (tb && falta.includes(tb.tipo)) return P('tabla:0', tb.cortes < cortesTabla() ? 'Hacé clic en la Tabla para cortar.' : tb.tipo === 'lechuga' ? 'Cortada. Agarrala.' : 'Cortado. Agarralo.');
    if (falta.includes('carne')) {
      const cal = D.calentador.findIndex(x => x && x.tipo === 'carne' && (!item.punto || x.punto === item.punto));
      if (cal >= 0) return P('calentador:' + cal, 'Agarrá la carne del Calentador.');
      const carnes = D.plancha.map((s, i) => ({ s, i })).filter(x => x.s && !x.s.fuego && (x.s.tipo || 'carne') === 'carne' && estadoPlancha(x.s.t) === 'cocida');
      const justa = carnes.find(x => !item.punto || puntoDe(x.s.t) === item.punto);
      if (justa) return P('plancha:' + justa.i, item.punto === 'jugosa' ? 'Jugosa. Sacala ahora.' : 'Lista. Sacala de la Plancha.');
      if (carnes.length && item.punto === 'bien') return P([], 'Esperá a que la barra se ponga marrón.', 'plancha:' + carnes[0].i);
      if (!D.plancha.some(s => s && (s.tipo || 'carne') === 'carne')) return D.plancha.some(s => !s) ? agarrar('carne') : null;
      const otro = falta.find(x => x !== 'carne');
      return otro ? P('cajon:' + otro, `Mientras se cocina, agarrá ${ART[otro]}.`) : P([], 'Esperá a que la barra se llene.', ocupado(D.plancha, 'plancha'));
    }
    return agarrar(falta[0]);
  }
  if (item.tipo === 'pancho') {
    if (h?.tipo === 'plato' && h.dish.tipo === 'pancho') return h.dish.capas.length === 2 ? alCliente : null;
    const pi = platoCon(d => d.tipo === 'pancho');
    if (h?.tipo === 'pan_pancho') return P(platoLibre(), 'Dejalo en un plato.');
    if (pi < 0) return h ? null : agarrar('panpancho');
    if (D.platos[pi].capas.length === 2) return P('plato:' + pi, 'Listo. Agarrá el plato.');
    if (h?.tipo === 'salchicha') return P('plato:' + pi, 'Ponela en el pan.');
    if (h?.tipo === 'salchicha_cruda') return P(libres(D.plancha, 'plancha'), 'Ponela en la Plancha.');
    if (h) return null;
    const cal = D.calentador.findIndex(x => x && x.tipo === 'salchicha');
    if (cal >= 0) return P('calentador:' + cal, 'Agarrá la salchicha del Calentador.');
    const lista = D.plancha.findIndex(s => s && !s.fuego && s.tipo === 'salchicha' && estadoPlancha(s.t, 'salchicha') === 'cocida');
    if (lista >= 0) return P('plancha:' + lista, 'Lista. Sacala de la Plancha.');
    const coc = D.plancha.findIndex(s => s && s.tipo === 'salchicha');
    if (coc >= 0) return P([], 'Esperá a que la barra se llene.', 'plancha:' + coc);
    return agarrar('salchicha');
  }
  if (item.tipo === 'licuado') {
    if (h?.tipo === 'licuado') return alCliente;
    if (h?.tipo === 'frutilla') return P('licuadora:0', 'Ponela en la Licuadora.');
    const s = D.licuadora[0];
    if (s && s.vueltas >= CFG.licuadora) return P('licuadora:0', 'Listo. Agarrá el licuado.');
    if (s) { const f = CFG.licuadora - s.vueltas; return P('licuadora:0', f === 1 ? 'Un clic más.' : s.vueltas ? `${f} clics más.` : `Hacé clic en la Licuadora ${f} veces.`); }
    return h ? null : agarrar('frutilla');
  }
  if (item.tipo === 'pizza') {
    if (h?.tipo === 'plato' && h.dish.tipo === 'pizza') {
      const e = estadoHorno(h.dish.t);
      if (e === 'cocida') return alCliente;
      if (e === 'cruda' && mismas(h.dish.capas, item.capas)) return P(libres(D.horno, 'horno'), 'Metela en el Horno.');
      return null;
    }
    const hq = D.horno.findIndex(d => d && !d.fuego && estadoHorno(d.t) === 'quemada');
    if (hq >= 0) return h ? null : P('horno:' + hq, 'Se quemó. Sacala y tirala al Tacho.');
    const hi = D.horno.findIndex(d => d && estadoHorno(d.t) === 'cocida');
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

// ---------- Mano que señala ----------
// Si pasan 5 s sin que hagas nada y hay un pedido esperando, una mano señala el próximo paso (sin texto). Se va al primer clic.
function dibujarManoAyuda() {
  const el = $('#mano-ayuda');
  let a = null;
  if (modo === 'jugando' && D && DBG.guia && !D.cuenta && D.quieto > CFG.mano && !pasoGuia()) {
    const orden = D.clientes.map((c, i) => ({ c, i })).filter(x => x.c && !x.c.saliendo && x.c.pedido.some(p => !p.hecho)).sort((x, y) => x.c.pac - y.c.pac);
    for (const { c, i } of orden) {
      const r = pasoPara(i, c.pedido.find(p => !p.hecho));
      const t = r && (r.t[0] || r.ancla);
      if (t) { a = document.querySelector(`[data-t="${t}"]`); if (a) break; }
    }
  }
  if (!a) { el.style.display = 'none'; return; }
  const b = $('#escenario').getBoundingClientRect(), s = b.width / 1600, r = a.getBoundingClientRect();
  el.style.display = 'block';
  el.style.left = ((r.left - b.left + r.width / 2) / s - 40) + 'px';
  el.style.top = ((r.top - b.top) / s - 84) + 'px';
}

// ---------- Efectos visuales ----------
let escala = 1;
// Con el dedo, lo que tenés en la mano se dibuja más arriba para que el dedo no lo tape
function moverMano(e) { const m = $('#mano'); m.style.left = e.clientX + 'px'; m.style.top = (e.clientY - (e.pointerType === 'touch' ? 70 * escala * 2 : 0)) + 'px'; dibujarMano(); }
let manoDibujada = null;
function dibujarMano() {
  const m = $('#mano'), clave = mano ? JSON.stringify([mano.tipo, mano.dish, mano.punto]) : '';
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
// Texto flotante de otro color, un poco más arriba (Combo, Regalo, crítico)
function flotanteEn(sel, texto, color) {
  const el = document.querySelector(sel); if (!el) return;
  const f = document.createElement('div'); f.className = 'flotante'; f.textContent = texto; f.style.color = color;
  f.style.left = '120px'; f.style.top = el.offsetTop + 'px';
  $('#escenario').appendChild(f); setTimeout(() => f.remove(), 1000);
}

// ---------- Pantallas ----------
function capa(html) {
  const c = $('#capa'); if (html) { Son.tocar('panel'); $('#consejo').style.display = 'none'; consejoTexto = ''; $('#mano-ayuda').style.display = 'none'; }
  c.innerHTML = html; c.classList.toggle('visible', !!html);
}
// El Chef habla solo entre Días, nunca durante la acción (ver INVESTIGACION.md, 14/12/2026). Globo plano: informa, no es botón.
const chefHtml = (lineas, cara = 'normal') => lineas.length ? `<div class="chef">${img('chef_' + cara, 'chef-cara')}<div class="chef-dice">${lineas.map(l => `<p>${l}</p>`).join('')}</div></div>` : '';
const clicPalabra = () => tactil ? 'Tocá' : 'Hacé clic';

function pantallaTitulo() {
  modo = 'titulo'; $('#hud').style.visibility = 'hidden';
  const hayPartida = S.dia > 1 || S.plata > 0, r = S.record || { dia: 1, plata: 0 };
  capa(`<div class="panel"><img class="logo" src="arte/logo.png" alt="Cocina Rápida" draggable="false">
    ${hayPartida ? `<button class="btn" id="b-seguir">Seguir (día ${S.dia})</button><br><button class="btn sec" id="b-nueva">Partida nueva</button>`
                 : `<button class="btn" id="b-jugar">JUGAR</button>`}
    <br><button class="btn sec" id="b-opciones">Opciones</button>
    ${r.dia > 1 ? `<p class="sutil record">Récord: Día ${r.dia} · $${r.plata} en un Día</p>` : ''}</div>`);
  const ir = () => { Son.iniciar(); prepararDia(); };
  $('#b-jugar')?.addEventListener('click', ir);
  $('#b-seguir')?.addEventListener('click', ir);
  $('#b-nueva')?.addEventListener('click', () => { S = nuevaPartida(); guardar(); ir(); });
  $('#b-opciones').onclick = () => { Son.iniciar(); pantallaOpciones(pantallaTitulo); };
}

// Qué dice el Chef al empezar el Día: la novedad primero; si no hay, la fiesta, el lugar nuevo, el evento o una línea suelta.
function lineasChef() {
  const d = S.dia, nov = NOVEDADES.find(n => n.desde === d), rec = MENU.find(m => m.desde === d), lug = lugarDe(d), l = [];
  if (d === 1) l.push('¡Hola! Soy el Chef. Hoy abrimos el Carrito. Te enseño a hacer hamburguesas.');
  else if (rec) l.push(`Hoy estrenamos ${{ helado: 'el helado', papas: 'las papas fritas', pizza: 'la pizza', pancho: 'el pancho', licuado: 'el licuado' }[rec.id]}. Te muestro cómo se hace.`);
  else if (nov) l.push(nov.chef);
  else if (D.fiesta) l.push('¡Día de fiesta! Viene mucha gente y la Meta es más alta. Si llegás, cobrás el Sueldo.');
  else if (D.evento) l.push(NOVEDADES.find(n => n.id === D.evento).chef);
  else if (D.critico) l.push(NOVEDADES.find(n => n.id === 'critico').chef);
  else l.push(elegir(['Los clientes ya están en la puerta. ¡A cocinar!', 'Hoy sale todo bien, vas a ver.', 'Prendé la Plancha, que arrancamos.', 'Si te trabás, mirá el globo de cada cliente.']));
  if (d > 1 && d % CFG.semana === 1) l.push(`¡Nos mudamos ${aLugar(lug)}! Hoy viene menos gente para que te acomodes.`);
  if (D.regalo) l.push('¡Volviste! Tu primera Propina de hoy vale el doble.');
  if ((S.criticoHasta || 0) >= d) l.push(`El crítico habló bien de vos: la Propina vale más hasta el Día ${S.criticoHasta}.`);
  return l;
}
function prepararDia() {
  nuevoDia(); modo = 'inicioDia'; $('#hud').style.visibility = 'visible'; $('#aviso').textContent = ''; document.body.classList.remove('sin-luz');
  aplicarLugar();
  const nueva = MENU.find(m => m.desde === S.dia), novedad = NOVEDADES.find(n => n.desde === S.dia);
  const muestra = nueva && { hamburguesa: { tipo: 'hamburguesa', capas: ['pan', 'carne', 'lechuga', 'tomate', 'queso'] }, pizza: { tipo: 'pizza', capas: ['masa', 'salsa', 'queso', 'pepperoni'] }, helado: { tipo: 'helado' }, papas: { tipo: 'papas' }, pancho: { tipo: 'pancho', capas: ['pan_pancho', 'salchicha'] }, licuado: { tipo: 'licuado' } }[nueva.id];
  capa(`<div class="panel inicio"><h2>Día ${S.dia}${D.fiesta ? ' · Día de fiesta' : ''}</h2>
    <p class="grande">Meta: $${CFG.meta(S.dia)}</p>
    ${nueva ? `<div class="nuevo-menu">${htmlCosa(muestra)}<p class="grande">Nuevo en el menú: ${nueva.nombre}</p></div>` : ''}
    ${novedad ? `<div class="nuevo-menu">${img(novedad.img, 'novedad')}<p class="grande">${novedad.titulo}</p></div>` : ''}
    ${chefHtml(lineasChef(), D.fiesta || S.dia % CFG.semana === 1 ? 'feliz' : 'normal')}
    <p class="empezar">${clicPalabra()} para empezar</p></div>`);
  sucio = true;
}
function empezarDia() { Son.iniciar(); capa(''); modo = 'jugando'; sucio = true; if (D.fiesta) { Fx.confeti(null, 80); Son.tocar('confeti'); } }

function pausar() {
  if (modo !== 'jugando') return;
  if (D.cuenta) { D.cuenta = 0; $('#cuenta').style.display = 'none'; }
  cancelar(); modo = 'pausa';
  capa(`<div class="panel"><h2>Pausa</h2>
    <button class="btn" id="b-volver">Seguir</button><br>
    <button class="btn sec" id="b-opciones">Opciones</button><button class="btn sec" id="b-reiniciar">Reiniciar día</button></div>`);
  $('#b-volver').onclick = volverDePausa;
  $('#b-opciones').onclick = () => pantallaOpciones(() => { modo = 'jugando'; pausar(); });
  $('#b-reiniciar').onclick = () => prepararDia();
}
// Al volver de la Pausa: 3, 2, 1 y recién ahí sigue el reloj
let cuentaId = 0;
function volverDePausa() {
  capa(''); modo = 'jugando'; D.cuenta = 3;
  const el = $('#cuenta'), id = ++cuentaId;
  const tic = () => {
    if (id !== cuentaId) return;
    if (modo !== 'jugando') { el.style.display = 'none'; D.cuenta = 0; return; }
    if (D.cuenta <= 0) { el.style.display = 'none'; D.cuenta = 0; D.quieto = 0; return; }
    el.textContent = D.cuenta; el.style.display = 'flex'; Fx.animar('#cuenta', 'pop'); Son.tocar('cuenta', Son.semi(3 - D.cuenta));
    D.cuenta--; setTimeout(tic, 700);
  };
  tic();
}

// Opciones: filas "nombre + SÍ / NO" (interruptores grandes en vez de deslizadores, ver INVESTIGACION.md). Se guardan al tocar.
const OPCIONES = [
  { k: 'sinApuro', nombre: 'Sin apuro', info: 'Los clientes no se van y tenés 1 minuto más por Día.' },
  { k: 'musica', nombre: 'Música' },
  { k: 'sonidos', nombre: 'Sonidos' },
  { k: 'letraGrande', nombre: 'Letra grande' },
  { k: 'menosMov', nombre: 'Menos movimiento' },
];
const leerOpcion = k => k === 'musica' ? !opcion('sinMusica') : k === 'sonidos' ? !opcion('sinSonidos') : k === 'menosMov' ? !!S.menosMov : opcion(k);
function cambiarOpcion(k) {
  S.op = S.op || {};
  if (k === 'musica') S.op.sinMusica = !S.op.sinMusica;
  else if (k === 'sonidos') S.op.sinSonidos = !S.op.sinSonidos;
  else if (k === 'menosMov') S.menosMov = !S.menosMov;
  else S.op[k] = !S.op[k];
  if (k === 'sinApuro' && D) D.duracion = CFG.duracionDia + (opcion('sinApuro') ? CFG.sinApuroExtra : 0);
  guardar(); aplicarOpciones(); Son.volumen(); Son.tocar('agarrar');
}
function aplicarOpciones() {
  document.body.classList.toggle('menos-mov', !!S.menosMov);
  document.body.classList.toggle('letra-grande', opcion('letraGrande'));
}
function pantallaOpciones(volver) {
  const antes = modo; modo = 'opciones';
  const fila = o => `<div class="opcion"><div><b>${o.nombre}</b>${o.info ? `<span>${o.info}</span>` : ''}</div><button class="btn interruptor${leerOpcion(o.k) ? ' on' : ''}" data-op="${o.k}">${leerOpcion(o.k) ? 'SÍ' : 'NO'}</button></div>`;
  capa(`<div class="panel opciones"><h2>Opciones</h2>${OPCIONES.map(fila).join('')}<button class="btn" id="b-listo">Volver</button></div>`);
  document.querySelectorAll('[data-op]').forEach(b => b.onclick = () => { cambiarOpcion(b.dataset.op); const si = leerOpcion(b.dataset.op); b.textContent = si ? 'SÍ' : 'NO'; b.classList.toggle('on', si); });
  $('#b-listo').onclick = () => { modo = antes; volver(); };
}

// ¿Hay algo en la Tienda que te alcance? Si no, la Tienda no aparece entre Días (ver INVESTIGACION.md).
const proximoNivel = p => nivel(p.id) < p.niveles.length ? p.niveles[nivel(p.id)] : null;
const mejorasVisibles = () => TIENDA.filter(p => recetaActiva(p.receta));
const decoComprada = id => !!(S.decoCompradas || {})[id];
const hayAlgoQueComprar = () => mejorasVisibles().some(p => { const n = proximoNivel(p); return n && n.precio <= S.plata; }) || DECO.some(x => !decoComprada(x.id) && x.precio <= S.plata);

function terminarDia() {
  modo = 'resumen'; cancelar(); document.body.classList.remove('sin-luz');
  const total = D.ventas + D.propinas, meta = CFG.meta(S.dia), ok = total >= meta;
  const u = umbrales(), nE = estrellasDe(total);
  const dia = S.dia;
  S.estrellas = S.estrellas || {};
  // Cada estrella paga la primera vez que la ganás en ese Día
  const antes = S.estrellas[dia] || 0;
  let premio = 0; for (let k = antes; k < nE; k++) premio += CFG.premioEstrella[k];
  S.estrellas[dia] = Math.max(antes, nE);
  // Sueldo: al pasar el Día de fiesta (fin de la Semana)
  let sueldo = 0; S.sueldos = S.sueldos || {};
  if (ok && esFiesta(dia) && !S.sueldos[semanaDe(dia)]) { sueldo = CFG.sueldo(semanaDe(dia) + 1); S.sueldos[semanaDe(dia)] = 1; }
  // Ayuda dinámica: se cuentan las derrotas en el mismo Día
  S.derrotas = S.derrotas || {};
  if (ok) delete S.derrotas[dia]; else S.derrotas[dia] = (S.derrotas[dia] || 0) + 1;
  // Récords
  S.record = S.record || { dia: 1, plata: 0 };
  const recordPlata = total > S.record.plata && total > 0;
  if (recordPlata) S.record.plata = total;
  S.plata += total + premio + sueldo;
  if (ok) S.dia++;
  if (S.dia > S.record.dia) S.record.dia = S.dia;
  guardar();
  // Mañana: lo que viene (da ganas de seguir por lo que viene, no por obligación)
  const prox = S.dia, nov = NOVEDADES.find(n => n.desde === prox) || MENU.find(m => m.desde === prox);
  const muda = prox > 1 && prox % CFG.semana === 1 ? `nos mudamos ${aLugar(lugarDe(prox))}` : '';
  const queHay = nov ? (nov.titulo ? nov.titulo.replace('Nuevo: ', '') : nov.nombre) : '';
  const manana = !ok ? '' : nov ? `${img(nov.img, 'manana-img')}${muda ? `Mañana ${muda}. ${nov.titulo || 'Nuevo en el menú: ' + nov.nombre}.` : `Mañana: ${queHay}`}`
    : esFiesta(prox) ? `${img('banderines', 'manana-img')}Mañana: Día de fiesta` : muda ? `Mañana: ${muda}` : '';
  const derrotas = S.derrotas[dia] || 0;
  const ofrecer = !ok && derrotas >= CFG.ayudaDinamica.ofrecerSinApuro && !opcion('sinApuro');
  const chef = ok ? [recordPlata && dia > 1 ? '¡Récord! Nunca juntaste tanta plata en un Día.' : sueldo ? '¡Terminaste la Semana! Acá tenés tu Sueldo.' : nE === 3 ? '¡Tres estrellas! Así da gusto.' : '¡Bien! Llegaste a la Meta.']
    : [`No llegaste a la Meta. Repetís el Día ${dia}.`];
  if (D.criticoOk) chef.push(`Al crítico le gustó: la Propina vale más hasta el Día ${S.criticoHasta}.`);
  else if (D.criticoOk === false) chef.push('El crítico no quedó contento. La semana que viene vuelve.');
  if (ofrecer) chef.push('Si querés, probá Sin apuro: los clientes no se van y tenés 1 minuto más.');
  const sigue = hayAlgoQueComprar();
  capa(`<div class="panel cierre"><h2>Día ${dia} cerrado</h2>
    <div class="estrellas-cierre">${u.map((v, k) => `<div style="animation-delay:${0.25 + k * 0.3}s" class="${k < nE ? 'gana' : ''}">${img(k < nE ? 'estrella_llena' : 'estrella_vacia')}<span>$${v}</span></div>`).join('')}</div>
    <table class="tabla">
      <tr><td>Clientes atendidos</td><td>${D.atendidos}</td></tr>
      <tr><td>Se fueron sin comer</td><td>${D.perdidos}</td></tr>
      <tr><td>Ventas</td><td>$${D.ventas}</td></tr>
      <tr><td>Propinas</td><td>$${D.propinas}</td></tr>
      ${D.combos ? `<tr><td>Combos</td><td>${D.combos}</td></tr>` : ''}
      <tr><td>Mejor racha</td><td>${D.mejorRacha}</td></tr>
      <tr class="total"><td>Total del día</td><td>$${total}</td></tr>
      ${premio ? `<tr class="extra"><td>Premio por estrellas nuevas</td><td>+$${premio}</td></tr>` : ''}
      ${sueldo ? `<tr class="extra"><td>Sueldo de la Semana</td><td>+$${sueldo}</td></tr>` : ''}
    </table>
    ${chefHtml(chef, ok ? 'feliz' : 'normal')}
    ${manana ? `<p class="manana">${manana}</p>` : ''}
    ${ofrecer ? '<button class="btn sec" id="b-sinapuro">Probar Sin apuro</button>' : ''}
    <button class="btn" id="b-seguir-dia">${sigue ? 'Tienda' : `Empezar día ${S.dia}`}</button></div>`);
  Son.callarLoops(); Son.stinger(ok ? 'finOk' : 'finNo');
  // Las estrellas caen de a una (cada una más aguda) y el total cuenta hasta el final. Un clic lo termina todo.
  const fila = $('.tabla .total td:last-child'), timers = [];
  let terminado = false;
  const terminar = () => { if (terminado) return; terminado = true; timers.forEach(clearTimeout); fila.textContent = '$' + total; };
  u.forEach((v, k) => { if (k < nE) timers.push(setTimeout(() => { Son.tocar('estrella', Son.semi(k * 3)); Fx.estrellitas(document.querySelectorAll('.estrellas-cierre > div')[k], 8); if (k === nE - 1 && ok) Fx.confeti(null, 90); }, (0.25 + k * 0.3) * 1000 + 250)); });
  if (sueldo) timers.push(setTimeout(() => { Son.tocar('sueldo'); Fx.estrellitas(document.querySelector('.tabla tr.extra:last-child'), 10); }, 1600));
  if (recordPlata && dia > 1) timers.push(setTimeout(() => Son.tocar('record'), 1900));
  if (!Fx.menosMov() && total > 0) {
    fila.textContent = '$0';
    const pasos = 20;
    for (let i = 1; i <= pasos; i++) timers.push(setTimeout(() => { fila.textContent = '$' + Math.round(total * i / pasos); if (i % 2) Son.tocar('contar', 1 + i / pasos); if (i === pasos) terminado = true; }, 400 + i * 35));
  }
  $('#capa .panel').addEventListener('pointerdown', terminar);
  $('#b-sinapuro')?.addEventListener('click', () => { S.op = S.op || {}; S.op.sinApuro = true; guardar(); prepararDia(); });
  $('#b-seguir-dia').onclick = sigue ? () => pantallaTienda() : prepararDia;
}

// Tienda: Mejoras (3 niveles, se ven en la cocina) y Decoración (solo cambia cómo se ve el local)
let pestanaTienda = 'mejoras';
function pantallaTienda(pest) {
  modo = 'tienda'; if (pest) pestanaTienda = pest;
  const pips = p => `<span class="pips">${p.niveles.map((_, k) => `<i class="${k < nivel(p.id) ? 'on' : ''}"></i>`).join('')}</span>`;
  const mejoras = mejorasVisibles().map(p => {
    const prox = proximoNivel(p), lleno = !prox;
    return `<div class="producto${lleno ? ' comprado' : ''}"><div class="ico">${img(p.ico)}</div><b>${p.nombre}</b>${pips(p)}<span>${lleno ? p.niveles[p.niveles.length - 1].texto : prox.texto}</span>
      ${lleno ? '<button class="btn" disabled>Completo</button>' : `<button class="btn" data-comprar="${p.id}" ${S.plata < prox.precio ? 'disabled' : ''}>${nivel(p.id) ? 'Subir' : 'Comprar'} $${prox.precio}</button>`}</div>`;
  }).join('');
  const decos = DECO.map(x => {
    const ya = decoComprada(x.id), puesta = (S.deco || {})[x.grupo] === x.id;
    const ico = x.color ? `<i class="muestra" style="background:${x.color}"></i>` : img(x.ico);
    return `<div class="producto${puesta ? ' puesta' : ''}"><div class="ico">${ico}</div><b>${x.nombre}</b><span>Solo cambia cómo se ve el local.</span>
      ${!ya ? `<button class="btn" data-deco="${x.id}" ${S.plata < x.precio ? 'disabled' : ''}>Comprar $${x.precio}</button>` : `<button class="btn sec" data-poner="${x.id}">${puesta ? 'Sacar' : 'Poner'}</button>`}</div>`;
  }).join('');
  capa(`<div class="panel tienda-panel"><h2>Tienda</h2><p class="grande">Tenés $${S.plata}</p>
    <div class="pestanas-tienda"><button class="btn ${pestanaTienda === 'mejoras' ? '' : 'sec'}" id="t-mejoras">Mejoras</button><button class="btn ${pestanaTienda === 'deco' ? '' : 'sec'}" id="t-deco">Decoración</button></div>
    <div class="tienda">${pestanaTienda === 'mejoras' ? mejoras : decos}</div>
    <button class="btn" id="b-dia">Empezar día ${S.dia}</button></div>`);
  const festejar = b => { const r = b.closest('.producto'); return r && r.getBoundingClientRect(); };
  const brillo = rc => { if (!rc) return; const o = document.createElement('div'); o.style.cssText = `position:fixed;left:${rc.left}px;top:${rc.top}px;width:${rc.width}px;height:${rc.height}px;pointer-events:none`; document.body.appendChild(o); Fx.estrellitas(o, 10); Fx.confeti(o, 24); setTimeout(() => o.remove(), 50); };
  document.querySelectorAll('[data-comprar]').forEach(b => b.onclick = () => {
    const p = TIENDA.find(x => x.id === b.dataset.comprar), prox = proximoNivel(p);
    if (!prox || S.plata < prox.precio) return;
    S.plata -= prox.precio; S.mejoras[p.id] = nivel(p.id) + 1; guardar(); Son.tocar('compra'); const rc = festejar(b); pantallaTienda(); brillo(rc);
  });
  document.querySelectorAll('[data-deco]').forEach(b => b.onclick = () => {
    const x = DECO.find(y => y.id === b.dataset.deco); if (S.plata < x.precio) return;
    S.plata -= x.precio; S.decoCompradas = S.decoCompradas || {}; S.decoCompradas[x.id] = 1; S.deco = S.deco || {}; S.deco[x.grupo] = x.id;
    guardar(); Son.tocar('compra'); const rc = festejar(b); pantallaTienda(); brillo(rc); aplicarLugar();
  });
  document.querySelectorAll('[data-poner]').forEach(b => b.onclick = () => {
    const x = DECO.find(y => y.id === b.dataset.poner); S.deco = S.deco || {};
    S.deco[x.grupo] = S.deco[x.grupo] === x.id ? null : x.id; guardar(); Son.tocar('soltar'); pantallaTienda(); aplicarLugar();
  });
  $('#t-mejoras').onclick = () => pantallaTienda('mejoras');
  $('#t-deco').onclick = () => pantallaTienda('deco');
  $('#b-dia').onclick = prepararDia;
}

// Lugar (cambia cada Semana) y decoración: fondo, color del mostrador, guirnalda, plantas y cartel
function aplicarLugar() {
  const lug = lugarDe(S.dia), deco = S.deco || {}, col = deco.color && DECO.find(x => x.id === deco.color);
  const e = $('#escenario');
  e.style.setProperty('--filtro-lugar', lug.filtro);
  e.style.setProperty('--mostrador', col ? col.color : lug.mostrador);
  const techo = D && D.fiesta ? 'banderines' : deco.techo;
  const piezas = [];
  if (techo) piezas.push(['techo', `<div class="deco-techo" style="background-image:url(${techo === 'guirnalda' ? `arte/guirnalda.png` : `arte/banderines.png`})"></div>`]);
  if (deco.rincon) piezas.push(['plantaIzq', img('planta')], ['plantaDer', img('planta')]);
  if (deco.pared) piezas.push(['cartel', img('cartel_neon')]);
  $('#deco').innerHTML = piezas.map(([k, h]) => `<div class="deco-pieza deco-${k}" id="deco-${k}" data-pieza="${k}">${h}</div>`).join('');
  document.body.classList.toggle('lluvia', !!(D && D.evento === 'lluvia'));
  setTimeout(acomodarDeco, 0); // cuando la cocina ya está dibujada
}

// ---------- Decoración que se arrastra ----------
// Cada pieza se puede mover en cualquier momento del Día. Nunca queda encima de algo que se toca (estaciones, clientes, HUD):
// si la soltás ahí, vuelve a donde estaba. Si una estación nueva le cae encima, busca sola el lugar libre más cercano.
const DECO_PIEZAS = {
  techo:     { x: 390,  y: 76,  w: 1180, h: 44 },
  plantaIzq: { x: 392,  y: 602, w: 88,   h: 88 },
  plantaDer: { x: 1480, y: 602, w: 88,   h: 88 },
  cartel:    { x: 934,  y: 600, w: 92,   h: 92 },
};
const posDeco = k => ((S.decoPos || {})[k]) || DECO_PIEZAS[k];
function zonasOcupadas() {
  const b = $('#escenario').getBoundingClientRect(), s = b.width / 1600;
  return [...document.querySelectorAll('[data-t], #hud > *, #clientes, #pestana-debug, #fila-ingredientes, .estacion')]
    .map(e => e.getBoundingClientRect()).filter(r => r.width && r.height)
    .map(r => ({ x: (r.left - b.left) / s, y: (r.top - b.top) / s, w: r.width / s, h: r.height / s }));
}
const choca = (p, k, zonas) => {
  const d = DECO_PIEZAS[k];
  if (p.x < 0 || p.y < 0 || p.x + d.w > 1600 || p.y + d.h > 900) return true;
  return zonas.some(z => p.x < z.x + z.w - 2 && z.x < p.x + d.w - 2 && p.y < z.y + z.h - 2 && z.y < p.y + d.h - 2);
};
function ponerPieza(el, p) { el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; }
function acomodarDeco() {
  const zonas = zonasOcupadas();
  document.querySelectorAll('#deco .deco-pieza').forEach(el => {
    const k = el.dataset.pieza; let p = posDeco(k);
    if (choca(p, k, zonas)) p = choca(DECO_PIEZAS[k], k, zonas) ? lugarLibre(p, k, zonas) || p : DECO_PIEZAS[k];
    ponerPieza(el, p);
  });
  const primera = document.querySelector('#deco .deco-pieza');
  if (primera && modo === 'jugando') pista('deco-mover', 'Arrastrá la decoración para acomodarla.', primera.id, 4);
}
// El lugar libre más cercano, en pasos de 10 px
function lugarLibre(p, k, zonas) {
  let mejor = null, dist = Infinity;
  for (let y = 0; y <= 900; y += 10) for (let x = 0; x <= 1600; x += 10) {
    const q = { x, y }, dd = (x - p.x) ** 2 + (y - p.y) ** 2;
    if (dd < dist && !choca(q, k, zonas)) { mejor = q; dist = dd; }
  }
  return mejor;
}
let arrastraDeco = null;
document.addEventListener('pointerdown', e => {
  const el = e.target.closest && e.target.closest('.deco-pieza');
  if (!el || mano) return;
  e.stopPropagation(); e.preventDefault();
  const k = el.dataset.pieza, p = posDeco(k);
  arrastraDeco = { el, k, desde: { ...p }, x0: e.clientX, y0: e.clientY, zonas: zonasOcupadas() };
  el.classList.add('moviendo'); Son.tocar('agarrar');
}, true);
document.addEventListener('pointermove', e => {
  const a = arrastraDeco; if (!a) return;
  const s = $('#escenario').getBoundingClientRect().width / 1600;
  a.p = { x: Math.round(a.desde.x + (e.clientX - a.x0) / s), y: Math.round(a.desde.y + (e.clientY - a.y0) / s) };
  ponerPieza(a.el, a.p); a.el.classList.toggle('no-entra', choca(a.p, a.k, a.zonas));
}, true);
document.addEventListener('pointerup', e => {
  const a = arrastraDeco; if (!a) return;
  arrastraDeco = null; e.stopPropagation(); a.el.classList.remove('moviendo', 'no-entra');
  if (!a.p || choca(a.p, a.k, a.zonas)) { ponerPieza(a.el, a.desde); if (a.p) Son.tocar('no'); return; }
  S.decoPos = S.decoPos || {}; S.decoPos[a.k] = a.p; guardar(); Son.tocar('soltar');
}, true);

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
document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (modo === 'pausa') volverDePausa(); else if (modo === 'opciones') $('#b-listo')?.click(); else pausar(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pausar(); });
$('#b-pausa').addEventListener('click', pausar);
ajustar();
aplicarOpciones();
// Regalo de regreso: si pasaron 8 h o más desde la última vez, la primera Propina del Día vale el doble (premia volver, no castiga faltar)
regaloPendiente = !!S.ultimaVez && Date.now() - S.ultimaVez >= CFG.regaloHoras * 3600e3;
pantallaTitulo();
requestAnimationFrame(bucle);

// Atajos para probar desde la consola
window.prueba = { plata: n => { S.plata += n; guardar(); }, dia: n => { S.dia = n; guardar(); }, terminar: () => { D.t = duracion(); D.clientes = [null, null, null, null]; D.fila = []; } };
