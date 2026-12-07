// Kerangka antarmuka (sidebar dua lantai, rail, breadcrumb, pemilih topik), mindmap (otomatis + XMind),
// halaman Semua topik, dan halaman Pencapaian.
(() => {
'use strict';
const CORE = (window.PORTAL_CORE = window.PORTAL_CORE || {});
const {
  $, $$, esc, pad, plain, boldTerms, firstSentence,
  isMultiTopic, getCourse, getContent, getP, getBab, mod, shortOf, termKey,
  progress, doneCount, statusOf, getGame, levelOf, topicBucket, save,
  topicBase, modHref, topicHomeHref, XP_RULES,
} = CORE;

const MM_COLORS = ['var(--mm1)', 'var(--mm2)', 'var(--mm3)', 'var(--mm4)', 'var(--mm5)', 'var(--mm6)', 'var(--mm7)', 'var(--mm8)'];
const MM = new Map();
let mmSeq = 0;

function img(name, alt, extra = '') {
  const P = getP();
  const [w, h] = P.imageSizes[name] || [1400, 934];
  const prefix = (isMultiTopic() && window.PORTAL_COURSE?.topics?.[CORE.activeTopicId]?.assetsDir) || 'assets';
  return `<img src="${prefix}/${name}.webp" alt="${esc(alt)}" width="${w}" height="${h}" ${extra}>`;
}

function mindmap(spec, key) {
  const id = `mm${++mmSeq}`;
  MM.set(id, { spec, key });
  return `<div class="mm-mount" id="${id}"></div>`;
}
function toLib(n) {
  const out = { label: n.label, note: n.note, num: n.num, href: n.href, color: n.color, id: n.id, open: n.open };
  if (n.goto) out.attrs = { 'data-goto': n.goto };
  if (n.term) out.attrs = { 'data-term': n.term, 'data-label': n.label };
  if (n.kids && n.kids.length) out.kids = n.kids.map(toLib);
  return out;
}
function mountMindmaps() {
  MM.forEach(({ spec, key }, id) => {
    const host = document.getElementById(id);
    if (!host) { MM.delete(id); return; }
    if (!window.MindmapHTML) { MM.delete(id); return; }
    window.MindmapHTML.render(host, toLib(spec), {
      layout: spec.layout || 'auto',
      storageKey: `${CORE.storageKey()}:mm:${key}`,
      tipAttr: 'data-tip',
      palette: MM_COLORS,
      labels: { expandAll: 'Buka semua cabang', collapseAll: 'Lipat semua cabang', expand: c => `Buka ${c} cabang`, collapse: 'Lipat cabang' },
      icons: { expandAll: '<i class="ph ph-arrows-out-line-vertical" aria-hidden="true"></i>', collapseAll: '<i class="ph ph-arrows-in-line-vertical" aria-hidden="true"></i>' },
      onRender: () => CORE.bindPageActions && CORE.bindPageActions(),
    });
    MM.delete(id);
  });
}

function unitLeaves(u) {
  const list = (u.slide && u.slide.grid) ? u.slide.grid.map(([, name, desc]) => [name, desc]) : Array.isArray(u.tiles) ? u.tiles : null;
  if (list) return list.map(([name, desc]) => ({ label: name, note: desc, term: termKey(name) || undefined }));
  return [...new Set(boldTerms(u.define))].filter(t => t.toLowerCase() !== (u.title || '').toLowerCase()).map(t => ({ label: t, term: termKey(t) || undefined }));
}

function topicMindmap() {
  const C = getContent(), T = C.topic, BAB = getBab();
  return mindmap({
    label: T.short, note: T.title,
    kids: BAB.map(b => ({
      label: b.title, num: b.label, color: `var(--ch${b.idx + 1})`, id: `bab${b.idx}`, open: true,
      kids: b.mods.map(i => {
        const m = mod(i);
        const units = (C.modules[i].sections || []).map(u => ({ label: u.title, note: u.brief || firstSentence(plain(u.define)) }));
        return {
          label: m.title, num: pad(m.num), href: modHref(m.num), id: `modul${m.num}`,
          kids: units.map((u, k) => ({ ...u, href: modHref(m.num, `p-${k}`) })),
        };
      }),
    })),
  }, `topik-${CORE.activeTopicId || 0}`);
}

function moduleMindmap(i) {
  const C = getContent(), m = mod(i), R = C.modules[i];
  const units = (R.sections || []).map((u, k) => ({ label: u.title, note: u.brief, goto: `p-${k}`, id: `p${k}`, kids: unitLeaves(u) }));
  return mindmap({
    label: m.title, note: m.hook, layout: 'right',
    kids: [
      { label: 'Inti', id: 'inti', open: true, color: MM_COLORS[0], kids: [{ label: 'Cerita', goto: 'inti-cerita' }, { label: 'Konsep', goto: 'inti-konsep' }] },
      { label: 'Pendalaman', id: 'pendalaman', open: true, color: MM_COLORS[1], kids: units },
      { label: 'Cek pemahaman', id: 'cek', open: true, color: MM_COLORS[2], kids: [{ label: 'Penjelasan dengan bahasamu', goto: 'cek-ingat' }, { label: 'Kuis', goto: 'cek-soal' }] },
    ],
  }, `t${CORE.activeTopicId || 0}-modul${i + 1}`);
}

// Mindmap hasil impor XMind (window.PORTAL_MINDMAPS[topicId]).
function getXMind(tid = CORE.activeTopicId) {
  const all = window.PORTAL_MINDMAPS || {};
  return all[String(tid)] || all[tid] || null;
}

function decorateXMindNode(node, tid, depth = 0) {
  let rawLabel = String(node.label || '');
  let num = node.num;
  if (depth === 1 && !num) {
    const m = rawLabel.match(/^(\d+\.?)\s+(.+)$/);
    if (m) { num = m[1].replace(/\.$/, ''); rawLabel = m[2]; }
  }
  const out = {
    label: rawLabel,
    note: depth === 1 ? undefined : node.note,
    num,
    id: node.id,
    open: depth < 1 ? true : node.open,
    color: depth === 1 ? MM_COLORS[(node._idx || 0) % MM_COLORS.length] : node.color,
  };
  if (node.module) out.href = modHref(node.module, node.anchor || '', tid);
  else if (node.href) out.href = node.href;
  if (node.kids && node.kids.length) {
    out.kids = node.kids.map((k, idx) => decorateXMindNode({ ...k, _idx: idx }, tid, depth + 1));
  }
  return out;
}

function xmindBlock(tid = CORE.activeTopicId) {
  const xm = getXMind(tid);
  if (!xm || !xm.sheets || !xm.sheets.length) return '';
  const meta = (window.PORTAL_COURSE?.topics?.[tid]?.xmind) || xm.files || {};
  const links = [];
  if (meta.file) links.push(`<a class="btn ghost small" href="${esc(meta.file)}" download><i class="ph ph-download-simple" aria-hidden="true"></i>Unduh .xmind</a>`);
  if (meta.pdf) links.push(`<a class="btn ghost small" href="${esc(meta.pdf)}" target="_blank" rel="noopener"><i class="ph ph-file-pdf" aria-hidden="true"></i>Buka PDF A4</a>`);
  const tabs = xm.sheets.length > 1
    ? `<div class="xmind-sheets" role="tablist">${xm.sheets.map((sh, idx) => `<button type="button" class="pill-btn ${idx === 0 ? 'on' : ''}" role="tab" aria-selected="${idx === 0}" data-xmsheet="${idx}">${esc(sh.title || `Lembar ${idx + 1}`)}</button>`).join('')}</div>`
    : '';
  return `<div class="xmind-box" data-xmind-topic="${esc(tid)}">
    <div class="xmind-head">${tabs}<div class="xmind-dl">${links.join('')}</div></div>
    <div class="xmind-stage" id="xmindStage-${esc(tid)}">${mindmap(decorateXMindNode(xm.sheets[0].root, tid, 0), `xmind-${tid}-0`)}</div>
  </div>`;
}

function bindXMindTabs() {
  $$('[data-xmind-topic]').forEach(box => {
    const tid = box.dataset.xmindTopic;
    const xm = getXMind(tid);
    if (!xm) return;
    box.querySelectorAll('[data-xmsheet]').forEach(btn => {
      btn.onclick = () => {
        const idx = +btn.dataset.xmsheet;
        box.querySelectorAll('[data-xmsheet]').forEach(b => { b.classList.toggle('on', b === btn); b.setAttribute('aria-selected', String(b === btn)); });
        const stage = box.querySelector('.xmind-stage');
        stage.innerHTML = mindmap(decorateXMindNode(xm.sheets[idx].root, tid, 0), `xmind-${tid}-${idx}`);
        mountMindmaps();
      };
    });
  });
}

function renderXp() {
  const el = document.getElementById('xpBox');
  if (!el) return;
  const { levels, badges } = getGame();
  const L = levelOf(CORE.state.xp);
  const pct = L.next ? Math.round((CORE.state.xp - L.floor) / (L.next - L.floor) * 100) : 100;
  el.innerHTML = `<a class="xp-link" href="#/pencapaian" aria-label="Lihat level, lencana, dan cara mendapat XP"><div class="xp-head"><strong><i class="ph ph-lightning" aria-hidden="true"></i>${esc(L.name)}</strong><span>${CORE.state.xp} XP</span></div>
    <div class="xp-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Kemajuan ke level berikutnya"><span style="width:${pct}%"></span></div>
    <small>${L.next ? `${L.next - CORE.state.xp} XP lagi ke ${esc(levels[L.k + 1][1])} · ${Object.keys(CORE.state.badges).length}/${badges.length} lencana` : `Level tertinggi · ${Object.keys(CORE.state.badges).length}/${badges.length} lencana`}</small></a>`;
}

function badgeList() {
  const { badges } = getGame();
  return `<ul class="badges">${badges.map(b => `<li class="${CORE.state.badges[b.id] ? 'got' : ''}"><i class="ph ph-${b.icon}" aria-hidden="true"></i><div><strong>${esc(b.title)}</strong><small>${esc(b.desc)}</small></div>${CORE.state.badges[b.id] ? '<span class="sr">sudah didapat</span>' : ''}</li>`).join('')}</ul>`;
}

function topicMenu() {
  const COURSE = getCourse();
  if (!COURSE) return '';
  const multi = isMultiTopic();
  const bankItems = (window.PORTAL_BANK && window.PORTAL_BANK.items) || [];
  return `<a class="tm-all" href="#/kursus"><i class="ph ph-squares-four" aria-hidden="true"></i><span>Semua topik ${esc(COURSE.short || COURSE.name)}</span></a>` + (COURSE.halves || []).map(h => `<div class="tm-group"><small>${esc(h.title)}</small>${(h.topics || []).map(n => {
    const t = COURSE.topics[n] || {};
    const cur = multi ? (CORE.activeFloor === 'topic' && Number(CORE.activeTopicId) === n) : (n === COURSE.current);
    const hasBank = bankItems.some(q => Number(q.topic) === n);
    const hasXm = !!getXMind(n);
    const href = multi ? `#/topik/${n}` : t.href;
    const ready = multi ? (t.contentSrc || hasBank || hasXm || t.status === 'portal') : (t.status === 'portal');
    const inner = `<span class="n">${pad(n)}</span><span class="t">${esc(t.title || `Topik ${n}`)}</span>${ready ? '' : '<span class="tag">segera</span>'}`;
    return href ? `<a href="${href}" ${cur ? 'aria-current="true"' : ''}>${inner}</a>` : `<span class="off">${inner}</span>`;
  }).join('')}</div>`).join('');
}

function updateBrand(floor) {
  const C = getContent(), COURSE = getCourse(), T = C.topic || {};
  if (isMultiTopic() && floor === 'course') {
    document.title = `${COURSE.short || COURSE.name} · Portal Belajar`;
    $('#brandMark').textContent = COURSE.mark || (COURSE.short || 'MK').slice(0, 2);
    $('#brandTitle').textContent = COURSE.short || COURSE.name;
    $('#brandSub').textContent = 'Lantai mata kuliah';
  } else {
    const topicLabel = (T.short && !/^Topik\s+\d+$/i.test(T.short)) ? T.short : (T.title || T.short || '');
    document.title = `${topicLabel} · ${COURSE ? COURSE.short : 'Portal'}`;
    $('#brandMark').textContent = T.mark || T.num || '';
    $('#brandTitle').textContent = topicLabel;
    $('#brandSub').textContent = COURSE ? COURSE.name : '';
  }
  $('#footSource').innerHTML = (isMultiTopic() && floor === 'course' ? COURSE.source : C.source) || COURSE?.source || '';
  const fn = (isMultiTopic() && floor === 'course' ? COURSE.footNote : C.footNote) || COURSE?.footNote;
  if (fn) $('#footNote').innerHTML = fn;
  $('#topicMenu').innerHTML = topicMenu();
}

function hasBank() {
  return !!((window.PORTAL_BANK && window.PORTAL_BANK.items && window.PORTAL_BANK.items.length) || (window.PORTAL_EXAM && window.PORTAL_EXAM.generators && window.PORTAL_EXAM.generators.length));
}

function topicPracticeList(tid = CORE.activeTopicId) {
  const all = window.PORTAL_PRACTICE || {};
  const list = Object.values(all).filter(p => !isMultiTopic() || Number(p.topic) === Number(tid));
  const C = getContent();
  if (Array.isArray(C.practice)) C.practice.forEach(p => { if (!list.some(x => x.id === p.id)) list.push(p); });
  return list;
}

// Kerangka halaman yang peka terhadap dua lantai (Lantai Mata Kuliah vs Lantai Topik).
function frame(section, crumbs, currentModule, floor = null) {
  const multi = isMultiTopic();
  const actualFloor = floor || (multi && ['/kursus', '/bank', '/simulasi', '/rapor', '/pencapaian', '/tanya'].includes(section) ? 'course' : 'topic');
  CORE.activeFloor = actualFloor;
  updateBrand(actualFloor);
  syncVoiceButton(actualFloor);

  const C = getContent(), COURSE = getCourse(), P = getP(), BAB = getBab(), b = topicBucket();
  const base = topicBase();
  const bankAvail = hasBank();
  const practs = topicPracticeList();

  let nav, tabs;
  if (multi && actualFloor === 'course') {
    nav = [
      ['/kursus', 'Semua topik', 'squares-four'],
      ...(bankAvail ? [['/bank', 'Bank soal', 'list-checks']] : []),
      ['/simulasi', 'Simulasi ujian', 'exam'],
      ['/rapor', 'Rapor', 'chart-bar'],
      ['/tanya', 'Tanya AI', 'sparkle'],
    ];
    tabs = [
      ['/kursus', 'Topik', 'squares-four'],
      ...(bankAvail ? [['/bank', 'Bank', 'list-checks']] : []),
      ['/simulasi', 'Simulasi', 'exam'],
      ['/rapor', 'Rapor', 'chart-bar'],
    ];
  } else if (multi && actualFloor === 'topic') {
    nav = [
      [`${base}`, 'Beranda & Mindmap', 'house'],
      ...(C.prep ? [[`${base}/persiapan`, 'Persiapan', 'compass']] : []),
      ...(practs.length ? [[`${base}/practice/${practs[0].id}`, 'Buku kerja', 'notebook']] : []),
      ...(bankAvail ? [[`/bank?topic=${CORE.activeTopicId}`, 'Latihan soal topik', 'list-checks']] : []),
      ['/tanya', 'Tanya AI', 'sparkle'],
    ];
    tabs = [
      [`${base}`, 'Topik', 'house'],
      ...(practs.length ? [[`${base}/practice/${practs[0].id}`, 'Buku kerja', 'notebook']] : []),
      ...(bankAvail ? [[`/bank?topic=${CORE.activeTopicId}`, 'Latihan', 'list-checks']] : [['/simulasi', 'Simulasi', 'exam']]),
      ['/kursus', 'Semua', 'squares-four'],
    ];
  } else {
    // Mode satu topik: pertahankan navigasi lama secara penuh, ditambah Bank/Buku kerja bila berkasnya ada.
    nav = [
      ['/', 'Beranda topik', 'house'],
      ...(C.prep ? [['/persiapan', 'Persiapan', 'compass']] : []),
      ...(practs.length ? [[`/practice/${practs[0].id}`, 'Buku kerja', 'notebook']] : []),
      ['/latihan', 'Latihan', 'target'],
      ...(bankAvail && window.PORTAL_BANK?.items?.length ? [['/bank', 'Bank soal', 'list-checks']] : []),
      ['/ujian', 'Mode Ujian', 'exam'],
      ...(bankAvail && window.PORTAL_BANK?.items?.length ? [['/rapor', 'Rapor', 'chart-bar']] : []),
      ['/pencapaian', 'Pencapaian', 'trophy'],
      ['/tanya', 'Tanya AI', 'sparkle'],
    ];
    tabs = [
      ['/', 'Beranda', 'house'],
      ...(C.prep ? [['/persiapan', 'Persiapan', 'compass']] : []),
      ['/latihan', 'Latihan', 'target'],
      ['/ujian', 'Ujian', 'exam'],
      ['/kursus', 'Topik', 'squares-four'],
    ];
  }

  const link = ([href, label, icon]) => `<a href="#${href}" ${section === href ? 'aria-current="page"' : ''}><i class="ph ph-${icon}" aria-hidden="true"></i><span>${esc(label)}</span></a>`;
  $('#primaryNav').innerHTML = nav.map(link).join('');
  const tabEl = $('#tabbar');
  tabEl.style.gridTemplateColumns = `repeat(${tabs.length}, 1fr)`;
  tabEl.innerHTML = tabs.map(link).join('');

  // Lantai mata kuliah tidak menampilkan daftar modul satu topik (Aturan cakupan).
  if (multi && actualFloor === 'course') {
    $('#moduleTree').innerHTML = '';
    $('#moduleTree').hidden = true;
    $('#rail').innerHTML = nav.map(([href, label, icon]) => `<a class="rail-btn" href="#${href}" ${section === href ? 'aria-current="page"' : ''} data-tip="${esc(label)}" aria-label="${esc(label)}"><i class="ph ph-${icon}" aria-hidden="true"></i></a>`).join('');
    const bankItems = (window.PORTAL_BANK && window.PORTAL_BANK.items) || [];
    const bankDone = Object.keys(CORE.state.bank.answers || {}).length;
    $('#sidebarProgress').innerHTML = `<div class="xp" id="xpBox"></div>${bankItems.length ? `<strong>${bankDone} / ${bankItems.length}</strong> soal bank dijawab` : `<strong>${Object.keys(COURSE.topics || {}).length}</strong> topik mata kuliah`}`;
  } else {
    $('#moduleTree').hidden = false;
    $('#moduleTree').innerHTML = BAB.map(bab => `<details class="${bab.cls}" data-bab="${bab.idx}" ${b.fold[bab.idx] ? '' : 'open'}><summary><span class="bh"><small>${esc(bab.label)}</small><span>${esc(bab.title)}</span></span><i class="ph ph-caret-right" aria-hidden="true"></i></summary><ol>${bab.mods.map(i => {
      const m = mod(i), st = statusOf(i);
      return `<li><a href="${modHref(m.num)}" ${i === currentModule ? 'aria-current="page"' : ''} title="${esc(m.title)}"><span class="n">${pad(m.num)}</span><span class="t">${esc(shortOf(m))}</span>${st.cls === 'done' ? '<i class="ph ph-check-circle" aria-label="selesai"></i>' : ''}</a></li>`;
    }).join('')}</ol></details>`).join('');
    $('#rail').innerHTML = `${nav.map(([href, label, icon]) => `<a class="rail-btn" href="#${href}" ${section === href ? 'aria-current="page"' : ''} data-tip="${esc(label)}" aria-label="${esc(label)}"><i class="ph ph-${icon}" aria-hidden="true"></i></a>`).join('')}
      ${P.modules.length ? '<span class="rail-sep" aria-hidden="true"></span>' : ''}
      ${P.modules.map((_, j) => { const mm = mod(j); return `<a class="rail-mod ${mm.bab.cls} ${progress(j).done ? 'done' : ''}" href="${modHref(mm.num)}" ${j === currentModule ? 'aria-current="page"' : ''} data-tip="${pad(mm.num)} ${esc(shortOf(mm))}${progress(j).done ? ' (selesai)' : ''}" aria-label="Modul ${pad(mm.num)} ${esc(mm.title)}">${pad(mm.num)}</a>`; }).join('')}`;
    $$('#moduleTree details').forEach(d => d.ontoggle = () => { b.fold[d.dataset.bab] = !d.open; save(); });
    const nmod = P.modules.length;
    $('#sidebarProgress').innerHTML = `<div class="xp" id="xpBox"></div>${nmod ? `<strong>${doneCount()} / ${nmod}</strong> modul selesai<div class="meter">${P.modules.map((_, i) => `<span class="${progress(i).done ? 'on' : ''}"></span>`).join('')}</div>` : ''}`;
  }
  renderXp();

  const trail = COURSE ? [[COURSE.short || COURSE.name, '/kursus'], ...crumbs] : crumbs;
  $('#crumbs').innerHTML = trail.map((c, k) => k === trail.length - 1 ? `<span class="here">${esc(c[0])}</span>` : `<a href="#${c[1]}">${esc(c[0])}</a><span class="sep">/</span>`).join('');
  document.body.className = currentModule != null && BAB.length ? (mod(currentModule).bab.cls || '') : '';
  document.body.dataset.floor = actualFloor;
}

function show(html) {
  const main = $('#main');
  main.innerHTML = `<div class="page">${html}</div>`;
  mountMindmaps();
  bindXMindTabs();
  main.focus({ preventScroll: true });
}

function kursus() {
  const COURSE = getCourse();
  if (!COURSE) { location.hash = '#/'; return; }
  frame('/kursus', [['Semua topik']], null, 'course');
  const multi = isMultiTopic();
  const bankItems = (window.PORTAL_BANK && window.PORTAL_BANK.items) || [];
  const bankAns = CORE.state.bank.answers || {};
  const practs = Object.values(window.PORTAL_PRACTICE || {});
  const badgeMap = { portal: ['ok', 'Portal tersedia'], slide: ['', 'Belum ada portal'], none: ['', 'Belum ada materi'] };

  const quickBar = multi ? `<div class="course-quick">
    ${bankItems.length ? `<a class="btn" href="#/bank"><i class="ph ph-list-checks" aria-hidden="true"></i>Bank soal (${bankItems.length})</a>` : ''}
    <a class="btn ${bankItems.length ? 'ghost' : ''}" href="#/simulasi"><i class="ph ph-exam" aria-hidden="true"></i>Simulasi ujian</a>
    <a class="btn ghost" href="#/rapor"><i class="ph ph-chart-bar" aria-hidden="true"></i>Rapor belajar</a>
  </div>` : '';

  show(`<div class="page-head"><h1>${esc(COURSE.name)}</h1><p>${esc([COURSE.code, COURSE.term].filter(Boolean).join(' · '))}</p>${quickBar}</div>
  ${(COURSE.halves || []).map(h => `<section class="half"><header><h2>${esc(h.title)}</h2><p>${esc(h.exam || '')}</p></header><ol class="topic-list">${(h.topics || []).map(n => {
    const t = COURSE.topics[n] || {};
    const tBank = bankItems.filter(q => Number(q.topic) === n);
    const tBankOk = tBank.filter(q => bankAns[q.id] === q.answer).length;
    const tPract = practs.filter(p => Number(p.topic) === n);
    const hasXm = !!getXMind(n);
    const href = multi ? `#/topik/${n}` : t.href;
    let chips = '';
    if (multi) {
      const mStat = t.contentSrc ? ['ok', 'Materi siap'] : ['', 'Materi menyusul'];
      chips = `<span class="topic-badges">
        <span class="badge ${mStat[0]}">${mStat[1]}</span>
        ${tPract.length ? `<span class="badge ok">Buku kerja ${tPract.length}</span>` : ''}
        ${hasXm ? '<span class="badge ok">XMind</span>' : ''}
        ${tBank.length ? `<span class="badge ok">Bank ${tBankOk}/${tBank.length}</span>` : ''}
      </span>`;
    } else {
      const [cls, label] = badgeMap[t.status] || ['', 'Belum ada materi'];
      const prog = n === COURSE.current ? `<span class="tp">${doneCount()}/${(getP().modules || []).length} modul selesai</span>` : '';
      chips = `${prog}<span class="badge ${cls}">${label}</span>`;
    }
    const inner = `<span class="n">${pad(n)}</span><span class="tt"><strong>${esc(t.title || `Topik ${n}`)}</strong><small>${esc(t.chapter || '')}</small></span>${chips}`;
    return `<li>${href ? `<a class="topic-row" href="${href}">${inner}</a>` : `<div class="topic-row off">${inner}</div>`}</li>`;
  }).join('')}</ol></section>`).join('')}`);
}

