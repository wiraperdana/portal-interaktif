// Halaman lantai topik: Beranda topik (dengan tab Mindmap XMind + otomatis), Persiapan,
// Halaman modul (Inti, Pendalaman, Cek pemahaman), Kuis modul, Turunkan sendiri, dan Pencarian.
(() => {
'use strict';
const CORE = (window.PORTAL_CORE = window.PORTAL_CORE || {});
const {
  $, $$, esc, pad, plain, rich, stepItem, optionOrder,
  isMultiTopic, getContent, getP, getBab, mod, shortOf, vx, voice, termKey,
  progress, doneCount, statusOf, topicBucket, save, award, badge, checkBadges,
  topicBase, modHref, topicHomeHref, PASS, RECALL_MIN,
  img, topicMindmap, moduleMindmap, getXMind, xmindBlock, bindXMindTabs,
  topicPracticeList, frame, show,
} = CORE;

const richTerms = t => esc(t).replace(/\*\*(.+?)\*\*/g, (_, x) => {
  const k = termKey(x);
  return k ? `<button type="button" class="term-inline" data-term="${esc(k)}" data-label="${esc(x)}">${x}</button>` : `<strong>${x}</strong>`;
});
const unitText = u => [u.question, u.example, ...(u.steps || []), u.define, u.contrast, u.lecturer, u.check?.q, u.check?.a].filter(Boolean).map(plain).join(' ');

const posterName = i => `poster-m${pad(i + 1)}`;
const slideName = (i, k) => `slide-m${pad(i + 1)}-${pad(k + 1)}`;
const hasSlide = (i, k) => !!getP().imageSizes[slideName(i, k)];

function slideAlt(u) {
  const sl = u.slide || {};
  const parts = sl.grid ? sl.grid.map(g => g[1]) : (sl.points || []).map(p => plain(p[1]));
  return `Slide infografis ${u.title}: ${parts.join('; ')}. ${plain(sl.takeaway || '')}`;
}

let slideCtx = null;
function slideList(i) {
  const C = getContent();
  return (C.modules[i].sections || []).map((_, k) => k).filter(k => hasSlide(i, k));
}
function renderSlide() {
  const C = getContent();
  const { i, k } = slideCtx, list = slideList(i), pos = list.indexOf(k);
  $('#slideStage').innerHTML = img(slideName(i, k), slideAlt(C.modules[i].sections[k]));
  $('#slideCount').textContent = `${pos + 1} / ${list.length}`;
  $('#slidePrev').disabled = pos <= 0;
  $('#slideNext').disabled = pos >= list.length - 1;
}
function openSlide(i, k) { slideCtx = { i, k }; renderSlide(); $('#slideDialog').showModal(); }
function initDialogs() {
  const stepSlide = d => {
    if (!slideCtx) return;
    const list = slideList(slideCtx.i), pos = list.indexOf(slideCtx.k) + d;
    if (pos >= 0 && pos < list.length) { slideCtx.k = list[pos]; renderSlide(); }
  };
  $('#slidePrev').onclick = () => stepSlide(-1);
  $('#slideNext').onclick = () => stepSlide(1);
  $('#slideDialog').addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') $('#slideNext').click();
    if (e.key === 'ArrowLeft') $('#slidePrev').click();
  });
}

function openTerm(label, def) {
  $('#termTitle').textContent = label;
  $('#termBody').textContent = (def || 'Definisi belum tersedia.').replace(/–/g, '-');
  $('#termDialog').showModal();
}

function scrollToId(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
}

function bindPageActions() {
  const P = getP();
  $$('#main [data-term]').forEach(el => el.onclick = () => openTerm(el.dataset.label, P.termDefinitions[el.dataset.term]));
  $$('#main [data-goto]').forEach(el => el.onclick = e => { e.preventDefault(); scrollToId(el.dataset.goto); });
}

function simKit(name) {
  const C = getContent();
  return {
    $, $$, esc, player: CORE.player, parseNum: CORE.parseNum, fmtNum: CORE.fmtNum,
    text: (C.simulations && C.simulations[name]) || {},
    award: (id, xp, label) => award(`sim-${CORE.activeTopicId || 0}-${name}-${id}`, xp, label),
    badge,
  };
}

