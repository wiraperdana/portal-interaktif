// Utilitas bersama boilerplate /portal-interaktif: DOM, format teks, parser angka pecahan/desimal,
// animasi SVG player(), tooltip, toast, dan perender KaTeX.
(() => {
'use strict';
const CORE = (window.PORTAL_CORE = window.PORTAL_CORE || {});

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])).replace(/–/g, '-');
const pad = n => String(n).padStart(2, '0');
const boldTerms = t => [...String(t || '').matchAll(/\*\*(.+?)\*\*/g)].map(m => m[1]);
const plain = t => String(t || '').replace(/\*\*/g, '');
const rich = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
const firstSentence = t => {
  const f = (String(t || '').match(/^.+?\.(\s|$)/) || [t || ''])[0].trim();
  return f.length > 120 ? f.slice(0, 117).trimEnd() + '…' : f;
};
function stepItem(x) {
  const m = String(x).match(/^([^:]{2,28}):\s(.+)$/);
  return `<li>${m ? `<b>${esc(m[1])}</b> ${rich(m[2])}` : rich(x)}</li>`;
}
const shuffle = a => {
  const out = a.slice();
  for (let j = out.length - 1; j > 0; j--) {
    const r = Math.floor(Math.random() * (j + 1));
    [out[j], out[r]] = [out[r], out[j]];
  }
  return out;
};
function optionOrder(i, k, n, seedBase = 60) {
  let seed = (i + 1) * 7919 + (k + 1) * 104729 + (seedBase || 60);
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const order = [...Array(n).keys()];
  for (let j = n - 1; j > 0; j--) {
    const r = Math.floor(rnd() * (j + 1));
    [order[j], order[r]] = [order[r], order[j]];
  }
  return order;
}

// Parser angka bersama untuk Mode Ujian dan Lembar isian:
// menerima bilangan bulat, desimal titik (1.333), desimal koma (1,333), dan pecahan (4/3, -13/3).
function parseNum(raw) {
  if (raw == null) return null;
  const s = String(raw).trim().replace(/\s+/g, '').replace(/−/g, '-').replace(/,/g, '.');
  if (!s) return null;
  if (/^[+-]?(?:\d+\.?\d*|\.\d+)\/[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s)) {
    const [a, b] = s.split('/').map(Number);
    if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) return null;
    return a / b;
  }
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)) return null;
  const x = Number(s);
  return Number.isFinite(x) ? x : null;
}
const fmtNum = x => (Math.round(x * 10000) / 10000).toLocaleString('id-ID', { maximumFractionDigits: 4 });
const tolOf = f => (f && f.tol != null ? f.tol : Math.max(0.01, Math.abs(f ? f.answer : 0) * 0.005));

// Helper animasi langkah demi langkah SVG (dipakai oleh halaman practice dan sims.js).
// Kontrol: Ulang, Mundur, Putar/Jeda, Maju, pilih kecepatan (0,5x, 1x, 1,5x), panah papan ketik.
function player(el, n, render, opts = {}) {
  const start = typeof opts === 'number' ? opts : (opts.start || 0);
  const playLabel = typeof opts === 'object' ? (opts.playLabel || 'Putar') : 'Putar';
  const baseMs = (typeof opts === 'object' && opts.intervalMs) ? opts.intervalMs : 2500;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let i = start, timer = null, speed = 1;
  el.classList.add('anim-player');
  if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
  el.insertAdjacentHTML('beforeend',
    `<div class="player-ctrl" role="group" aria-label="Kontrol animasi langkah">
      <button class="btn ghost small" type="button" data-a="first">Ulang</button>
      <button class="btn ghost small" type="button" data-a="prev" aria-label="Langkah sebelumnya">Mundur</button>
      <button class="btn small" type="button" data-a="play">${esc(playLabel)}</button>
      <button class="btn ghost small" type="button" data-a="next" aria-label="Langkah berikutnya">Maju</button>
      <select class="player-speed" aria-label="Kecepatan putar">
        <option value="0.5">0,5x</option>
        <option value="1" selected>1x</option>
        <option value="1.5">1,5x</option>
      </select>
      <span class="player-prog" aria-live="polite"></span>
    </div>`);
  const ctrl = el.querySelector('.player-ctrl');
  const prog = ctrl.querySelector('.player-prog');
  const pb = ctrl.querySelector('[data-a="play"]');
  const spSel = ctrl.querySelector('.player-speed');
  const go = j => {
    i = Math.max(0, Math.min(n - 1, j));
    render(i);
    prog.textContent = `Langkah ${i + 1} dari ${n}`;
    ctrl.querySelector('[data-a="prev"]').disabled = i <= 0;
    ctrl.querySelector('[data-a="next"]').disabled = i >= n - 1;
  };
  const stop = () => {
    if (timer) { clearInterval(timer); timer = null; }
    pb.textContent = playLabel;
    pb.setAttribute('aria-pressed', 'false');
  };
  const startPlay = () => {
    if (i >= n - 1) go(0);
    pb.textContent = 'Jeda';
    pb.setAttribute('aria-pressed', 'true');
    const ms = Math.round((reduced ? baseMs * 1.4 : baseMs) / speed);
    timer = setInterval(() => { if (i >= n - 1) { stop(); return; } go(i + 1); }, ms);
  };
  ctrl.addEventListener('click', e => {
    const a = e.target.closest('button')?.dataset.a;
    if (!a) return;
    if (a === 'play') { if (timer) stop(); else startPlay(); return; }
    stop();
    if (a === 'first') go(0);
    if (a === 'prev') go(i - 1);
    if (a === 'next') go(i + 1);
  });
  spSel.onchange = () => {
    speed = parseFloat(spSel.value) || 1;
    if (timer) { stop(); startPlay(); }
  };
  el.addEventListener('keydown', e => {
    if (e.target.closest('input, textarea, select')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); stop(); go(i + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); stop(); go(i - 1); }
    else if (e.key === ' ') { e.preventDefault(); if (timer) stop(); else startPlay(); }
  });
  go(i);
  return { go, stop, get i() { return i; } };
}

