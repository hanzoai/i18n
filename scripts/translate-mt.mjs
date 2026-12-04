// Generates catalogs with MADLAD-400 3B MT (Apache-2.0) for locales whose registry `model` is madlad400-3b-mt.
// MADLAD_MODEL is the CTranslate2 int8 conversion directory; MADLAD_PYTHON a Python with ctranslate2 and sentencepiece.
// Protected names travel as {n} placeholders and are restored; every message passes scripts/rules.mjs.
import { readFile, writeFile, rename } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { registry } from './registry.mjs';
import { problems, soft, names } from './rules.mjs';
const root = new URL('../', import.meta.url);
const model = 'madlad400-3b-mt';
const weights = 'Nextcloud-AI/madlad400-3b-mt-ct2-int8@aa32bbdeba7880eff2096ec044cb155a340a9400/model.bin (CTranslate2 conversion of google/madlad400-3b-mt)';
if (!process.env.MADLAD_MODEL) throw new Error('Set MADLAD_MODEL to the madlad400-3b-mt CTranslate2 directory.');
const source = JSON.parse(await readFile(new URL('catalogs/en-US.json', root), 'utf8'));
const sourceSha256 = createHash('sha256').update(JSON.stringify(source)).digest('hex');
const only = process.env.LOCALES?.split(',');
const jobs = registry.filter(l => l.model === model && (!only || only.includes(l.code)));
const worker = spawn(process.env.MADLAD_PYTHON || 'python3', ['-I', new URL('madlad.py', import.meta.url).pathname, process.env.MADLAD_MODEL], { stdio: ['pipe', 'pipe', 'inherit'] });
const lines = createInterface({ input: worker.stdout })[Symbol.asyncIterator]();
const translate = async (tgt, texts, sample = false) => { worker.stdin.write(JSON.stringify({ tgt, texts, sample }) + '\n'); const { value } = await lines.next(); return JSON.parse(value).out; };
const named = new RegExp(`\\b(?:${names.join('|')})\\b`, 'g');
const save = async (name, data) => { await writeFile(new URL(`catalogs/${name}.tmp`, root), JSON.stringify(data, null, 2) + '\n'); await rename(new URL(`catalogs/${name}.tmp`, root), new URL(`catalogs/${name}`, root)); };
const provenance = JSON.parse(await readFile(new URL('catalogs/provenance.json', root), 'utf8'));
let failures = 0;
for (const locale of jobs) {
 const name = `${locale.code}.json`; let result = {}, fresh = false;
 try { result = JSON.parse(await readFile(new URL(`catalogs/${name}`, root), 'utf8')); } catch { fresh = true; }
 const entry = !fresh && provenance[locale.code] || { review: 'machine-translated; native-speaker review pending', runs: [] };
 const record = { model, weights, generatedAt: null, sourceSha256, keys: [] };
 provenance[locale.code] = entry;
 const pending = Object.keys(source).filter(k => problems(locale.code, k, result[k]).some(p => !soft.has(p)));
 for (let start = 0; start < pending.length; start += 32) {
  let keys = pending.slice(start, start + 32);
  for (let attempt = 0; attempt < 4 && keys.length; attempt++) {
   const masks = keys.map(k => { const m = []; return { m, text: k.trim().replace(named, n => { m.push(n); return `{${m.length - 1}}`; }) }; });
   const out = await translate(locale.code, masks.map(x => x.text), attempt > 0);
   keys = keys.filter((key, i) => {
    const value = out[i].replace(/\{(\d+)\}/g, (w, n) => masks[i].m[n] ?? w);
    const found = problems(locale.code, key, value).filter(p => !soft.has(p));
    if (found.length) { if (attempt === 3) { failures++; console.error(locale.code, JSON.stringify(key), found.join(',')); } return true; }
    result[key] = value; record.keys.push(key); return false;
   });
  }
  if (record.keys.length) { record.generatedAt = new Date().toISOString(); if (!entry.runs.includes(record)) entry.runs.push(record); await save(name, result); await save('provenance.json', provenance); }
  console.log(locale.code, Math.min(start + 32, pending.length), '/', pending.length);
 }
}
worker.stdin.end();
if (failures) process.exitCode = 1;
