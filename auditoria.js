'use strict';
// Herramienta de revisión de UI. Se carga sola con index.html?auditoria
// - Dibuja una cuadrícula de 100 px (base 1600x900) con coordenadas: columnas A-P, filas 1-9.
// - auditar() devuelve medidas en píxeles de la base: superposiciones, contraste, tamaño de objetivos y de textos.
(function () {
  const base = document.getElementById('escenario');
  const grilla = document.createElement('div');
  grilla.id = 'grilla-auditoria';
  grilla.style.cssText = 'position:absolute;inset:0;z-index:999;pointer-events:none;display:none;' +
    'background-image:linear-gradient(rgba(255,0,255,.55) 1px,transparent 1px),linear-gradient(90deg,rgba(255,0,255,.55) 1px,transparent 1px);' +
    'background-size:100px 100px;';
  let et = '';
  for (let c = 0; c < 16; c++) for (let f = 0; f < 9; f++)
    et += `<span style="position:absolute;left:${c * 100 + 3}px;top:${f * 100 + 2}px;font:bold 13px monospace;color:#f0f;background:rgba(255,255,255,.7)">${String.fromCharCode(65 + c)}${f + 1}</span>`;
  grilla.innerHTML = et;
  base.appendChild(grilla);
  window.grilla = v => grilla.style.display = v === false ? 'none' : 'block';

  // Luminancia relativa y contraste (WCAG 2.1)
  const lum = ([r, g, b]) => { const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const rgb = s => { const m = s.match(/[\d.]+/g); return m ? m.map(Number) : null; };
  function fondoSolido(el) {
    for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.backgroundImage !== 'none' && !cs.backgroundImage.startsWith('linear')) return { img: true, el: n };
      const c = rgb(cs.backgroundColor);
      if (c && (c.length < 4 || c[3] > 0.85)) return { color: c.slice(0, 3), el: n };
    }
    return { img: true };
  }
  const nombre = el => (el.dataset && el.dataset.t) || el.id || (el.className && String(el.className).split(' ')[0]) || el.tagName;
  const caja = el => { const r = el.getBoundingClientRect(), b = base.getBoundingClientRect(), s = b.width / 1600; return { x: Math.round((r.left - b.left) / s), y: Math.round((r.top - b.top) / s), w: Math.round(r.width / s), h: Math.round(r.height / s) }; };
  const celda = c => `${String.fromCharCode(65 + Math.min(15, Math.floor(c.x / 100)))}${Math.min(9, Math.floor(c.y / 100) + 1)}`;

  window.auditar = function () {
    const vis = el => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
    const res = { objetivos: [], superposiciones: [], textos: [], fueraDeEscena: [] };
    // Objetivos interactivos
    const inter = [...document.querySelectorAll('[data-t], button, input')].filter(vis);
    inter.forEach(el => {
      const c = caja(el);
      res.objetivos.push({ que: nombre(el), celda: celda(c), ...c, chico: Math.min(c.w, c.h) < 44 });
      if (c.x < 0 || c.y < 0 || c.x + c.w > 1600 || c.y + c.h > 900) res.fueraDeEscena.push(nombre(el));
    });
    // Superposición entre objetivos (área en común)
    for (let i = 0; i < inter.length; i++) for (let j = i + 1; j < inter.length; j++) {
      if (inter[i].contains(inter[j]) || inter[j].contains(inter[i])) continue;
      const a = caja(inter[i]), b = caja(inter[j]);
      const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      const sep = Math.max(Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w), Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h));
      if (ox > 0 && oy > 0) res.superposiciones.push({ a: nombre(inter[i]), b: nombre(inter[j]), area: ox * oy });
      else if (sep < 8) res.superposiciones.push({ a: nombre(inter[i]), b: nombre(inter[j]), separacion: sep });
    }
    // Imágenes decorativas que pisan objetivos (ayudantes, etc.)
    document.querySelectorAll('img.ayudante').forEach(im => {
      if (!vis(im)) return; const a = caja(im);
      inter.forEach(el => { if (el.contains(im)) return; const b = caja(el); const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); if (ox > 4 && oy > 4) res.superposiciones.push({ a: 'img ' + im.getAttribute('src'), b: nombre(el), area: ox * oy }); });
    });
    // Textos: tamaño y contraste
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const vistos = new Set();
    while (walker.nextNode()) {
      const t = walker.currentNode; if (!t.textContent.trim()) continue;
      const el = t.parentElement; if (!el || vistos.has(el) || !vis(el) || el.closest('#grilla-auditoria')) continue; vistos.add(el);
      const cs = getComputedStyle(el), c = caja(el), f = fondoSolido(el), col = rgb(cs.color);
      const px = parseFloat(cs.fontSize) * (base.getBoundingClientRect().width / 1600) / (base.getBoundingClientRect().width / 1600); // en px de la base
      const r = { texto: t.textContent.trim().slice(0, 40), celda: celda(c), px: Math.round(px), peso: cs.fontWeight };
      if (f.img) { r.fondo = 'imagen'; r.sombra = cs.textShadow !== 'none' || cs.webkitTextStroke !== '0px'; }
      else { r.contraste = +contraste(col, f.color).toFixed(2); }
      const grande = px >= 24 || (px >= 18.66 && +cs.fontWeight >= 700);
      r.falla = f.img ? !r.sombra : r.contraste < (grande ? 3 : 4.5);
      r.chico = px < 18; // XAG 101: 18 px mínimo (ver INVESTIGACION.md, regla 4)
      res.textos.push(r);
    }
    return res;
  };
  if (location.search.includes('auditoria')) window.grilla(true);
})();