// Toast notifikasi
let toastEl = null, toastTimer = null;
function toast(html) {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'toast';
    toastEl.setAttribute('role', 'status');
    toastEl.hidden = true;
    document.body.append(toastEl);
  }
  toastEl.innerHTML = html;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2800);
}

// Tooltip ringan untuk rail dan tombol ikon
let tipEl = null;
function initTooltips() {
  if (tipEl) return;
  tipEl = document.createElement('div');
  tipEl.className = 'tip-float';
  tipEl.setAttribute('role', 'tooltip');
  tipEl.hidden = true;
  document.body.append(tipEl);
  const showTip = el => {
    tipEl.textContent = el.dataset.tip;
    tipEl.hidden = false;
    const r = el.getBoundingClientRect(), pos = el.dataset.tipPos || 'right';
    const tw = tipEl.offsetWidth, th = tipEl.offsetHeight;
    let x = pos === 'right' ? r.right + 10 : r.left + r.width / 2 - tw / 2;
    let y = pos === 'right' ? r.top + r.height / 2 - th / 2 : r.bottom + 8;
    x = Math.max(8, Math.min(x, innerWidth - tw - 8));
    tipEl.style.left = `${x}px`;
    tipEl.style.top = `${y}px`;
  };
  const hideTip = () => { tipEl.hidden = true; };
  document.addEventListener('mouseover', e => { const t = e.target.closest('[data-tip]'); if (t) showTip(t); else hideTip(); });
  document.addEventListener('focusin', e => { const t = e.target.closest('[data-tip]'); if (t) showTip(t); });
  document.addEventListener('focusout', hideTip);
  addEventListener('scroll', hideTip, { passive: true });
  CORE.hideTip = hideTip;
}

// Perender KaTeX global
const MATH_OPTS = {
  delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }],
  ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code', 'option', 'input'],
  ignoredClasses: ['ai-live'],
  throwOnError: false,
};
function fitWideMath(root) {
  const all = [...root.querySelectorAll('.katex:not(.katex-display .katex)')];
  all.forEach(k => k.classList.remove('katex-wide'));
  for (let pass = 0; pass < 2; pass++) all.forEach(k => {
    if (k.classList.contains('katex-wide') || !k.getClientRects().length) return;
    const host = k.parentElement.closest('p, li, td, div');
    const w = k.scrollWidth; k.style.display = 'none';
    const room = Math.min(host ? host.clientWidth : innerWidth, innerWidth - 32);
    k.style.display = '';
    if (w > room) k.classList.add('katex-wide');
  });
}
function renderMath(root) {
  if (!window.renderMathInElement || !root || root.nodeType !== 1) return;
  window.renderMathInElement(root, MATH_OPTS);
}
let mathInitDone = false;
function initMathObserver() {
  if (mathInitDone) return;
  mathInitDone = true;
  let fitQueued = false, mathBusy = false;
  const refitSoon = () => {
    if (fitQueued) return;
    fitQueued = true;
    requestAnimationFrame(() => { fitQueued = false; fitWideMath(document.body); });
  };
  addEventListener('resize', refitSoon);
  document.addEventListener('toggle', refitSoon, true);
  const mathDone = new WeakMap();
  const renderOnce = el => {
    const t = el.textContent;
    if (mathDone.get(el) === t) return;
    renderMath(el);
    mathDone.set(el, el.textContent);
  };
  new MutationObserver(muts => {
    if (mathBusy || !window.renderMathInElement) return;
    mathBusy = true;
    for (const m of muts) for (const n of m.addedNodes) {
      if (n.nodeType === 1 && !n.closest('.katex, .ai-live')) renderOnce(n);
      else if (n.nodeType === 3 && n.parentElement && !n.parentElement.closest('.katex, .ai-live') && n.data.includes('$') && (n.data.split('$').length - 1) % 2 === 0) renderOnce(n.parentElement);
    }
    mathBusy = false;
    refitSoon();
  }).observe(document.body, { childList: true, subtree: true });
  renderMath(document.body);
}

// Muat skrip JS secara dinamis (bekerja mulus di file:// tanpa CORS fetch).
const loadedScripts = new Set();
function loadScript(src) {
  if (!src || loadedScripts.has(src)) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => { loadedScripts.add(src); resolve(); };
    s.onerror = () => reject(new Error(`Gagal memuat ${src}`));
    document.head.appendChild(s);
  });
}

Object.assign(CORE, {
  $, $$, esc, pad, boldTerms, plain, rich, firstSentence, stepItem, shuffle, optionOrder,
  parseNum, fmtNum, tolOf, player, toast, initTooltips, initMathObserver, renderMath, loadScript,
});
})();
