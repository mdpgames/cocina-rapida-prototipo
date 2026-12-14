// ---------- Efectos visuales ("juice") ----------
// Reglas y fuentes en documentos/INVESTIGACION.md (14/12/2026):
// - Más respuesta en la acción central (entregar), menos en lo accesorio (Jonasson y Purho 2012).
// - El adorno nunca tapa pedido, paciencia ni plata (Hicks 2019): partículas cortas, por debajo de 1,3 s.
// - Sin sacudir la pantalla. Con Menos movimiento (opción de la Pausa o del sistema) no hay partículas ni rebotes.
// Las partículas van en un lienzo fijo sobre toda la ventana: así no se borran cuando la cocina se redibuja.
// Usa `escala` y `S` de juego.js (existen cuando se llama a cualquier efecto).
const Fx = (() => {
  const lienzo = document.createElement('canvas');
  lienzo.id = 'fx';
  lienzo.setAttribute('aria-hidden', 'true');
  document.body.appendChild(lienzo);
  const g = lienzo.getContext('2d');
  let dpr = 1;
  function medir() { dpr = Math.min(2, devicePixelRatio || 1); lienzo.width = innerWidth * dpr; lienzo.height = innerHeight * dpr; }
  addEventListener('resize', medir); medir();

  const menosMov = () => (typeof S !== 'undefined' && S && S.menosMov) || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = () => (typeof escala !== 'undefined' ? escala : 1);
  const el = x => typeof x === 'string' ? document.querySelector(x) : x;
  function centro(x) { const e = el(x); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; }

  // ---------- Partículas ----------
  const parts = [];
  const agregar = p => { if (!menosMov() && parts.length < 400) parts.push(Object.assign({ edad: 0, vx: 0, vy: 0, g: 0, rot: 0, vr: 0 }, p)); };
  const azar = (a, b) => a + Math.random() * (b - a);

  function vapor(x) { const c = centro(x); if (!c) return; const s = esc(); agregar({ tipo: 'vapor', x: c.x + azar(-0.3, 0.3) * c.w, y: c.y - c.h * 0.2, vx: azar(-8, 8) * s, vy: -45 * s, vida: 1.0, r: 7 * s }); }
  function humo(x) { const c = centro(x); if (!c) return; const s = esc(); agregar({ tipo: 'humo', x: c.x + azar(-0.3, 0.3) * c.w, y: c.y - c.h * 0.2, vx: azar(-12, 12) * s, vy: -38 * s, vida: 1.3, r: 9 * s }); }
  function chispas(x, n = 10, color = '#ff9a2e') {
    const c = centro(x); if (!c) return; const s = esc();
    for (let i = 0; i < n; i++) agregar({ tipo: 'chispa', x: c.x, y: c.y, vx: azar(-180, 180) * s, vy: azar(-260, -80) * s, g: 600 * s, vida: 0.5, r: azar(2.5, 4.5) * s, color });
  }
  function anillo(x, color = '#ffffff', r = 60) { const c = centro(x); if (!c) return; agregar({ tipo: 'anillo', x: c.x, y: c.y, vida: 0.4, r: r * esc(), color }); }
  function estrellitas(x, n = 6) {
    const c = centro(x); if (!c) return; const s = esc();
    for (let i = 0; i < n; i++) agregar({ tipo: 'estrellita', x: c.x + azar(-0.4, 0.4) * c.w, y: c.y + azar(-0.3, 0.3) * c.h, vy: -30 * s, vida: azar(0.45, 0.7), r: azar(8, 13) * s, vr: azar(-3, 3) });
  }
  function confeti(x, n = 60) {
    const c = x ? centro(x) : { x: innerWidth / 2, y: innerHeight * 0.25 }; if (!c) return; const s = esc();
    const colores = ['#ffcf33', '#e8513a', '#3cb357', '#3b8fe0', '#ff7ab6', '#fff3dc'];
    for (let i = 0; i < n; i++) agregar({ tipo: 'confeti', x: c.x, y: c.y, vx: azar(-420, 420) * s, vy: azar(-520, -180) * s, g: 700 * s, vida: azar(0.9, 1.25), r: azar(5, 8) * s, rot: azar(0, 6), vr: azar(-12, 12), color: colores[i % colores.length] });
  }
  // Monedas que vuelan en arco hasta el contador de plata. alLlegar(i) se llama por cada una.
  function monedas(desde, hasta, n, alLlegar) {
    const a = centro(desde), b = centro(hasta); if (!a || !b) { for (let i = 0; i < n; i++) alLlegar && alLlegar(i); return; }
    if (menosMov()) { for (let i = 0; i < n; i++) setTimeout(() => alLlegar && alLlegar(i), 300); return; }
    const s = esc();
    for (let i = 0; i < n; i++) parts.push({ tipo: 'moneda', edad: -i * 0.06, vida: 0.6, x0: a.x + azar(-30, 30) * s, y0: a.y + azar(-20, 20) * s, x1: b.x - b.w * 0.3, y1: b.y, alto: azar(80, 150) * s, r: 11 * s, alLlegar: () => alLlegar && alLlegar(i) });
  }

  function dibujar(dt) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, innerWidth, innerHeight);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.edad += dt;
      if (p.edad < 0) continue;
      const k = p.edad / p.vida;
      if (k >= 1) { if (p.alLlegar) p.alLlegar(); parts.splice(i, 1); continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      g.save();
      if (p.tipo === 'vapor' || p.tipo === 'humo') {
        g.globalAlpha = (p.tipo === 'vapor' ? 0.55 : 0.6) * (1 - k);
        g.fillStyle = p.tipo === 'vapor' ? '#ffffff' : '#5a5048';
        g.beginPath(); g.arc(p.x, p.y, p.r * (1 + k * 1.6), 0, 7); g.fill();
      } else if (p.tipo === 'chispa') {
        g.globalAlpha = 1 - k; g.fillStyle = p.color;
        g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill();
      } else if (p.tipo === 'anillo') {
        g.globalAlpha = 1 - k; g.strokeStyle = p.color; g.lineWidth = 6 * esc() * (1 - k) + 1;
        g.beginPath(); g.arc(p.x, p.y, p.r * (0.5 + k), 0, 7); g.stroke();
      } else if (p.tipo === 'estrellita') {
        g.globalAlpha = k < 0.3 ? k / 0.3 : 1 - (k - 0.3) / 0.7;
        g.translate(p.x, p.y); g.rotate(p.rot); g.fillStyle = '#ffd84d'; g.strokeStyle = '#7a4a12'; g.lineWidth = 1.5 * esc();
        const r = p.r * (k < 0.3 ? 0.5 + k : 1);
        g.beginPath(); for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4, rr = j % 2 ? r * 0.38 : r; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill(); g.stroke();
      } else if (p.tipo === 'confeti') {
        g.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
        g.translate(p.x, p.y); g.rotate(p.rot); g.fillStyle = p.color; g.fillRect(-p.r, -p.r * 0.45, p.r * 2, p.r * 0.9);
      } else if (p.tipo === 'moneda') {
        const e = 1 - Math.pow(1 - k, 2); // sale rápido y frena al llegar
        const x = p.x0 + (p.x1 - p.x0) * e, y = p.y0 + (p.y1 - p.y0) * e - Math.sin(Math.PI * e) * p.alto;
        g.translate(x, y); g.scale(Math.abs(Math.cos(p.edad * 14)) * 0.6 + 0.4, 1); // gira
        g.fillStyle = '#ffcf33'; g.strokeStyle = '#8a5a12'; g.lineWidth = 2.5 * esc();
        g.beginPath(); g.arc(0, 0, p.r, 0, 7); g.fill(); g.stroke();
        g.fillStyle = '#8a5a12'; g.font = `bold ${p.r * 1.3}px Fredoka, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 0, 1);
      }
      g.restore();
    }
  }
  let antes = performance.now();
  (function cuadro(ahora) { const dt = Math.min(0.05, (ahora - antes) / 1000); antes = ahora; if (parts.length || lienzo._sucio) { dibujar(dt); lienzo._sucio = parts.length > 0; } requestAnimationFrame(cuadro); })(antes);
  const _agregar = parts.push.bind(parts); parts.push = (...a) => { lienzo._sucio = true; return _agregar(...a); };

  // ---------- Animaciones de elementos ----------
  const ANIM = {
    aplasta: [{ transform: 'scale(1.16, .84)' }, { transform: 'scale(.95, 1.06)', offset: 0.55 }, { transform: 'none' }],
    salta: [{ transform: 'none' }, { transform: 'translateY(-26px) scale(1.06)', offset: 0.4 }, { transform: 'translateY(0) scale(1.1, .9)', offset: 0.75 }, { transform: 'none' }],
    pop: [{ transform: 'scale(1.25)' }, { transform: 'none' }],
  };
  const DUR = { aplasta: 160, salta: 380, pop: 240 };
  function animar(x, tipo, retraso = 0) {
    const e = el(x); if (!e || menosMov() || !e.animate) return;
    e.animate(ANIM[tipo], { duration: DUR[tipo], easing: 'cubic-bezier(.3,1.6,.5,1)', delay: retraso });
  }
  // La cocina se redibuja entera cuando algo cambia, y el elemento animado se reemplaza.
  // pulso() recuerda la animación y reaplicar() la sigue en el elemento nuevo, desde donde iba.
  const pendientes = [];
  function pulso(t, tipo, sub = '') { if (menosMov()) return; pendientes.push({ sel: `[data-t="${t}"]${sub ? ' ' + sub : ''}`, tipo, inicio: performance.now() }); }
  function reaplicar() {
    const ahora = performance.now();
    for (let i = pendientes.length - 1; i >= 0; i--) {
      const p = pendientes[i], pasado = ahora - p.inicio;
      if (pasado >= DUR[p.tipo]) { pendientes.splice(i, 1); continue; }
      const e = document.querySelector(p.sel);
      if (e && e !== p.el && e.animate) { p.el = e; e.animate(ANIM[p.tipo], { duration: DUR[p.tipo], easing: 'cubic-bezier(.3,1.6,.5,1)', delay: -pasado }); }
    }
  }

  // Algo que vuela en arco de un lugar a otro (la comida al cliente).
  function arco(desde, hacia, html, alLlegar) {
    const a = centro(desde), b = centro(hacia);
    if (!a || !b) { alLlegar && alLlegar(); return; }
    const v = document.createElement('div'); v.className = 'volando';
    v.innerHTML = `<div style="transform:translate(-50%,-50%)">${html}</div>`;
    document.body.appendChild(v);
    const s = esc(), alto = menosMov() ? 0 : Math.min(140, 50 + Math.abs(b.x - a.x) * 0.12) * s, cuadros = [];
    for (let i = 0; i <= 8; i++) {
      const k = i / 8, e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      cuadros.push({ left: a.x + (b.x - a.x) * e + 'px', top: a.y + (b.y - a.y) * e - Math.sin(Math.PI * e) * alto + 'px', transform: `scale(${s * (1.1 - 0.5 * k)})` });
    }
    v.animate(cuadros, { duration: 420 }).onfinish = () => { v.remove(); alLlegar && alLlegar(); };
  }

  return { vapor, humo, chispas, anillo, estrellitas, confeti, monedas, animar, pulso, reaplicar, arco, menosMov };
})();
