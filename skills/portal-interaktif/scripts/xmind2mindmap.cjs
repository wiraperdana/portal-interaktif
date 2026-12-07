#!/usr/bin/env node
// Konversi berkas .xmind (format XMind modern dengan content.json di dalam arsip ZIP)
// menjadi mindmaps.js (window.PORTAL_MINDMAPS) untuk boilerplate /portal-interaktif.
//
// Pakai:
//   node scripts/xmind2mindmap.cjs <folder-portal> <berkas-atau-folder.xmind> [--topic N] [--map peta.json] [--copy-assets]
//
// - Membaca content.json langsung memakai zlib bawaan Node (tanpa paket npm tambahan).
// - Jika input adalah folder, semua berkas *.xmind di dalamnya dibaca; nomor topik ditebak dari nama berkas
//   (misalnya mindmap-topik-11.xmind atau mindmap-09-*.xmind) atau dipetakan lewat --map.
// - Node yang menyebut rentang slide seperti "(slide 3-4)" atau "s12" dapat dipetakan ke nomor modul lewat --map
//   berbentuk { "11": [{ "from": 1, "to": 10, "module": 1 }, ...] }.
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// Pembaca ZIP minimal (hanya mendukung stored=0 dan deflate=8, cukup untuk semua arsip .xmind).
function readZipEntry(buf, targetName) {
  // Cari End of Central Directory (0x06054b50) dari belakang
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65558); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Arsip ZIP tidak valid (EOCD tidak ditemukan).');
  const cdSize = buf.readUInt32LE(eocd + 12);
  const cdOff = buf.readUInt32LE(eocd + 16);
  let pos = cdOff;
  const end = cdOff + cdSize;
  while (pos < end) {
    if (buf.readUInt32LE(pos) !== 0x02014b50) break;
    const method = buf.readUInt16LE(pos + 10);
    const compSize = buf.readUInt32LE(pos + 20);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localOff = buf.readUInt32LE(pos + 42);
    const name = buf.toString('utf8', pos + 46, pos + 46 + nameLen);
    pos += 46 + nameLen + extraLen + commentLen;
    if (name !== targetName) continue;
    const lNameLen = buf.readUInt16LE(localOff + 26);
    const lExtraLen = buf.readUInt16LE(localOff + 28);
    const dataStart = localOff + 30 + lNameLen + lExtraLen;
    const slice = buf.subarray(dataStart, dataStart + compSize);
    if (method === 0) return slice;
    if (method === 8) return zlib.inflateRawSync(slice);
    throw new Error(`Metode kompresi ZIP tidak didukung: ${method}`);
  }
  return null;
}

function cleanText(s) {
  return String(s || '').replace(/\u2014/g, ', ').replace(/\s+/g, ' ').trim();
}

function extractSlide(title) {
  const m = String(title || '').match(/\bslide\s*(\d+)(?:\s*[-–]\s*(\d+))?/i) || String(title || '').match(/\bs(\d+)(?:\s*[-–]\s*s?(\d+))?\b/i);
  if (!m) return null;
  const from = Number(m[1]), to = m[2] ? Number(m[2]) : from;
  return { from, to };
}

function findModuleForSlide(slideRange, rules) {
  if (!slideRange || !Array.isArray(rules)) return null;
  const hit = rules.find(r => slideRange.from >= r.from && slideRange.from <= r.to);
  return hit ? hit.module : null;
}

function convertTopic(node, rules, depth = 0) {
  const label = cleanText(node.title || '(Tanpa judul)');
  const noteText = node.notes && node.notes.plain && node.notes.plain.content ? cleanText(node.notes.plain.content) : '';
  const slideRange = extractSlide(label) || extractSlide(noteText);
  const modNum = findModuleForSlide(slideRange, rules);
  const out = { id: node.id || undefined, label };
  if (noteText) out.note = noteText;
  if (modNum) out.module = modNum;
  if (slideRange) out.slides = slideRange.from === slideRange.to ? `${slideRange.from}` : `${slideRange.from}-${slideRange.to}`;
  const attached = (node.children && Array.isArray(node.children.attached)) ? node.children.attached : [];
  if (attached.length) {
    out.kids = attached.map(ch => convertTopic(ch, rules, depth + 1));
  }
  return out;
}

