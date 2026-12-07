// State lokal, dukungan mode satu-topik dan multi-topik dua lantai, progres, serta gamifikasi.
(() => {
'use strict';
const CORE = (window.PORTAL_CORE = window.PORTAL_CORE || {});
const { esc, pad, toast, loadScript } = CORE;

const PASS = 4, RECALL_MIN = 40;
const loadedTopics = new Map();
const loadedImageSizes = new Map();
const loadedSimsSet = new Set();
const loadedPracticeSet = new Set();

function isMultiTopic() {
  return !!window.PORTAL_COURSE;
}

function getCourse() {
  if (window.PORTAL_COURSE) return window.PORTAL_COURSE;
  return (window.CONTENT && window.CONTENT.course) || null;
}

function defaultTopicId() {
  const course = getCourse();
  if (window.PORTAL_COURSE) return window.PORTAL_COURSE.defaultTopic || (course.halves?.[0]?.topics?.[0]) || 1;
  return (course && course.current) || (window.CONTENT && window.CONTENT.topic && window.CONTENT.topic.num) || 1;
}

// Kunci penyimpanan tunggal: satu localStorage per portal (termasuk semua topik di mode multi-topik).
function storageKey() {
  if (window.PORTAL_COURSE && window.PORTAL_COURSE.storageKey) return window.PORTAL_COURSE.storageKey;
  if (window.CONTENT && window.CONTENT.storageKey) return window.CONTENT.storageKey;
  const c = getCourse();
  const slug = (c && (c.short || c.name)) || (window.CONTENT?.topic?.short) || 'portal';
  return `portal-${String(slug).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
}

const DEFAULT_STATE = () => ({
  schemaVersion: 2,
  visited: {}, notes: {}, quiz: {}, fold: {}, last: null,
  theme: null, sidebar: 'open', voice: 'formal',
  xp: 0, awards: {}, badges: {}, derive: {}, prep: {}, exam: {}, calc: 0,
  topics: {},     // mode multi-topik: topics[topicId] = { visited, notes, quiz, fold, last, derive, prep, practice }
  practice: {},   // mode satu-topik: practice[pid] = { vals, solved }
  bank: { answers: {}, flags: {} },
  simHistory: [],
});

let state = DEFAULT_STATE();
let activeTopicId = null;
let activeContent = null;
let activeFloor = 'topic'; // 'course' | 'topic'

function initState() {
  const KEY = storageKey();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved) Object.assign(state, saved);
  } catch { /* abaikan */ }
  delete state.done;
  state.topics = state.topics || {};
  state.practice = state.practice || {};
  state.bank = state.bank || { answers: {}, flags: {} };
  state.bank.answers = state.bank.answers || {};
  state.bank.flags = state.bank.flags || {};
  state.simHistory = state.simHistory || [];
  if (state.theme) document.documentElement.dataset.theme = state.theme;
  if (!isMultiTopic() && window.CONTENT) {
    activeContent = window.CONTENT;
    activeTopicId = defaultTopicId();
  }
}

function save() {
  try { localStorage.setItem(storageKey(), JSON.stringify(state)); } catch { /* abaikan */ }
}

function topicBucket(tid = activeTopicId) {
  if (!isMultiTopic()) return state;
  const k = String(tid);
  if (!state.topics[k]) state.topics[k] = { visited: {}, notes: {}, quiz: {}, fold: {}, last: null, derive: {}, prep: {}, practice: {} };
  const b = state.topics[k];
  b.visited = b.visited || {}; b.notes = b.notes || {}; b.quiz = b.quiz || {};
  b.fold = b.fold || {}; b.derive = b.derive || {}; b.prep = b.prep || {}; b.practice = b.practice || {};
  return b;
}

// Muat topik secara dinamis di mode multi-topik. Mendukung berkas content.js lama (window.CONTENT)
// maupun berkas multi-topik (window.PORTAL_TOPICS[N]).
async function ensureTopic(tid) {
  const num = Number(tid);
  if (!isMultiTopic()) {
    activeTopicId = defaultTopicId();
    activeContent = window.CONTENT;
    return activeContent;
  }
  if (loadedTopics.has(num)) {
    activeTopicId = num;
    activeContent = loadedTopics.get(num);
    return activeContent;
  }
  if (window.PORTAL_TOPICS && window.PORTAL_TOPICS[num]) {
    loadedTopics.set(num, window.PORTAL_TOPICS[num]);
    activeTopicId = num;
    activeContent = window.PORTAL_TOPICS[num];
    return activeContent;
  }
  const meta = window.PORTAL_COURSE.topics && window.PORTAL_COURSE.topics[num];
  if (!meta) return null;
  if (meta.imagesSrc) {
    const prevImg = window.IMAGE_SIZES;
    window.IMAGE_SIZES = {};
    await loadScript(meta.imagesSrc).catch(() => {});
    loadedImageSizes.set(num, window.IMAGE_SIZES || {});
    window.IMAGE_SIZES = prevImg || {};
  } else {
    loadedImageSizes.set(num, {});
  }
  if (meta.simsSrc && !loadedSimsSet.has(num)) {
    const prevSims = { ...(window.PORTAL_SIMS || {}) };
    const prevGens = [...((window.PORTAL_EXAM && window.PORTAL_EXAM.generators) || [])];
    window.PORTAL_SIMS = {};
    window.PORTAL_EXAM = { generators: [] };
    await loadScript(meta.simsSrc).catch(() => {});
    const newSims = window.PORTAL_SIMS || {};
    const newGens = ((window.PORTAL_EXAM && window.PORTAL_EXAM.generators) || []);
    window.PORTAL_SIMS = { ...prevSims, ...newSims };
    const seen = new Set(prevGens.map(g => `${g.topic || ''}:${g.title}`));
    const merged = [...prevGens];
    newGens.forEach(g => {
      const k = `${g.topic || num}:${g.title}`;
      if (!seen.has(k)) { seen.add(k); merged.push({ topic: num, ...g }); }
    });
    window.PORTAL_EXAM = { ...(window.PORTAL_EXAM || {}), generators: merged };
    loadedSimsSet.add(num);
  }
  if (meta.practiceSrc && !loadedPracticeSet.has(num)) {
    await loadScript(meta.practiceSrc).catch(() => {});
    loadedPracticeSet.add(num);
  }
  if (meta.contentSrc) {
    const before = window.CONTENT;
    window.CONTENT = null;
    await loadScript(meta.contentSrc);
    const got = (window.PORTAL_TOPICS && window.PORTAL_TOPICS[num]) || window.CONTENT;
    window.CONTENT = before;
    if (got) {
      got.course = window.PORTAL_COURSE;
      if (got.topic) got.topic.num = num;
      loadedTopics.set(num, got);
      activeTopicId = num;
      activeContent = got;
      return got;
    }
  }
  // Topik belum punya modul, tetapi mungkin sudah punya practice, mindmap, atau bank soal.
  const stub = {
    course: window.PORTAL_COURSE,
    topic: { num, mark: String(num), short: `Topik ${num}`, title: meta.title || `Topik ${num}`, lead: meta.lead || 'Materi modul sedang disusun. Kamu tetap bisa mempelajari mindmap, latihan, dan bank soal topik ini.', gains: [] },
    chapters: [], modules: [], glossary: {}, diagrams: [], simulations: {},
    source: window.PORTAL_COURSE.source || '',
    footNote: window.PORTAL_COURSE.footNote || '',
  };
  loadedTopics.set(num, stub);
  activeTopicId = num;
  activeContent = stub;
  return stub;
}

async function ensureAllSims() {
  if (!isMultiTopic() || !window.PORTAL_COURSE.topics) return;
  for (const [k, meta] of Object.entries(window.PORTAL_COURSE.topics)) {
    const num = Number(k);
    if (!meta || !meta.simsSrc || loadedSimsSet.has(num)) continue;
    const prevSims = { ...(window.PORTAL_SIMS || {}) };
    const prevGens = [...((window.PORTAL_EXAM && window.PORTAL_EXAM.generators) || [])];
    window.PORTAL_SIMS = {};
    window.PORTAL_EXAM = { generators: [] };
    await loadScript(meta.simsSrc).catch(() => {});
    const newSims = window.PORTAL_SIMS || {};
    const newGens = ((window.PORTAL_EXAM && window.PORTAL_EXAM.generators) || []);
    window.PORTAL_SIMS = { ...prevSims, ...newSims };
    const seen = new Set(prevGens.map(g => `${g.topic || ''}:${g.title}`));
    const merged = [...prevGens];
    newGens.forEach(g => {
      const key = `${g.topic || num}:${g.title}`;
      if (!seen.has(key)) { seen.add(key); merged.push({ topic: num, ...g }); }
    });
    window.PORTAL_EXAM = { ...(window.PORTAL_EXAM || {}), generators: merged };
    loadedSimsSet.add(num);
  }
}

async function ensureAllPractice() {
  if (!isMultiTopic() || !window.PORTAL_COURSE.topics) return;
  for (const [k, meta] of Object.entries(window.PORTAL_COURSE.topics)) {
    const num = Number(k);
    if (!meta || !meta.practiceSrc || loadedPracticeSet.has(num)) continue;
    await loadScript(meta.practiceSrc).catch(() => {});
    loadedPracticeSet.add(num);
  }
}

function getContent() {
  return activeContent || window.CONTENT || {
    course: getCourse(),
    topic: { num: 0, mark: 'M', short: (getCourse()?.short || 'Portal'), title: (getCourse()?.name || 'Portal Belajar'), lead: '' },
    chapters: [], modules: [], glossary: {}, diagrams: [], simulations: {},
  };
}

function getP() {
  const C = getContent();
  const mods = C.modules || [];
  return {
    modules: mods,
    termDefinitions: C.glossary || {},
    diagrams: C.diagrams || [],
    imageSizes: isMultiTopic() ? (loadedImageSizes.get(activeTopicId) || {}) : (window.IMAGE_SIZES || {}),
    canonicalTopics: mods.map(m => m.terms || []),
  };
}

const voice = () => {
  const C = getContent();
  return (C.voices && state.voice === 'santai') ? 'santai' : 'formal';
};
const vx = o => (o && voice() === 'santai' && o.informal ? { ...o, ...o.informal } : o);
function getBab() {
  const C = getContent();
  return (C.chapters || []).map((c, idx) => ({
    ...c, idx, cls: `ch-${idx + 1}`,
    mods: (C.modules || []).map((m, i) => (m.chapter === idx ? i : -1)).filter(i => i >= 0),
  }));
}
function mod(i) {
  const C = getContent();
  const bab = getBab();
  const m = C.modules[i];
  return { ...vx(m), i, num: i + 1, bab: bab[m.chapter] || { idx: 0, cls: 'ch-1', label: 'Bab 1', title: '' } };
}
const shortOf = m => (m && (m.short || m.title)) || '';

function termKey(t) {
  const d = getP().termDefinitions, k = String(t || '').toLowerCase();
  if (d[k]) return k;
  const short = k.replace(/\s*\(.*\)$/, '');
  if (d[short]) return short;
  const abbr = (k.match(/\(([^)]+)\)/) || [])[1];
  return abbr && d[abbr] ? abbr : null;
}

function progress(i, tid = activeTopicId) {
  const C = getContent();
  const b = topicBucket(tid);
  const qs = (C.modules[i] && C.modules[i].quiz) || [];
  const ans = b.quiz[i] || {};
  const answered = Object.keys(ans).length;
  const correct = Object.entries(ans).filter(([k, v]) => qs[k] && qs[k].key === v).length;
  const recall = (b.notes[i] || '').trim().length >= RECALL_MIN;
  const quizOk = qs.length > 0 && answered === qs.length && correct >= PASS;
  return { answered, correct, total: qs.length, recall, quizOk, done: quizOk && recall };
}
function doneCount(tid = activeTopicId) {
  const mods = getContent().modules || [];
  return mods.filter((_, i) => progress(i, tid).done).length;
}
function statusOf(i, tid = activeTopicId) {
  const p = progress(i, tid);
  const b = topicBucket(tid);
  if (p.done) return { cls: 'done', label: 'Selesai', icon: 'check-circle' };
  if (p.answered || b.notes[i]) return { cls: 'busy', label: `Berlatih ${p.correct}/${p.total}`, icon: 'circle-half' };
  if (b.visited[i]) return { cls: 'seen', label: 'Dibuka', icon: 'circle-dashed' };
  return { cls: '', label: '', icon: '' };
}

// ---------- gamifikasi ----------
function getGame() {
  const C = getContent();
  const G = (window.PORTAL_COURSE && window.PORTAL_COURSE.game) || C.game || {};
  const levels = G.levels || [[0, 'Pemula'], [100, 'Pelajar'], [300, 'Penalar'], [600, 'Analis'], [1000, 'Ahli']];
  const badges = [
    { id: 'siap', icon: 'compass', title: 'Siap berangkat', desc: 'Menjawab benar semua cek bekal di Persiapan.' },
    { id: 'langkah-pertama', icon: 'flag', title: 'Langkah pertama', desc: 'Menyelesaikan satu modul.' },
    { id: 'tuntas', icon: 'trophy', title: 'Tuntas', desc: 'Menyelesaikan semua modul di satu topik.' },
    { id: 'penurun', icon: 'stairs', title: 'Penurun rumus', desc: 'Menyelesaikan satu penurunan tanpa membuka langkah.' },
    { id: 'tanpa-contekan', icon: 'medal', title: 'Tanpa contekan', desc: 'Menyelesaikan semua penurunan di topik tanpa membuka langkah.' },
    { id: 'penghitung', icon: 'calculator', title: 'Penghitung', desc: 'Menjawab benar lima set latihan hitung acak.' },
    { id: 'siap-ujian', icon: 'exam', title: 'Siap ujian', desc: 'Mendapat minimal 80% di Simulasi.' },
    { id: 'sempurna', icon: 'star', title: 'Sempurna', desc: 'Mendapat 100% di paket ujian berisi minimal 12 soal.' },
    ...(G.badges || []),
    ...((C.game && C.game.badges && C.game !== G) ? C.game.badges : []),
  ];
  return { levels, badges };
}

function levelOf(xp) {
  const { levels } = getGame();
  let k = 0;
  levels.forEach(([t], j) => { if (xp >= t) k = j; });
  return { k, name: levels[k][1], floor: levels[k][0], next: levels[k + 1] ? levels[k + 1][0] : null };
}

function badge(id) {
  const { badges } = getGame();
  const b = badges.find(x => x.id === id);
  if (!b || state.badges[id]) return;
  state.badges[id] = Date.now();
  save();
  setTimeout(() => toast(`<i class="ph ph-${b.icon}" aria-hidden="true"></i> Lencana baru: <b>${esc(b.title)}</b>`), 1200);
}

function checkBadges() {
  const C = getContent();
  const mods = C.modules || [];
  const b = topicBucket();
  const done = mods.filter((_, i) => progress(i).done).length;
  if (done >= 1) badge('langkah-pertama');
  if (mods.length && done === mods.length) badge('tuntas');
  const derives = mods.flatMap((m, i) => (m.sections || []).map((u, k) => (u.derive ? `${i}-${k}` : null)).filter(Boolean));
  if (derives.some(d => b.derive[d] === 'clean')) badge('penurun');
  if (derives.length && derives.every(d => b.derive[d] === 'clean')) badge('tanpa-contekan');
  if (state.calc >= 5) badge('penghitung');
}

function award(id, xp, label) {
  if (state.awards[id]) return false;
  state.awards[id] = Date.now();
  state.xp += xp;
  save();
  toast(`<b>+${xp} XP</b> ${esc(label || '')}`);
  checkBadges();
  if (CORE.renderXp) CORE.renderXp();
  return true;
}

const XP_RULES = [
  ['Menjawab benar satu soal kuis modul atau bank soal', 10, 'Sekali per soal'],
  ['Menulis penjelasan dengan bahasamu (minimal 40 karakter)', 10, 'Sekali per modul'],
  ['Menyelesaikan modul (kuis lulus dan penjelasan ditulis)', 50, 'Sekali per modul'],
  ['Menjawab benar satu cek bekal di Persiapan', 5, 'Sekali per soal'],
  ['Memilih langkah penurunan yang benar tanpa membuka bantuan', 5, 'Sekali per langkah'],
  ['Menuntaskan satu penurunan tanpa membuka bantuan', 20, 'Sekali per penurunan'],
  ['Menuntaskan satu langkah halaman latihan berpembahasan', 15, 'Sekali per langkah'],
  ['Menjawab benar semua kolom satu set latihan hitung acak', 20, 'Setiap set baru'],
  ['Mendapat minimal 80% di satu paket Simulasi', 50, 'Sekali per paket'],
  ['Menyelesaikan tantangan di simulasi interaktif', 'beragam', 'Tertulis di simulasinya'],
];

// Pembantu tautan lintas lantai
function topicBase(tid = activeTopicId) {
  return isMultiTopic() ? `/topik/${tid}` : '';
}
function modHref(num, anchor, tid = activeTopicId) {
  const base = topicBase(tid);
  return `#${base}/modul/${num}${anchor ? '/' + anchor : ''}`;
}
function topicHomeHref(tid = activeTopicId) {
  return isMultiTopic() ? `#/topik/${tid}` : '#/';
}

Object.assign(CORE, {
  PASS, RECALL_MIN, XP_RULES,
  isMultiTopic, getCourse, defaultTopicId, storageKey, initState, save, topicBucket, ensureTopic, ensureAllSims, ensureAllPractice,
  getContent, getP, voice, vx, getBab, mod, shortOf, termKey,
  progress, doneCount, statusOf, getGame, levelOf, badge, checkBadges, award,
  topicBase, modHref, topicHomeHref,
});
Object.defineProperties(CORE, {
  state: { get: () => state, enumerable: true },
  activeTopicId: { get: () => activeTopicId, set: v => { activeTopicId = v; }, enumerable: true },
  activeFloor: { get: () => activeFloor, set: v => { activeFloor = v; }, enumerable: true },
});
})();
