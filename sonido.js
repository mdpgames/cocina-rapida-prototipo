// ---------- Sonido (sintetizado con WebAudio, sin archivos) ----------
// Reglas y fuentes en documentos/INVESTIGACION.md (14/12/2026):
// - Los sonidos frecuentes varían ±1 semitono; los que hay que reconocer (listo, error, enojo, quemado, fin) suenan siempre igual.
// - Ganar sube, perder baja. La Racha sube un semitono por cliente (tope 12).
// - Lo importante entre 300 y 2000 Hz. Máximo 12 voces, con prioridad A > B > C.
// - Música por capas: base siempre; melodía con 2 o más clientes; en los últimos 20 s, tempo +6 % y percusión.
// Usa S.vol (juego.js), que ya existe cuando se toca el primer sonido.
const Son = (() => {
  let ctx = null, efectos = null, musica = null, filtroMus = null, ambiente = null, ruidoBuf = null;
  const voces = []; // { fin, prio }
  const PRIO = { A: 3, B: 2, C: 1 };
  const semi = n => Math.pow(2, n / 12);
  const variar = () => semi(Math.random() * 2 - 1);

  function iniciar() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(ctx.destination);
    efectos = ctx.createGain(); efectos.connect(comp);
    ambiente = ctx.createGain(); ambiente.connect(efectos);
    filtroMus = ctx.createBiquadFilter(); filtroMus.type = 'lowpass'; filtroMus.frequency.value = 18000; filtroMus.connect(comp);
    musica = ctx.createGain(); musica.connect(filtroMus);
    ruidoBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = ruidoBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    volumen();
    setInterval(programarMusica, 100);
  }
  // Opciones: Música y Sonidos se apagan con SÍ / NO (el volumen fino queda guardado en S.vol)
  const volM = () => (S.op && S.op.sinMusica) ? 0 : S.vol.musica, volE = () => (S.op && S.op.sinSonidos) ? 0 : S.vol.efectos;
  function volumen() { if (!ctx) return; efectos.gain.value = volE(); musica.gain.value = volM() * 0.35 * mus.nivel; }

  // ¿Hay lugar para una voz más? Si no, solo entra si tiene más prioridad que la más baja que suena.
  function pedirVoz(prio, dur) {
    const ahora = ctx.currentTime;
    for (let i = voces.length - 1; i >= 0; i--) if (voces[i].fin < ahora) voces.splice(i, 1);
    if (voces.length >= 12) {
      const baja = voces.reduce((m, v) => (PRIO[v.prio] < PRIO[m.prio] ? v : m), voces[0]);
      if (PRIO[baja.prio] >= PRIO[prio]) return false;
      voces.splice(voces.indexOf(baja), 1);
    }
    voces.push({ fin: ahora + dur, prio });
    return true;
  }
  // Nota con envolvente. f puede ser [desde, hasta] para un glissando.
  function nota(f, dur, tipo = 'sine', vol = 0.3, cuando = 0, salida = efectos, ataque = 0.005) {
    const t = ctx.currentTime + cuando, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tipo;
    if (Array.isArray(f)) { o.frequency.setValueAtTime(f[0], t); o.frequency.exponentialRampToValueAtTime(f[1], t + dur); }
    else o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + ataque); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(salida); o.start(t); o.stop(t + dur + 0.03);
  }
  function ruido(dur, tipoF, fF, vol = 0.2, cuando = 0, q = 1, salida = efectos) {
    const t = ctx.currentTime + cuando, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = ruidoBuf; s.loop = true; fl.type = tipoF; fl.Q.value = q;
    if (Array.isArray(fF)) { fl.frequency.setValueAtTime(fF[0], t); fl.frequency.exponentialRampToValueAtTime(fF[1], t + dur); }
    else fl.frequency.value = fF;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(salida); s.start(t, Math.random()); s.stop(t + dur + 0.03);
  }

  // Banco de sonidos. fijo: sin variación de tono (hay que reconocerlos).
  const BANCO = {
    agarrar:  { prio: 'B', dur: 0.1,  f: p => nota([520 * p, 760 * p], 0.08, 'triangle', 0.22) },
    soltar:   { prio: 'B', dur: 0.12, f: p => { nota([330 * p, 220 * p], 0.09, 'triangle', 0.28); ruido(0.04, 'lowpass', 900, 0.1); } },
    capa:     { prio: 'B', dur: 0.12, f: p => nota([400 * p, 640 * p], 0.09, 'sine', 0.26) },      // cada capa apilada sube (p viene de afuera)
    completo: { prio: 'B', dur: 0.4,  fijo: true, f: () => [0, 4, 7].forEach((s, i) => nota(523 * semi(s), 0.22, 'triangle', 0.2, i * 0.06)) },
    no:       { prio: 'A', dur: 0.25, fijo: true, f: () => { nota(220, 0.1, 'triangle', 0.32); nota(165, 0.13, 'triangle', 0.32, 0.1); } },
    listo:    { prio: 'A', dur: 0.6,  fijo: true, f: () => { nota(880, 0.5, 'sine', 0.22); nota(440, 0.45, 'sine', 0.16); } },
    quema:    { prio: 'A', dur: 0.7,  fijo: true, f: () => { ruido(0.6, 'bandpass', [2500, 600], 0.28, 0, 0.8); nota([140, 70], 0.55, 'sawtooth', 0.09); } },
    tic:      { prio: 'A', dur: 0.06, fijo: true, f: () => { nota(1200, 0.03, 'square', 0.06); ruido(0.03, 'highpass', 1500, 0.12); } },
    cobro:    { prio: 'A', dur: 0.3,  f: p => { nota(494 * p, 0.09, 'square', 0.1); nota(659 * p, 0.16, 'square', 0.1, 0.07); } },
    propina:  { prio: 'B', dur: 0.4,  f: p => [0, 2, 4].forEach((s, i) => nota(1046 * p * semi(s), 0.12, 'sine', 0.09, 0.08 + i * 0.06)) },
    moneda:   { prio: 'C', dur: 0.08, f: p => nota(1318 * p, 0.06, 'sine', 0.06) },
    llega:    { prio: 'B', dur: 0.5,  fijo: true, f: () => { nota(1046, 0.4, 'sine', 0.14); nota(784, 0.4, 'sine', 0.14, 0.12); } }, // campanita del mostrador
    enojo:    { prio: 'A', dur: 0.6,  fijo: true, f: () => { ruido(0.12, 'lowpass', 250, 0.4); nota([196, 147], 0.5, 'triangle', 0.28, 0.05); } },
    impaciente:{ prio: 'C', dur: 0.3, fijo: true, f: () => { ruido(0.05, 'lowpass', 300, 0.25); ruido(0.05, 'lowpass', 300, 0.25, 0.14); } }, // golpea el pie
    tacho:    { prio: 'B', dur: 0.22, f: p => { ruido(0.16, 'lowpass', 500 * p, 0.4); nota([180 * p, 90 * p], 0.15, 'sine', 0.26); } },
    helado:   { prio: 'B', dur: 0.5,  f: p => { ruido(0.35, 'bandpass', [600 * p, 1400 * p], 0.12, 0, 3); nota([500 * p, 900 * p], 0.3, 'sine', 0.14, 0.12); } },
    corte:    { prio: 'B', dur: 0.1,  f: p => { ruido(0.06, 'highpass', 2200 * p, 0.25); nota([900 * p, 300 * p], 0.05, 'square', 0.08); } },
    gaseosa:  { prio: 'B', dur: 0.55, f: p => ruido(0.5, 'bandpass', [500 * p, 1400 * p], 0.14, 0, 4) },   // el vaso se llena
    tomar:    { prio: 'B', dur: 0.4,  f: p => [0, 0.12, 0.24].forEach(d => nota([300 * p, 520 * p], 0.08, 'sine', 0.18, d)) }, // glu glu
    racha:    { prio: 'B', dur: 0.4,  fijo: true, f: () => [784, 988, 1175, 1568].forEach((f, i) => nota(f, 0.1, 'triangle', 0.13, i * 0.05)) },
    rachaCorta:{ prio: 'B', dur: 0.3, fijo: true, f: () => nota([700, 300], 0.28, 'sine', 0.2) },
    meta:     { prio: 'A', dur: 1.2,  fijo: true, f: () => { [0, 4, 7, 12].forEach((s, i) => nota(523 * semi(s), 0.35, 'triangle', 0.2, i * 0.1)); nota(1046, 0.6, 'sine', 0.12, 0.4); } },
    estrella: { prio: 'A', dur: 0.45, f: p => { nota(784 * p, 0.35, 'sine', 0.22); nota(392 * p, 0.3, 'triangle', 0.12); } }, // p sube con cada estrella
    quedan20: { prio: 'A', dur: 1.0,  fijo: true, f: () => [0, 0.25].forEach(d => { nota(988, 0.4, 'sine', 0.2, d); nota(494, 0.4, 'sine', 0.14, d); }) },
    finOk:    { prio: 'A', dur: 1.8,  fijo: true, f: () => { [523, 659, 784].forEach((f, i) => nota(f, 0.3, 'triangle', 0.2, i * 0.12)); nota(1046, 0.9, 'triangle', 0.2, 0.36); nota(523, 0.9, 'sine', 0.14, 0.36); } },
    finNo:    { prio: 'A', dur: 1.5,  fijo: true, f: () => [392, 330, 262].forEach((f, i) => nota(f, 0.5, 'triangle', 0.18, i * 0.22)) },
    contar:   { prio: 'C', dur: 0.04, f: p => nota(1400 * p, 0.03, 'sine', 0.05) },
    panel:    { prio: 'B', dur: 0.18, f: p => ruido(0.15, 'bandpass', [600 * p, 1600 * p], 0.16, 0, 2) },
    compra:   { prio: 'A', dur: 0.6,  fijo: true, f: () => { nota(1568, 0.08, 'square', 0.08); nota(2093, 0.3, 'square', 0.07, 0.07); ruido(0.08, 'bandpass', 3000, 0.1, 0.02, 2); } },
    confeti:  { prio: 'C', dur: 0.3,  f: p => ruido(0.25, 'highpass', 4000 * p, 0.12) },
    mozo:     { prio: 'C', dur: 0.15, f: p => nota([600 * p, 800 * p], 0.1, 'sine', 0.12) },
    // Fases 2 a 6 del plan de nivelación
    fuego:    { prio: 'A', dur: 0.9,  fijo: true, f: () => { ruido(0.8, 'lowpass', [400, 1800], 0.35, 0, 0.7); for (let i = 0; i < 6; i++) ruido(0.03, 'highpass', 3000, 0.2, 0.1 + i * 0.11); } },
    matafuego:{ prio: 'A', dur: 0.4,  f: p => ruido(0.35, 'bandpass', [3000 * p, 1500 * p], 0.3, 0, 0.6) },
    apagado:  { prio: 'A', dur: 0.6,  fijo: true, f: () => { ruido(0.5, 'lowpass', [1200, 200], 0.25); nota([600, 900], 0.3, 'sine', 0.14, 0.25); } },
    lavar:    { prio: 'B', dur: 0.35, f: p => { ruido(0.3, 'bandpass', [900 * p, 2400 * p], 0.2, 0, 3); nota([700 * p, 1100 * p], 0.06, 'sine', 0.1, 0.2); } },
    limpio:   { prio: 'B', dur: 0.4,  fijo: true, f: () => { nota(1568, 0.25, 'sine', 0.12); nota(2093, 0.3, 'sine', 0.1, 0.08); } },
    licuar:   { prio: 'B', dur: 0.4,  f: p => { nota([120 * p, 260 * p], 0.35, 'sawtooth', 0.06); ruido(0.35, 'bandpass', 900 * p, 0.12, 0, 2); } },
    combo:    { prio: 'A', dur: 0.6,  fijo: true, f: () => [0, 4, 7, 11, 12].forEach((s, i) => nota(659 * semi(s), 0.14, 'square', 0.07, i * 0.06)) },
    luzAviso: { prio: 'A', dur: 0.5,  fijo: true, f: () => { nota(880, 0.12, 'square', 0.08); nota(880, 0.12, 'square', 0.08, 0.25); } },
    luzCorte: { prio: 'A', dur: 1.0,  fijo: true, f: () => { nota([440, 40], 0.9, 'sawtooth', 0.12); ruido(0.1, 'lowpass', 300, 0.3); } },
    luzVuelve:{ prio: 'A', dur: 0.8,  fijo: true, f: () => { nota([60, 440], 0.6, 'sawtooth', 0.08); nota(1318, 0.3, 'sine', 0.1, 0.5); } },
    trueno:   { prio: 'C', dur: 1.2,  fijo: true, f: () => ruido(1.1, 'lowpass', [500, 80], 0.35, 0, 0.5) },
    fila:     { prio: 'C', dur: 0.3,  fijo: true, f: () => nota(1318, 0.25, 'sine', 0.08) },
    sueldo:   { prio: 'A', dur: 1.0,  fijo: true, f: () => { [0, 0.1, 0.2, 0.3, 0.4].forEach((d, i) => nota(1318 * semi(i * 2), 0.1, 'sine', 0.1, d)); nota(2093, 0.4, 'square', 0.06, 0.5); } },
    cuenta:   { prio: 'A', dur: 0.25, f: p => nota(660 * p, 0.2, 'triangle', 0.2) },
    critico:  { prio: 'A', dur: 0.8,  fijo: true, f: () => [0, 3, 7, 12].forEach((s, i) => nota(440 * semi(s), 0.3, 'sine', 0.12, i * 0.12)) },
    record:   { prio: 'A', dur: 1.2,  fijo: true, f: () => { [0, 4, 7, 12, 16].forEach((s, i) => nota(523 * semi(s), 0.25, 'triangle', 0.15, i * 0.08)); } },
  };
  function tocar(nombre, tono = 1) {
    if (!ctx || ctx.state !== 'running') return;
    const s = BANCO[nombre]; if (!s) return;
    if (!pedirVoz(s.prio, s.dur)) return;
    s.f(s.fijo ? 1 : tono * variar());
  }

  // ---------- Ambiente: chisporroteo de la Plancha y burbujeo de la Freidora ----------
  // Suena mientras haya algo cocinándose; el volumen sigue a cuántos lugares están ocupados.
  const loops = {};
  function loop(nombre, cuanto) {
    if (!ctx || ctx.state !== 'running') return;
    let l = loops[nombre];
    if (!l) {
      const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      s.buffer = ruidoBuf; s.loop = true;
      if (nombre === 'plancha') { fl.type = 'bandpass'; fl.frequency.value = 3200; fl.Q.value = 0.7; lfo.frequency.value = 13; lg.gain.value = 1400; }
      else { fl.type = 'bandpass'; fl.frequency.value = 700; fl.Q.value = 3; lfo.frequency.value = 7; lg.gain.value = 300; }
      lfo.connect(lg); lg.connect(fl.frequency); lfo.start();
      g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(ambiente); s.start();
      l = loops[nombre] = { g };
    }
    l.g.gain.setTargetAtTime(Math.min(0.09, cuanto * 0.04), ctx.currentTime, 0.15);
  }
  function callarLoops() { Object.values(loops).forEach(l => ctx && l.g.gain.setTargetAtTime(0, ctx.currentTime, 0.1)); }

  // ---------- Música por capas (I-vi-IV-V) ----------
  // nivel: volumen según la pantalla; tempo: 1 o 1,06 en los últimos 20 s; capas: melodía y percusión.
  // tono: semitonos según el lugar; fiesta: percusión siempre y más rápida; pico: hora pico
  const mus = { paso: 0, prox: 0, nivel: 1, tempo: 1, melodia: false, percusion: false, quieta: false, tono: 0, fiesta: false };
  function programarMusica() {
    if (!ctx || ctx.state !== 'running' || mus.quieta) return;
    const k = semi(mus.tono), acordes = [[261.6, 329.6, 392], [220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7]].map(a => a.map(f => f * k));
    const corchea = 0.25 / mus.tempo;
    while (mus.prox < ctx.currentTime + 0.3) {
      if (mus.prox < ctx.currentTime) mus.prox = ctx.currentTime + 0.05;
      const ac = acordes[Math.floor(mus.paso / 8) % 4], p = mus.paso % 8, cuando = mus.prox - ctx.currentTime;
      if (p === 0 || p === 4) nota(ac[0] / 2, 0.4, 'sine', 0.5, cuando, musica);
      nota(ac[[0, 1, 2, 1, 0, 2, 1, 2][p]] * (p % 2 ? 2 : 1), 0.2, 'triangle', 0.18, cuando, musica);
      // Melodía: aparece con 2 o más clientes esperando (vuelta A y B alternadas)
      if ((mus.melodia || mus.fiesta) && p % 2 === 0) {
        const vuelta = Math.floor(mus.paso / 32) % 2, m = vuelta ? [2, 1, 0, 1] : [0, 2, 1, 2];
        nota(ac[m[p / 2]] * 2, 0.3, 'sine', 0.13, cuando, musica, 0.02);
      }
      // Percusión: shaker en cada corchea y golpe en 1 y 3 (últimos 20 s)
      if (mus.percusion) {
        ruido(0.05, 'highpass', 6000, p % 2 ? 0.1 : 0.16, cuando, 1, musica);
        if (p === 0 || p === 4) ruido(0.12, 'lowpass', 160, 0.5, cuando, 1, musica);
      }
      mus.paso++; mus.prox += corchea;
    }
  }
  // Pantallas: jugando a pleno; pausa baja y apagada; menús y cierre más suave.
  function ambienteMusical(modo, cuantosClientes, ultimos20, extra = {}) {
    if (!ctx) return;
    const nivel = modo === 'jugando' ? 1 : modo === 'pausa' ? 0.35 : 0.6;
    if (nivel !== mus.nivel || volM() !== mus.vol) { mus.nivel = nivel; mus.vol = volM(); musica.gain.setTargetAtTime(volM() * 0.35 * nivel, ctx.currentTime, 0.2); }
    mus.tono = extra.tono || 0; mus.fiesta = !!extra.fiesta;
    filtroMus.frequency.setTargetAtTime(modo === 'pausa' ? 900 : 18000, ctx.currentTime, 0.2);
    mus.melodia = modo === 'jugando' && cuantosClientes >= 2;
    mus.percusion = modo === 'jugando' && (ultimos20 || extra.fiesta || extra.pico);
    mus.tempo = extra.pico ? 1.12 : extra.fiesta ? 1.1 : ultimos20 ? 1.06 : 1;
    if (modo !== 'jugando') callarLoops();
  }
  // Para un stinger: la música se corta 2 s y vuelve sola (nunca un stinger encima de la música).
  function stinger(nombre) {
    if (!ctx) return;
    mus.quieta = true; musica.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
    tocar(nombre);
    setTimeout(() => { mus.quieta = false; mus.prox = 0; musica.gain.setTargetAtTime(volM() * 0.35 * mus.nivel, ctx.currentTime, 0.5); }, 2200);
  }

  return { iniciar, volumen, tocar, loop, callarLoops, ambienteMusical, stinger, semi,
    // nombres viejos que usa debug.js o la pausa
    agarrar: () => tocar('agarrar'), llega: () => tocar('llega') };
})();