function pencapaian() {
  const C = getContent(), T = C.topic || {}, COURSE = getCourse();
  const multi = isMultiTopic();
  frame('/pencapaian', multi ? [['Pencapaian']] : [[T.short, '/'], ['Pencapaian']], null, multi ? 'course' : 'topic');
  const { levels, badges } = getGame();
  const L = levelOf(CORE.state.xp);
  show(`<div class="page-head"><h1>Pencapaian</h1><p>XP hanya diberikan untuk tanda paham: jawaban benar, penurunan, buku kerja, dan modul selesai. Membuka halaman tidak memberi XP, dan setiap hadiah hanya bisa didapat sekali. Kamu sekarang di level <b>${esc(L.name)}</b> dengan ${CORE.state.xp} XP.</p></div>
  <div class="section-head"><h2>Level</h2></div>
  <ol class="level-list">${levels.map(([t, n], j) => `<li class="${CORE.state.xp >= t ? 'got' : ''} ${j === L.k ? 'now' : ''}"><strong>${esc(n)}</strong><small>${t} XP</small>${j === L.k ? '<small>Level kamu sekarang</small>' : ''}</li>`).join('')}</ol>
  <div class="section-head"><h2>Cara mendapat XP</h2></div>
  <div class="table-wrap"><table class="xp-rules"><thead><tr><th>Yang dilakukan</th><th>XP</th><th>Berlaku</th></tr></thead><tbody>${XP_RULES.map(([a, x, n]) => `<tr><td>${esc(a)}</td><td>${typeof x === 'number' ? '+' + x : esc(x)}</td><td>${esc(n)}</td></tr>`).join('')}</tbody></table></div>
  <div class="section-head"><h2>Lencana (${Object.keys(CORE.state.badges).length}/${badges.length})</h2></div>
  <p class="muted">Lencana yang sudah didapat bergaris tegas. Tiap kartu menyebut syarat mendapatkannya.</p>
  ${badgeList()}`);
}

