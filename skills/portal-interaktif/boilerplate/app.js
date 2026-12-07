// Portal belajar interaktif, entrypoint boilerplate skill /portal-interaktif.
// Seluruh logika modular berada di core/*.js agar mudah dirawat sambil tetap berjalan dari file://.
(() => {
'use strict';
const CORE = window.PORTAL_CORE;
if (!CORE) return;

async function route() {
  const tm = CORE.$('#topicMenu'), tb = CORE.$('#topicButton');
  if (tm) tm.hidden = true;
  if (tb) tb.setAttribute('aria-expanded', 'false');
  if (CORE.qnav) CORE.qnav.clearKeyboard();

  const h = location.hash.replace(/^#/, '') || '/';
  const [path, query] = h.split('?');
  const parts = path.split('/').filter(Boolean);
  const multi = CORE.isMultiTopic();

  // Rute lantai mata kuliah
  if (parts[0] === 'kursus' || (multi && parts.length === 0)) {
    if (multi && CORE.ensureAllPractice) await CORE.ensureAllPractice();
    CORE.kursus();
    CORE.bindPageActions();
    window.scrollTo(0, 0);
    return;
  }
  if (parts[0] === 'bank') {
    if (multi && CORE.ensureAllSims) await CORE.ensureAllSims();
    CORE.bankPage(query); CORE.bindPageActions(); window.scrollTo(0, 0); return;
  }
  if (parts[0] === 'simulasi' || parts[0] === 'ujian') {
    if (multi && CORE.ensureAllSims) await CORE.ensureAllSims();
    CORE.ujian(); CORE.bindPageActions(); window.scrollTo(0, 0); return;
  }
  if (parts[0] === 'rapor') { CORE.raporPage(); CORE.bindPageActions(); window.scrollTo(0, 0); return; }
  if (parts[0] === 'pencapaian') { CORE.pencapaian(); CORE.bindPageActions(); window.scrollTo(0, 0); return; }
  if (parts[0] === 'tanya') { CORE.tanya(query); CORE.bindPageActions(); window.scrollTo(0, 0); return; }
  if (parts[0] === 'cari') { CORE.search(new URLSearchParams(query || '').get('q') || ''); CORE.bindPageActions(); window.scrollTo(0, 0); return; }

  // Rute lantai topik di mode multi-topik: #/topik/:tid/...
  let sub = parts;
  if (multi && parts[0] === 'topik' && parts[1]) {
    await CORE.ensureTopic(parts[1]);
    sub = parts.slice(2);
  } else if (multi) {
    await CORE.ensureTopic(CORE.defaultTopicId());
  }

  if (sub[0] === 'modul') CORE.modulePage(+sub[1], sub[2]);
  else if (sub[0] === 'latihan') CORE.latihan();
  else if (sub[0] === 'persiapan' && CORE.getContent().prep) CORE.persiapan();
  else if (sub[0] === 'practice') CORE.practicePage(sub[1]);
  else CORE.home();

  if (sub[0] !== 'modul') {
    CORE.bindPageActions();
    window.scrollTo(0, 0);
  }
}

CORE.route = route;
CORE.initState();
CORE.initTooltips();
CORE.initChromeControls();
CORE.initDialogs();
CORE.initAIControls();
CORE.initMathObserver();

const sf = CORE.$('#searchForm');
if (sf) sf.onsubmit = e => { e.preventDefault(); location.hash = '#/cari?q=' + encodeURIComponent(CORE.$('#searchInput').value); };

window.addEventListener('hashchange', route);
route();
})();