function skimBlock() {
  const C = getContent(), P = getP();
  return `<ol class="skim">${(C.modules || []).map((_, i) => {
    const m = mod(i), st = statusOf(i);
    const terms = (P.canonicalTopics[i] || []).map(t => [t, termKey(t)]).filter(([, k]) => k);
    return `<li class="${m.bab.cls}"><a class="skim-n" href="${modHref(m.num)}">${pad(m.num)}</a><div>
      <a class="skim-t" href="${modHref(m.num)}"><strong>${esc(shortOf(m))}</strong>${st.icon ? `<i class="ph ph-${st.icon} ${st.cls}" aria-label="${st.label}"></i>` : ''}</a>
      <p>${esc(m.goal)}</p>
      ${terms.length ? `<div class="chips">${terms.map(([t, k]) => `<button class="chip" type="button" data-term="${esc(k)}" data-label="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}
    </div></li>`;
  }).join('')}</ol>`;
}

function chapterLists() {
  const BAB = getBab();
  return `<div class="chapters">${BAB.map(b => `<section class="chapter ${b.cls}"><header><small>${esc(b.label)}</small><h3>${esc(b.title)}</h3><p>${esc(b.sub || '')}</p></header><ol>${b.mods.map(i => {
    const m = mod(i), st = statusOf(i);
    return `<li><a class="mod-row" href="${modHref(m.num)}"><span class="n">${pad(m.num)}</span><span><strong>${esc(shortOf(m))}</strong><span class="h">${esc(m.short ? m.title : m.hook)}</span></span><span class="st ${st.cls}">${st.icon ? `<i class="ph ph-${st.icon}" aria-hidden="true"></i>` : ''}${st.label}</span></a></li>`;
  }).join('')}</ol></section>`).join('')}</div>`;
}

function practiceBlock() {
  const C = getContent();
  return `<div class="practice-grid">${(C.modules || []).map((_, i) => {
    const m = mod(i), p = progress(i);
    return `<a class="practice-mod ${p.done ? 'done' : ''}" href="${modHref(m.num, 'cek-soal')}"><span class="n">${pad(m.num)}</span><span><strong>${esc(m.title)}</strong><small>${p.answered ? `Kuis ${p.correct}/${p.total} benar` : 'Kuis belum dikerjakan'}</small></span>${p.done ? '<i class="ph ph-check-circle" aria-hidden="true"></i>' : ''}</a>`;
  }).join('')}</div>`;
}

function home() {
  const C = getContent(), T = C.topic, b = topicBucket();
  const mods = C.modules || [], nmod = mods.length;
  const base = topicBase();
  const practs = topicPracticeList();
  const hasXm = !!getXMind(CORE.activeTopicId);
  const bankTopicCount = ((window.PORTAL_BANK && window.PORTAL_BANK.items) || []).filter(q => !isMultiTopic() || Number(q.topic) === Number(CORE.activeTopicId)).length;
  frame(base || '/', [[T.short]], null, 'topic');

  const next = nmod ? (b.last != null && mods[b.last] ? mod(b.last) : mod(0)) : null;
  const primaryActions = nmod
    ? (C.prep && b.last == null
      ? `<a class="btn" href="#${base}/persiapan">Mulai dari Persiapan<i class="ph ph-arrow-right" aria-hidden="true"></i></a><a class="btn ghost" href="${modHref(1)}">Langsung ke Modul 01</a>`
      : `<a class="btn" href="${modHref(next.num)}">${b.last != null ? 'Lanjutkan' : 'Mulai belajar'}<i class="ph ph-arrow-right" aria-hidden="true"></i></a>${C.prep ? `<a class="btn ghost" href="#${base}/persiapan">Persiapan</a>` : ''}`)
    : (practs.length ? `<a class="btn" href="#${base}/practice/${practs[0].id}">Buka Buku Kerja<i class="ph ph-arrow-right" aria-hidden="true"></i></a>` : '');

  const examHref = isMultiTopic() ? '#/simulasi' : '#/ujian';
  const mindmapSection = (hasXm && nmod)
    ? `<div class="section-head mm-head"><h2>Mindmap topik</h2><div class="mm-tabs" role="tablist"><button type="button" class="pill-btn on" role="tab" aria-selected="true" data-mmtab="xmind">Mindmap XMind</button><button type="button" class="pill-btn" role="tab" aria-selected="false" data-mmtab="auto">Peta modul</button></div></div>
       <div id="mmPaneXmind">${xmindBlock(CORE.activeTopicId)}</div>
       <div id="mmPaneAuto" hidden>${topicMindmap()}</div>`
    : hasXm
      ? `<div class="section-head"><h2>Mindmap topik (XMind)</h2></div>${xmindBlock(CORE.activeTopicId)}`
      : nmod
        ? `<div class="section-head"><h2>Mindmap topik</h2></div>${topicMindmap()}`
        : '';

  const practCards = practs.length
    ? `<div class="section-head"><h2>Buku kerja latihan berpembahasan</h2></div>
       <div class="practice-grid">${practs.map(p => `<a class="practice-mod" href="#${base}/practice/${esc(p.id)}"><span class="n"><i class="ph ph-notebook" aria-hidden="true"></i></span><span><strong>${esc(p.title)}</strong><small>${(p.steps || []).length} langkah · Konsep, Lembar isian, dan Tutor</small></span></a>`).join('')}</div>`
    : '';

  show(`
  <section class="hero">
    <div>
      <h1>${T.titleHtml || esc(T.title)}</h1>
      <p class="lead">${esc(T.lead)}</p>
      <div class="actions">
        ${primaryActions}
        ${bankTopicCount ? `<a class="btn ghost" href="#/bank?topic=${CORE.activeTopicId}"><i class="ph ph-list-checks" aria-hidden="true"></i>Bank soal (${bankTopicCount})</a>` : ''}
        <a class="btn ghost" href="${examHref}"><i class="ph ph-exam" aria-hidden="true"></i>${isMultiTopic() ? 'Simulasi' : 'Mode Ujian'}</a>
      </div>
      ${nmod ? `<div class="status-line">
        <span><strong>${doneCount()}/${nmod}</strong> modul selesai</span>
        <span>Berikutnya: <a href="${modHref(next.num)}">${pad(next.num)} ${esc(next.title)}</a></span>
      </div>` : ''}
    </div>
    ${T.heroArt ? `<figure>${img(T.heroArt, T.heroAlt || T.title, 'fetchpriority="high"')}</figure>` : ''}
  </section>

  ${(T.gains || []).length ? `<section class="gains" aria-labelledby="gainsTitle">
    <h2 id="gainsTitle">Setelah menguasai topik ini</h2>
    <ul>${T.gains.map(g => `<li><i class="ph ph-${g.icon}" aria-hidden="true"></i><div><strong>${esc(g.title)}</strong><p>${esc(g.text)}</p></div></li>`).join('')}</ul>
  </section>` : ''}

  ${practCards}
  ${mindmapSection}
  ${nmod ? `<div class="section-head"><h2>Yang harus kamu kuasai</h2></div>${skimBlock()}` : ''}
  ${nmod ? `<div class="section-head"><h2>Daftar modul</h2></div>${chapterLists()}` : ''}
  ${nmod ? `<div class="section-head"><h2>Kuis modul</h2></div>${practiceBlock()}` : ''}`);

  $$('[data-mmtab]').forEach(btn => {
    btn.onclick = () => {
      const xm = btn.dataset.mmtab === 'xmind';
      $$('[data-mmtab]').forEach(b => { b.classList.toggle('on', b === btn); b.setAttribute('aria-selected', String(b === btn)); });
      const px = $('#mmPaneXmind'), pa = $('#mmPaneAuto');
      if (px) px.hidden = !xm;
      if (pa) pa.hidden = xm;
      CORE.mountMindmaps();
    };
  });
}

function latihan() {
  const C = getContent(), T = C.topic, base = topicBase();
  const practs = topicPracticeList();
  const bankTopicCount = ((window.PORTAL_BANK && window.PORTAL_BANK.items) || []).filter(q => !isMultiTopic() || Number(q.topic) === Number(CORE.activeTopicId)).length;
  frame(`${base}/latihan`, [[T.short, base || '/'], ['Kuis modul']], null, 'topic');
  show(`<div class="page-head"><h1>Kuis modul</h1><p>Kuis tiap modul. Modul selesai setelah kuis lulus dan penjelasan dengan bahasamu ditulis.${bankTopicCount ? ` Untuk latihan puluhan soal C2 sampai C4, buka <a href="#/bank?topic=${CORE.activeTopicId}">Bank soal topik ini</a>.` : ''} Untuk latihan bertimer, buka <a href="#/${isMultiTopic() ? 'simulasi' : 'ujian'}">${isMultiTopic() ? 'Simulasi' : 'Mode Ujian'}</a>.</p></div>
  ${practs.length ? `<div class="section-head"><h2>Buku kerja latihan</h2></div><div class="practice-grid">${practs.map(p => `<a class="practice-mod" href="#${base}/practice/${esc(p.id)}"><span class="n"><i class="ph ph-notebook" aria-hidden="true"></i></span><span><strong>${esc(p.title)}</strong><small>${(p.steps || []).length} langkah berpembahasan</small></span></a>`).join('')}</div>` : ''}
  <div style="height:24px"></div>${practiceBlock()}`);
}

function diagramBlock(j) {
  const d = getP().diagrams[j];
  if (!d) return '';
  return `<figure class="figure" id="diagram-${j}">
    <header><h3>${esc(d.title)}</h3><small>${esc(d.ref || '')}</small></header>
    <div class="img-wrap">${img(d.image, `Diagram ${d.title}`, 'loading="lazy"')}</div>
    <div class="read">
      <p class="why">${esc(d.why)}</p>
      <ol class="read-steps">${(d.steps || []).map(s => `<li><span>${esc(s)}</span></li>`).join('')}</ol>
      <details class="reveal"><summary><i class="ph ph-caret-right" aria-hidden="true"></i>Pertanyaan analisis</summary><div class="inner"><p>${esc(d.question)}</p><p><strong>Jawaban yang baik:</strong></p><ul>${(d.criteria || []).map(c => `<li>${esc(c)}</li>`).join('')}</ul></div></details>
    </div>
  </figure>`;
}

function unitBlock(u, k, i) {
  u = vx(u);
  const label = (icon, text) => `<span class="unit-label"><i class="ph ph-${icon}" aria-hidden="true"></i>${text}</span>`;
  const tileData = Array.isArray(u.tiles) ? u.tiles : null;
  const tiles = tileData ? `<div class="tiles">${tileData.map(([t, d]) => `<div class="tile"><strong>${esc(t)}</strong><p>${esc(d)}</p></div>`).join('')}</div>` : '';
  return `<section class="unit" id="p-${k}">
    <h3>${esc(u.title)}</h3>
    ${u.brief ? `<p class="unit-brief">${esc(u.brief)}</p>` : ''}
    ${hasSlide(i, k) ? `<figure class="unit-slide"><button type="button" class="slide-open" data-slide="${k}" aria-label="Buka slide ${esc(u.title)} layar penuh">${img(slideName(i, k), slideAlt(u), 'loading="lazy"')}<span><i class="ph ph-arrows-out-simple" aria-hidden="true"></i>Layar penuh</span></button></figure>` : ''}
    <p class="unit-q">${esc(u.question)}</p>
    <div class="unit-example">${label('lightbulb', 'Contoh')}<p>${rich(u.example)}</p>
      ${u.steps ? `<ol class="unit-steps">${u.steps.map(stepItem).join('')}</ol>` : ''}
      ${u.note ? `<p class="unit-note"><i class="ph ph-info" aria-hidden="true"></i><span>${esc(u.note)}</span></p>` : ''}
    </div>
    <div class="unit-define">${label('book-open', 'Definisi')}<p>${richTerms(u.define)}</p></div>
    ${u.symbols ? `<div class="unit-symbols">${label('function', 'Simbol dan cara bacanya')}<dl>${u.symbols.map(([a, b]) => `<div><dt>${rich(a)}</dt><dd>${rich(b)}</dd></div>`).join('')}</dl></div>` : ''}
    ${tiles}
    ${u.derive ? `<div class="unit-derive" data-derive="${i}-${k}"></div>` : ''}
    ${u.contrast ? `<div class="unit-contrast">${label('scales', 'Yang sering tertukar')}<p>${rich(u.contrast)}</p></div>` : ''}
    ${u.mistakes ? `<div class="unit-mistakes">${label('warning-circle', 'Sering salah')}<ul>${u.mistakes.map(x => `<li>${rich(x)}</li>`).join('')}</ul></div>` : ''}
    ${u.lecturer ? `<div class="unit-lecturer">${label('star', 'Poin penting')}<p>${rich(u.lecturer)}</p></div>` : ''}
    <details class="unit-check"><summary><i class="ph ph-question" aria-hidden="true"></i><span><b>Cek cepat.</b> ${esc(u.check.q)}</span></summary><p>${rich(u.check.a)}</p></details>
  </section>`;
}

function artBlock(a) {
  return `<figure class="art">${img(a.name, a.alt, 'loading="lazy"')}<figcaption>${esc(a.caption)}</figcaption></figure>`;
}

function completionPanel(i) {
  const p = progress(i);
  const row = (ok, text, sub) => `<li class="${ok ? 'ok' : ''}"><i class="ph ${ok ? 'ph-check-circle' : 'ph-circle'}" aria-hidden="true"></i><span><strong>${text}</strong><small>${sub}</small></span></li>`;
  return `<div class="complete ${p.done ? 'is-done' : ''}" id="completePanel">
    <div class="complete-head"><strong>${p.done ? 'Modul ini selesai' : 'Syarat modul selesai'}</strong><span>${p.done ? 'Tanda centang muncul di sidebar dan daftar modul.' : 'Dua syarat di bawah menentukan status selesai. Status tersimpan di browser ini.'}</span></div>
    <ul>
      ${row(p.recall, 'Penjelasan dengan bahasamu', p.recall ? 'Sudah ditulis.' : `Tulis minimal ${RECALL_MIN} karakter di kotak di bawah.`)}
      ${row(p.quizOk, `Kuis: minimal ${PASS} dari ${p.total} benar`, `Sekarang ${p.answered}/${p.total} dijawab, ${p.correct} benar.`)}
    </ul>
  </div>`;
}

const quizPos = {};
function quizView(i) {
  const C = getContent(), b = topicBucket();
  const qs = (C.modules[i] && C.modules[i].quiz) || [];
  const n = qs.length, ans = b.quiz[i] || {};
  const qKey = `${CORE.activeTopicId || 0}-${i}`;
  const allDone = Object.keys(ans).length === n;
  if (quizPos[qKey] == null) { const first = qs.findIndex((_, j) => ans[j] == null); quizPos[qKey] = first < 0 ? 'hasil' : first; }
  const k = quizPos[qKey];
  const dots = qs.map((q, j) => {
    const d = ans[j] != null, cls = d ? (ans[j] === q.key ? 'right' : 'wrong') : '';
    return `<button type="button" class="qdot ${cls}" data-go="${j}" ${k === j ? 'aria-current="step"' : ''} aria-label="Soal ${j + 1}${d ? (cls === 'right' ? ', benar' : ', salah') : ', belum dijawab'}">${j + 1}</button>`;
  }).join('') + `<button type="button" class="qdot qsum" data-go="hasil" ${allDone ? '' : 'disabled'} ${k === 'hasil' ? 'aria-current="step"' : ''}>Hasil</button>`;
  let body;
  if (k === 'hasil') {
    const p = progress(i);
    body = `<div class="qresult"><strong class="qscore">${p.correct}<small> / ${n}</small></strong>
      <p>${p.quizOk ? 'Kuis lulus. Syarat kuis untuk menyelesaikan modul sudah terpenuhi.' : `Butuh minimal ${PASS} jawaban benar. Buka lagi soal yang salah lewat nomornya di atas, lalu ulangi kuis.`}</p>
      <button class="btn ghost small" type="button" id="quizReset">Ulangi kuis</button></div>`;
  } else {
    const q = qs[k], done = ans[k] != null, ok = done && ans[k] === q.key;
    body = `<p class="qcount">Soal ${k + 1} dari ${n}</p><p class="q">${esc(q.text)}</p>
      <div class="options" role="group" aria-label="Pilihan jawaban soal ${k + 1}">${optionOrder(i, k, q.options.length, C.quizSeed).map((j, pos) => {
        const cls = done ? (j === q.key ? 'right' : j === ans[k] ? 'wrong' : '') : '';
        return `<button class="option ${cls}" type="button" data-k="${j}" ${done ? 'disabled' : ''} aria-pressed="${done && j === ans[k]}"><span class="k">${'ABCDE'[pos]}</span>${esc(q.options[j])}</button>`;
      }).join('')}</div>
      ${done ? `<div class="feedback"><strong class="${ok ? 'ok' : 'no'}">${ok ? 'Tepat.' : 'Belum tepat.'}</strong><p>${esc(q.why)}</p></div>` : ''}`;
  }
  const prev = k === 'hasil' ? n - 1 : k - 1;
  const next = k === 'hasil' ? null : k < n - 1 ? k + 1 : allDone ? 'hasil' : null;
  const foot = k === 'hasil' ? '' : `<div class="qfoot">
    <button class="btn ghost small" type="button" data-go="${prev}" ${prev < 0 ? 'disabled' : ''}><i class="ph ph-arrow-left" aria-hidden="true"></i>Sebelumnya</button>
    <button class="btn small" type="button" data-go="${next}" ${next == null ? 'disabled' : ''}>${k === n - 1 ? 'Lihat hasil' : 'Berikutnya'}<i class="ph ph-arrow-right" aria-hidden="true"></i></button></div>`;
  return `<div class="qnav" role="navigation" aria-label="Nomor soal">${dots}</div><div class="qbody" aria-live="polite">${body}</div>${foot}`;
}

function mountDerive(el, d, id) {
  const C = getContent(), b = topicBucket();
  let s = 0, helped = false;
  const finish = () => {
    if (s < d.steps.length) return;
    if (!helped) { b.derive[id] = 'clean'; award(`dd-${CORE.activeTopicId || 0}-${id}`, 20, 'Penurunan tuntas tanpa bantuan'); }
    else if (b.derive[id] !== 'clean') b.derive[id] = 'helped';
    save(); checkBadges();
  };
  const draw = () => {
    const cur = d.steps[s];
    el.innerHTML = `<span class="unit-label"><i class="ph ph-stairs" aria-hidden="true"></i>Turunkan sendiri</span>
      ${d.intro ? `<p>${rich(d.intro)}</p>` : ''}
      ${s ? `<ol class="derive-done">${d.steps.slice(0, s).map(st => `<li><div>${rich(st.show)}</div>${st.why ? `<small>${rich(st.why)}</small>` : ''}</li>`).join('')}</ol>` : ''}
      ${cur ? `<div class="derive-ask"><p><b>Langkah ${s + 1} dari ${d.steps.length}.</b> ${rich(cur.prompt || 'Pilih langkah berikutnya.')}</p>
        <div class="options">${optionOrder(900 + id.length, s, cur.options.length, C.quizSeed).map((j, pos) => `<button class="option" type="button" data-k="${j}"><span class="k">${'ABCDE'[pos]}</span><span>${rich(cur.options[j])}</span></button>`).join('')}</div>
        <p class="derive-fb" aria-live="polite"></p>
        <button class="btn ghost small" type="button" data-reveal>Buka langkah ini</button></div>`
      : `<p class="derive-end"><i class="ph ph-check-circle" aria-hidden="true"></i>${helped ? 'Penurunan lengkap dengan bantuan. Ulangi tanpa membuka langkah untuk mendapat lencana.' : 'Penurunan lengkap tanpa membuka langkah.'} <button class="btn ghost small" type="button" data-restart>Ulangi</button></p>`}`;
    el.querySelectorAll('.option').forEach(btn => btn.onclick = () => {
      if (+btn.dataset.k === cur.key) { if (!helped) award(`d-${CORE.activeTopicId || 0}-${id}-${s}`, 5, 'Langkah penurunan benar'); s++; finish(); draw(); }
      else { btn.classList.add('wrong'); btn.disabled = true; el.querySelector('.derive-fb').innerHTML = rich(cur.hint || 'Belum tepat. Periksa ukuran matriks atau tanda, lalu coba lagi.'); }
    });
    const rv = el.querySelector('[data-reveal]'); if (rv) rv.onclick = () => { helped = true; s++; finish(); draw(); };
    const rs = el.querySelector('[data-restart]'); if (rs) rs.onclick = () => { s = 0; helped = false; draw(); };
  };
  draw();
}

function modulePage(num, anchor) {
  const C = getContent(), P = getP(), T = C.topic, b = topicBucket();
  const i = num - 1;
  if (!P.modules[i]) { location.hash = topicHomeHref(); return; }
  const m = mod(i), bab = m.bab, nmod = P.modules.length, base = topicBase();
  b.visited[i] = true; b.last = i; save();
  const crumbs = [[T.short, base || '/'], [bab.label, base || '/'], [`${pad(m.num)} ${m.title}`]];
  frame('', crumbs, i, 'topic');

  const R = C.modules[i];
  const informal = voice() === 'santai' && R.informal && R.informal.inti;
  const I = informal ? { ...R.inti, ...informal } : R.inti;
  const sections = (R.sections || []).map(u => [u.title, unitText(u)]);
  const SIMS = window.PORTAL_SIMS || {};
  const after = {};
  const put = (k, html) => { (after[k] = after[k] || []).push(html); };
  let firstSimId = null;
  (R.sections || []).forEach((u, k) => {
    (u.diagrams || []).forEach(j => put(k, diagramBlock(j)));
    if (u.art) put(k, artBlock(u.art));
    if (u.sim && SIMS[u.sim]) {
      const sid = `sim-${u.sim}`;
      if (!firstSimId) firstSimId = sid;
      put(k, `<div class="sim-mount" id="${sid}" data-sim="${u.sim}"></div>`);
    }
  });
  const terms = (P.canonicalTopics[i] || []).map(t => [t, termKey(t)]).filter(([, k]) => k);
  const gradeRubric = C.gradeRubric || [
    ['Konsep inti tepat', 'Gagasan utamanya sesuai dengan contoh penjelasan, meski kata-katanya berbeda.'],
    ['Sebab dan akibat runtut', 'Urutan kejadiannya jelas: apa yang terjadi, lalu mengapa hasilnya begitu.'],
    ['Istilah dipakai dengan benar', 'Istilah teknis di modul ini dipakai sesuai artinya.'],
  ];

  const toc = [
    ['inti', 'Inti', 1], ['inti-cerita', 'Cerita'], ['inti-konsep', 'Konsep'],
    ['pendalaman', 'Pendalaman', 1], ['p-peta', 'Mindmap modul'], ...sections.map((s, k) => [`p-${k}`, s[0]]),
    ['cek', 'Cek pemahaman', 1], ['cek-ingat', 'Penjelasan ulang'], ['cek-soal', 'Kuis'],
  ];

  const assetPrefix = (isMultiTopic() && window.PORTAL_COURSE?.topics?.[CORE.activeTopicId]?.assetsDir) || 'assets';
  show(`<div class="mod-page">
  <article>
    <header class="mod-head">
      <div class="mod-kicker">${esc(bab.label)} · Modul ${pad(m.num)}</div>
      <h1>${esc(m.title)}</h1>
      <p class="hook">${esc(m.hook)}</p>
      <div class="mod-meta"><span><i class="ph ph-target" aria-hidden="true"></i>${esc(m.goal)}</span><span id="modStatus"></span>${firstSimId ? `<a class="mod-sim-jump" href="${modHref(num, firstSimId)}" data-goto="${firstSimId}"><i class="ph ph-play-circle" aria-hidden="true"></i>Lompat ke simulasi interaktif</a>` : ''}</div>
      ${P.imageSizes[posterName(i)] ? `<figure class="mod-poster" id="infografis"><a href="${assetPrefix}/${posterName(i)}.webp" target="_blank" rel="noopener">${img(posterName(i), `Infografis lengkap ${m.title}`, 'loading="lazy"')}</a><figcaption>Infografis modul: seluruh pembahasan dalam satu gambar. Klik untuk memperbesar.</figcaption></figure>` : ''}
    </header>

    <section class="part" id="inti">
      <div class="part-label"><span class="part-icon"><i class="ph ph-lightbulb" aria-hidden="true"></i></span><div><small>Bagian 1 dari 3</small><h2>Inti</h2></div></div>
      <div class="story" id="inti-cerita">
        ${I.art ? img(I.art, `Ilustrasi cerita ${m.title}`, 'loading="lazy"') : ''}
        <div class="story-text">
          ${(I.beats || []).map(([l, t]) => `<div class="beat"><small>${esc(l)}</small><p>${esc(t)}</p></div>`).join('')}
        </div>
      </div>
      <div class="define" id="inti-konsep"><small>Konsep</small><p>${richTerms(I.concept)}</p></div>
      ${I.mapping ? `<div class="mapping-table"><strong>Dari cerita ke istilah</strong><ul>${I.mapping.map(([a, bb]) => `<li><span>${esc(a)}</span><i class="ph ph-arrow-right" aria-hidden="true"></i><b>${esc(bb)}</b></li>`).join('')}</ul></div>`
        : `<div class="mapping"><i class="ph ph-arrows-left-right" aria-hidden="true"></i><strong>Dari cerita ke istilah</strong><p>${esc(m.mapping)}</p></div>`}
      ${terms.length ? `<div class="chips"><span>Istilah di modul ini</span>${terms.map(([t, k]) => `<button class="chip" type="button" data-term="${esc(k)}" data-label="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}
    </section>

    <section class="part" id="pendalaman">
      <div class="part-label"><span class="part-icon"><i class="ph ph-stack" aria-hidden="true"></i></span><div><small>Bagian 2 dari 3</small><h2>Pendalaman</h2></div></div>
      <p class="skip-link"><a href="${modHref(num, 'cek-soal')}" data-goto="cek-soal"><i class="ph ph-arrow-down" aria-hidden="true"></i>Sudah paham? Langsung ke kuis</a></p>
      <div class="sub" id="p-peta"><h3>Mindmap modul</h3></div>
      ${moduleMindmap(i)}
      ${(R.sections || []).map((u, k) => `${unitBlock(u, k, i)}${(after[k] || []).join('')}`).join('')}
      <div class="note warn"><strong>Batas yang perlu diingat</strong><p>${esc(m.trap)}</p></div>
    </section>

    <section class="part" id="cek">
      <div class="part-label"><span class="part-icon"><i class="ph ph-check-square" aria-hidden="true"></i></span><div><small>Bagian 3 dari 3</small><h2>Cek pemahaman</h2></div></div>
      <div class="check">
        <div id="completeMount"></div>
        <div class="card" id="cek-ingat">
          <h3>Penjelasan dengan bahasamu</h3>
          <p class="q">${esc(I.recall)}</p>
          <label class="sr" for="recall">Jawabanmu</label>
          <textarea id="recall" placeholder="Tulis sebab, akibat, dan istilah yang terkait">${esc(b.notes[i] || '')}</textarea>
          <span class="saved" id="recallCount"></span>
          <div class="ai-grade">
            <button class="btn ghost small" type="button" id="gradeBtn"><i class="ph ph-sparkle" aria-hidden="true"></i>Minta penilaian AI</button>
            <div id="gradeOut" aria-live="polite"></div>
          </div>
          <details class="reveal"><summary><i class="ph ph-caret-right" aria-hidden="true"></i>Lihat contoh penjelasan</summary><div class="inner"><p>${esc(I.answer)}</p><p class="muted">Periksa alasanmu, bukan kemiripan kata.</p></div></details>
        </div>
        <div class="card" id="cek-soal">
          <div class="quiz-head"><h3>Kuis</h3></div>
          <p class="muted">${(R.quiz || []).length} soal pilihan ganda. Jawaban langsung diperiksa beserta alasannya.</p>
          <div class="quiz" id="quiz"></div>
        </div>
      </div>
    </section>

    <nav class="pager" aria-label="Modul sebelum dan sesudah">
      ${i > 0 ? `<a href="${modHref(num - 1)}"><small>Sebelumnya</small><strong>${pad(num - 1)} ${esc(mod(i - 1).title)}</strong></a>` : ''}
      ${i < nmod - 1 ? `<a class="next" href="${modHref(num + 1)}"><small>Berikutnya</small><strong>${pad(num + 1)} ${esc(mod(i + 1).title)}</strong></a>` : `<a class="next" href="#${base}/latihan"><small>Berikutnya</small><strong>Kuis modul</strong></a>`}
    </nav>
  </article>
  <aside class="toc" aria-label="Di halaman ini"><strong>Di halaman ini</strong><ol>${toc.map(([id, label, top]) => `<li class="${top ? 'lvl1' : ''}"><a href="${modHref(num, id)}" data-target="${id}">${esc(label)}</a></li>`).join('')}</ol></aside>
  </div>`);

  const qKey = `${CORE.activeTopicId || 0}-${i}`;
  const refresh = () => {
    $('#completeMount').innerHTML = completionPanel(i);
    const st = statusOf(i);
    $('#modStatus').innerHTML = st.label ? `<i class="ph ph-${st.icon}" aria-hidden="true"></i>${st.label}` : '';
    $('#modStatus').className = `mod-status ${st.cls}`;
    const n = (b.notes[i] || '').trim().length;
    if (progress(i).recall) award(`recall-${CORE.activeTopicId || 0}-${i}`, 10, 'Penjelasan ditulis');
    if (progress(i).done) award(`done-${CORE.activeTopicId || 0}-${i}`, 50, `Modul ${pad(num)} selesai`);
    $('#recallCount').textContent = n >= RECALL_MIN ? 'Tersimpan otomatis di browser ini.' : `${n}/${RECALL_MIN} karakter minimal. Tersimpan otomatis.`;
    frame('', crumbs, i, 'topic');
  };
  const renderQuiz = () => {
    $('#quiz').innerHTML = quizView(i);
    $$('#quiz .option').forEach(el => el.onclick = () => {
      const k = quizPos[qKey];
      b.quiz[i] = b.quiz[i] || {};
      if (b.quiz[i][k] != null) return;
      b.quiz[i][k] = +el.dataset.k;
      if (b.quiz[i][k] === R.quiz[k].key) award(`q-${CORE.activeTopicId || 0}-${i}-${k}`, 10, 'Jawaban kuis benar');
      save(); renderQuiz(); refresh();
    });
    $$('#quiz [data-go]').forEach(el => el.onclick = () => {
      const g = el.dataset.go;
      quizPos[qKey] = g === 'hasil' ? 'hasil' : +g;
      renderQuiz();
    });
    const reset = $('#quizReset');
    if (reset) reset.onclick = () => { delete b.quiz[i]; quizPos[qKey] = 0; save(); renderQuiz(); refresh(); };
  };
  renderQuiz();
  $('#recall').oninput = e => { b.notes[i] = e.target.value; save(); refresh(); };
  $('#gradeBtn').onclick = () => {
    const n = (b.notes[i] || '').trim().length;
    if (n < RECALL_MIN) { $('#gradeOut').innerHTML = `<p class="grade-note">Tulis minimal ${RECALL_MIN} karakter dulu, supaya ada yang bisa dinilai.</p>`; return; }
    $('#gradeOut').innerHTML = `<div class="grade-card">
      <strong>AI akan menilai dengan tiga kriteria</strong>
      <ol>${gradeRubric.map(([t, d]) => `<li><b>${t}</b><span>${d}</span></li>`).join('')}</ol>
      <p class="grade-scale">Setiap kriteria diberi nilai Belum, Cukup, atau Kuat, lalu satu saran perbaikan yang paling berdampak.</p>
      <p class="grade-note"><i class="ph ph-info" aria-hidden="true"></i>Mockup: penilaian belum tersambung. Penilaian AI membantu belajar dan tidak mengubah status selesai modul.</p>
    </div>`;
  };
  refresh();

  bindPageActions();
  $$('[data-slide]').forEach(btn => btn.onclick = () => openSlide(i, +btn.dataset.slide));
  $$('.toc a[data-target]').forEach(a => a.onclick = e => { e.preventDefault(); scrollToId(a.dataset.target); });
  const links = new Map($$('.toc a[data-target]').map(a => [a.dataset.target, a]));
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => { if (en.isIntersecting) { links.forEach(a => a.classList.remove('active')); links.get(en.target.id)?.classList.add('active'); } });
  }, { rootMargin: '-80px 0px -70% 0px' });
  links.forEach((_, id) => { const el = document.getElementById(id); if (el) io.observe(el); });

  $$('.sim-mount').forEach(el => { if (SIMS[el.dataset.sim]) SIMS[el.dataset.sim].mount(el, simKit(el.dataset.sim)); });
  $$('[data-derive]').forEach(el => { const [a, bb] = el.dataset.derive.split('-').map(Number); mountDerive(el, C.modules[a].sections[bb].derive, el.dataset.derive); });
  if (anchor) requestAnimationFrame(() => scrollToId(anchor));
  else window.scrollTo(0, 0);
}