function syncVoiceButton(floor) {
  const C = getContent();
  const showBtn = !!(C && C.voices && (!isMultiTopic() || floor === 'topic'));
  let vb = $('#voiceToggle');
  if (!showBtn) {
    if (vb) vb.hidden = true;
    return;
  }
  if (!vb) {
    vb = document.createElement('button');
    vb.className = 'icon-btn voice-btn'; vb.type = 'button'; vb.id = 'voiceToggle'; vb.dataset.tipPos = 'bottom';
    vb.onclick = () => { CORE.state.voice = CORE.voice() === 'santai' ? 'formal' : 'santai'; save(); syncVoiceButton(CORE.activeFloor); CORE.route && CORE.route(); };
    $('#themeToggle').before(vb);
  }
  vb.hidden = false;
  const s = CORE.voice() === 'santai';
  vb.innerHTML = `<i class="ph ph-chat-circle-text" aria-hidden="true"></i><span>${s ? 'Asdos' : 'Dosen'}</span>`;
  vb.setAttribute('aria-label', `Gaya bahasa ${s ? 'Asdos, santai' : 'Dosen, formal'}. Klik untuk mengganti.`);
  vb.dataset.tip = s ? (C.voices.formal || 'Ganti ke gaya Dosen: formal') : (C.voices.santai || 'Ganti ke gaya Asdos: santai, seperti asisten dosen menjelaskan');
}