function parseXMind(filePath, rules) {
  const raw = readZipEntry(fs.readFileSync(filePath), 'content.json');
  if (!raw) throw new Error(`content.json tidak ditemukan di ${filePath}`);
  const sheets = JSON.parse(raw.toString('utf8'));
  if (!Array.isArray(sheets) || !sheets.length) throw new Error(`Format content.json kosong di ${filePath}`);
  return sheets.map(sh => ({
    title: cleanText(sh.title || sh.rootTopic?.title || 'Mindmap'),
    root: convertTopic(sh.rootTopic || {}, rules, 0),
  }));
}

function inferTopicNumber(filename) {
  const base = path.basename(filename, '.xmind');
  const m = base.match(/(?:topik|topic|t)[-_ ]?(\d{1,2})\b/i) || base.match(/(?:^|[-_ ])(\d{1,2})(?:[-_ ]|$)/);
  return m ? Number(m[1]) : null;
}

function loadExisting(outPath) {
  if (!fs.existsSync(outPath)) return {};
  const txt = fs.readFileSync(outPath, 'utf8');
  const idx = txt.indexOf('{');
  const end = txt.lastIndexOf('}');
  if (idx < 0 || end < idx) return {};
  try { return JSON.parse(txt.slice(idx, end + 1)); } catch { return {}; }
}

function main() {
  const args = process.argv.slice(2);
  if (args.length < 2) {
    console.error('Pakai: node xmind2mindmap.cjs <folder-portal> <file-atau-folder.xmind> [--topic N] [--map peta.json] [--copy-assets]');
    process.exit(2);
  }
  const portalDir = path.resolve(args[0]);
  const srcPath = path.resolve(args[1]);
  const topicFlag = args.includes('--topic') ? Number(args[args.indexOf('--topic') + 1]) : null;
  const mapPath = args.includes('--map') ? path.resolve(args[args.indexOf('--map') + 1]) : null;
  const copyAssets = args.includes('--copy-assets');
  const slideMap = mapPath && fs.existsSync(mapPath) ? JSON.parse(fs.readFileSync(mapPath, 'utf8')) : {};

  const outPath = path.join(portalDir, 'mindmaps.js');
  const data = loadExisting(outPath);

  const files = fs.statSync(srcPath).isDirectory()
    ? fs.readdirSync(srcPath).filter(f => f.endsWith('.xmind')).sort().map(f => path.join(srcPath, f))
    : [srcPath];

  let count = 0;
  for (const f of files) {
    const base = path.basename(f);
    const tid = topicFlag || (slideMap._files && slideMap._files[base]) || inferTopicNumber(base);
    if (!tid) {
      console.warn(`LEWATI ${base}: nomor topik tidak dapat ditebak. Pakai --topic N atau _files di --map.`);
      continue;
    }
    const rules = slideMap[String(tid)] || [];
    const sheets = parseXMind(f, rules);
    const entry = { title: sheets[0].title, source: base, sheets, files: {} };
    if (copyAssets) {
      const destDir = path.join(portalDir, 'assets', 'mindmaps');
      fs.mkdirSync(destDir, { recursive: true });
      fs.copyFileSync(f, path.join(destDir, base));
      entry.files.file = `assets/mindmaps/${base}`;
      const pdfSrc = f.replace(/\.xmind$/i, '.pdf');
      if (fs.existsSync(pdfSrc)) {
        const pdfBase = path.basename(pdfSrc);
        fs.copyFileSync(pdfSrc, path.join(destDir, pdfBase));
        entry.files.pdf = `assets/mindmaps/${pdfBase}`;
      }
    }
    data[String(tid)] = entry;
    count++;
    console.log(`OK Topik ${tid}: ${base} (${sheets.length} sheet)`);
  }

  fs.writeFileSync(outPath,
    '// Dihasilkan scripts/xmind2mindmap.cjs dari berkas .xmind. Jangan disunting tangan.\n' +
    `window.PORTAL_MINDMAPS = ${JSON.stringify(data, null, 2)};\n`);
  console.log(`${count} berkas .xmind ditulis ke ${outPath}`);
}

main();