function persiapan() {
  const C = getContent(), T = C.topic, Q = vx(C.prep || {}), b = topicBucket(), base = topicBase();
  frame(`${base}/persiapan`, [[T.short, base || '/'], ['Persiapan']], null, 'topic');
  show(`<div class="page-head"><h1>${esc(Q.title || 'Persiapan')}</h1><p>${rich(Q.intro || '')}</p></div>
  ${Q.usage ? `<section class="gains"><h2>Cara memakai portal ini</h2><ul>${Q.usage.map(g => `<li><i class="ph ph-${g.icon}" aria-hidden="true"></i><div><strong>${esc(g.title)}</strong><p>${rich(g.text)}</p></div></li>`).join('')}</ul></section>` : ''}
  <div class="section-head"><h2>Yang harus kamu kuasai</h2></div>${skimBlock()}
  ${Q.story ? `<div class="section-head"><h2>Alur ceritanya</h2></div><ol class="story-map">${Q.story.map((x, j) => `<li><span class="n">${j + 1}</span><div><strong>${rich(x.q)}</strong><p>${richTerms(x.a)}</p>${x.module ? `<a href="${modHref(x.module)}">Modul ${pad(x.module)} · ${esc(shortOf(mod(x.module - 1)))}</a>` : ''}</div></li>`).join('')}</ol>` : ''}
  ${Q.oneLine ? `<div class="one-line"><small>Seluruh materi dalam satu kalimat</small><p>${richTerms(Q.oneLine)}</p></div>` : ''}
  ${Q.mini ? `<div class="section-head"><h2>${esc(Q.mini.title || 'Data mini')}</h2></div><p>${rich(Q.mini.intro || '')}</p>
    <div class="table-wrap"><table class="mini-table"><thead><tr>${Q.mini.headers.map(h => `<th>${rich(h)}</th>`).join('')}</tr></thead><tbody>${Q.mini.rows.map(r => `<tr>${r.map(c => `<td>${rich(String(c))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    ${Q.mini.note ? `<p class="muted">${rich(Q.mini.note)}</p>` : ''}` : ''}
  ${Q.kit ? `<div class="section-head"><h2>Bekal pengetahuan</h2></div>${Q.kitIntro ? `<p>${rich(Q.kitIntro)}</p>` : ''}<div class="kit">${Q.kit.map(k => `<div class="kit-card"><strong>${rich(k.title)}</strong><p>${rich(k.body)}</p></div>`).join('')}</div>` : ''}
  ${Q.checks ? `<div class="section-head"><h2>Cek bekal</h2></div><div id="prepChecks"></div>` : ''}
  ${C.traps ? `<div class="section-head"><h2>Jebakan di bahan sumber</h2></div>${C.trapsIntro ? `<p>${rich(C.trapsIntro)}</p>` : ''}
    <div class="table-wrap"><table class="trap-table"><thead><tr><th>Bagian</th><th>Tertulis</th><th>Yang benar</th><th>Keyakinan</th></tr></thead><tbody>${C.traps.map(t => `<tr><td>${esc(t.where)}</td><td>${rich(t.written)}</td><td>${rich(t.correct)}</td><td><span class="conf ${t.confidence === 'Tinggi' ? 'hi' : 'mid'}">${esc(t.confidence)}</span></td></tr>`).join('')}</tbody></table></div>` : ''}
  <div class="actions prep-go"><a class="btn" href="${modHref(1)}">Mulai Modul 01<i class="ph ph-arrow-right" aria-hidden="true"></i></a></div>`);
  if (Q.checks) {
    const el = $('#prepChecks');
    const draw = () => {
      el.innerHTML = Q.checks.map((q, j) => {
        const a = b.prep[j], done = a != null;
        return `<div class="card prep-q" data-j="${j}"><p class="q">${rich(q.text)}</p><div class="options">${optionOrder(800, j, q.options.length, C.quizSeed).map((o, pos) => {
          const cls = done ? (o === q.key ? 'right' : o === a ? 'wrong' : '') : '';
          return `<button class="option ${cls}" type="button" data-k="${o}" ${done ? 'disabled' : ''}><span class="k">${'ABCDE'[pos]}</span>${rich(q.options[o])}</button>`;
        }).join('')}</div>${done ? `<div class="feedback"><strong class="${a === q.key ? 'ok' : 'no'}">${a === q.key ? 'Tepat.' : 'Belum tepat.'}</strong><p>${rich(q.why)}</p></div>` : ''}</div>`;
      }).join('') + `<button class="btn ghost small" type="button" id="prepReset">Ulangi cek bekal</button>`;
      el.querySelectorAll('.option').forEach(btn => btn.onclick = () => {
        const j = +btn.closest('.prep-q').dataset.j;
        b.prep[j] = +btn.dataset.k; save();
        if (b.prep[j] === Q.checks[j].key) award(`prep-${CORE.activeTopicId || 0}-${j}`, 5, 'Cek bekal benar');
        if (Q.checks.every((q, x) => b.prep[x] === q.key)) badge('siap');
        draw();
      });
      $('#prepReset').onclick = () => { b.prep = {}; save(); draw(); };
    };
    draw();
  }
}

function search(qs) {
  const C = getContent(), P = getP(), T = C.topic, base = topicBase();
  frame('', [[T.short, base || '/'], ['Cari']], null, isMultiTopic() && CORE.activeFloor === 'course' ? 'course' : 'topic');
  const idx = [];
  (P.modules || []).forEach((_, i) => {
    const m = mod(i);
    idx.push({ href: modHref(m.num, 'inti'), meta: `Modul ${pad(m.num)} · ${m.title}`, title: m.title, text: `${m.hook} ${plain(m.inti.concept)} ${(m.inti.beats || []).map(x => x[1]).join(' ')}` });
    (C.modules[i].sections || []).forEach((u, k) => idx.push({ href: modHref(m.num, `p-${k}`), meta: `Modul ${pad(m.num)} · ${m.title}`, title: u.title, text: unitText(u) }));
  });
  Object.entries(P.termDefinitions || {}).forEach(([k, d]) => {
    const i = (P.canonicalTopics || []).findIndex(list => list.some(t => termKey(t) === k));
    if (i >= 0) idx.push({ href: modHref(i + 1, 'inti-konsep'), meta: `Modul ${pad(i + 1)} · ${mod(i).title} · istilah`, title: k, text: d });
  });
  ((window.PORTAL_BANK && window.PORTAL_BANK.items) || []).forEach(q => {
    idx.push({ href: `#/bank?topic=${q.topic}&id=${encodeURIComponent(q.id)}`, meta: `Bank soal · Topik ${q.topic} · ${q.level || ''}`, title: q.id, text: `${q.stem} ${q.explain || ''}` });
  });
  const q = qs.trim(), words = q.toLowerCase().split(/\s+/).filter(Boolean);
  $('#searchInput').value = q;
  const hits = words.length ? idx.filter(e => words.every(w => (e.title + ' ' + e.text).toLowerCase().includes(w))).slice(0, 30) : [];
  const re = words.length ? new RegExp(`(${words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi') : null;
  const snip = t => {
    const spans = []; t.replace(/\$\$[\s\S]+?\$\$|\$[^$]+?\$/g, (m, at) => { spans.push([at, at + m.length]); return m; });
    const inside = x => spans.find(([a, b]) => x > a && x < b);
    let from = Math.max(0, t.toLowerCase().indexOf(words[0]) - 60), to = Math.min(t.length, from + 220);
    let sp = inside(from); if (sp) from = sp[0];
    sp = inside(to); if (sp) to = sp[1];
    const cut = t.slice(from, to), out = [];
    let last = 0;
    cut.replace(/\$\$[\s\S]+?\$\$|\$[^$]+?\$/g, (m, at) => { out.push(esc(cut.slice(last, at)).replace(re, '<mark>$1</mark>'), esc(m)); last = at + m.length; return m; });
    out.push(esc(cut.slice(last).replace(/\$/g, '')).replace(re, '<mark>$1</mark>'));
    return (from ? '…' : '') + out.join('') + (to < t.length ? '…' : '');
  };
  show(`<div class="page-head"><h1>Hasil pencarian</h1><p>${words.length ? `${hits.length} bagian cocok dengan “${esc(q)}”.` : 'Ketik konsep atau istilah di kolom cari.'}</p></div>
    <div class="results">${hits.map(h => `<a class="result" href="${h.href}"><small>${esc(h.meta)}</small><strong>${esc(h.title)}</strong><p>${snip(h.text)}</p></a>`).join('') || (words.length ? '<p class="empty">Belum ada yang cocok. Coba kata yang lebih pendek, atau istilah Inggrisnya.</p>' : '')}</div>`);
}

Object.assign(CORE, {
  richTerms, unitText, initDialogs, openTerm, scrollToId, bindPageActions, simKit,
  skimBlock, chapterLists, practiceBlock, home, latihan, modulePage, persiapan, search,
});
})();