function initChromeControls() {
  $('#themeToggle').onclick = () => {
    const dark = CORE.state.theme ? CORE.state.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    CORE.state.theme = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = CORE.state.theme;
    save();
  };
  syncVoiceButton(CORE.activeFloor);
  const applySidebar = () => {
    const closed = CORE.state.sidebar === 'closed';
    $('.app').classList.toggle('sidebar-closed', closed);
    const t = $('#edgeToggle');
    t.setAttribute('aria-expanded', String(!closed));
    t.setAttribute('aria-label', closed ? 'Tampilkan sidebar' : 'Sembunyikan sidebar');
    t.dataset.tip = closed ? 'Tampilkan sidebar  [' : 'Sembunyikan sidebar  [';
    t.innerHTML = `<i class="ph ph-caret-${closed ? 'right' : 'left'}" aria-hidden="true"></i>`;
  };
  const setSidebar = open => { CORE.state.sidebar = open ? 'open' : 'closed'; save(); applySidebar(); CORE.hideTip && CORE.hideTip(); };
  $('#edgeToggle').onclick = () => setSidebar(CORE.state.sidebar === 'closed');
  document.addEventListener('keydown', e => { if (e.key === '[' && !e.target.closest('input, textarea, select')) setSidebar(CORE.state.sidebar === 'closed'); });
  applySidebar();

  $('#topicButton').onclick = e => {
    e.stopPropagation();
    const open = $('#topicMenu').hidden;
    const r = $('#topicButton').getBoundingClientRect();
    $('#topicMenu').style.left = `${r.left}px`;
    $('#topicMenu').style.top = `${r.bottom + 6}px`;
    $('#topicMenu').hidden = !open;
    $('#topicButton').setAttribute('aria-expanded', String(open));
  };
  document.addEventListener('click', e => {
    if (!$('#topicMenu').hidden && !e.target.closest('#topicMenu')) {
      $('#topicMenu').hidden = true;
      $('#topicButton').setAttribute('aria-expanded', 'false');
    }
  });
}

Object.assign(CORE, {
  MM_COLORS, img, mindmap, mountMindmaps, topicMindmap, moduleMindmap,
  getXMind, xmindBlock, bindXMindTabs, renderXp, badgeList, topicMenu,
  hasBank, topicPracticeList, frame, show, kursus, pencapaian, initChromeControls,
});
})();
