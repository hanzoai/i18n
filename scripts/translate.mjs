import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { registry } from './registry.mjs';
import { problems, soft, names, prose } from './rules.mjs';
const root = new URL('../', import.meta.url);
const source = JSON.parse(await readFile(new URL('catalogs/en-US.json', root), 'utf8'));
const models = JSON.parse(await readFile(new URL('models.json', root), 'utf8'));
const base = process.env.TRANSLATION_BASE_URL;
if (!base) throw new Error('Set TRANSLATION_BASE_URL to an OpenAI-compatible /v1 endpoint.');
const model = process.env.TRANSLATION_MODEL || models.translation.model;
const artifact = Object.values(models).find(m => m.alias === model && m.weights);
const reasoning = process.env.TRANSLATION_REASONING || 'low';
const batch = Number(process.env.BATCH || 28);
const only = process.env.LOCALES?.split(',');
const jobs = registry.filter(l => l.code !== 'en-US' && (!only || only.includes(l.code)));
const sourceSha256 = createHash('sha256').update(JSON.stringify(source)).digest('hex');
const notes = {
 ar: 'Use Modern Standard Arabic.',
 bho: 'Write Bhojpuri in Devanagari, not Hindi.',
 'es-ES': 'Use the Spanish of Spain (vocabulary such as "ordenador", "móvil", "vale"), not Latin American Spanish.',
 'es-419': 'Use neutral Latin American Spanish (vocabulary such as "computadora", "celular", "ustedes"), not the Spanish of Spain.',
 'zh-Hans': 'Use Simplified Chinese characters and mainland China terminology.',
 'zh-Hant': 'Use Traditional Chinese characters and Taiwan terminology (軟體, 資料, 網路, 程式); never Simplified characters.',
 'pt-BR': 'Use Brazilian Portuguese.',
 nb: 'Use Norwegian Bokmål, not Nynorsk or Danish.',
 fil: 'Write Filipino (Tagalog): every value must differ from the English. Use Tagalog words, or Tagalog structure around an established loanword ("Keyboard shortcuts" becomes "Mga shortcut sa keyboard").',
};
const hard = (code, key, value) => problems(code, key, value).filter(p => !soft.has(p));
let failures = 0;
let provenance = {};
try { provenance = JSON.parse(await readFile(new URL('catalogs/provenance.json', root), 'utf8')); } catch {}
// A message's provenance is the last run that lists it; a run without `keys` covers every message no later run lists.
for (const [code, entry] of Object.entries(provenance)) if (entry.model) provenance[code] = { review: entry.review, runs: [{ model: entry.model, generatedAt: entry.generatedAt, sourceSha256: entry.sourceSha256 }] };
let saving = Promise.resolve();
const save = (name, data) => saving = saving.then(async () => {
 await writeFile(new URL(`catalogs/${name}.tmp`, root), JSON.stringify(data, null, 2) + '\n');
 await rename(new URL(`catalogs/${name}.tmp`, root), new URL(`catalogs/${name}`, root));
});
await mkdir(new URL('catalogs/', root), { recursive: true });

async function request(locale, keys, attempt) {
 const input = Object.fromEntries(keys.map((key, i) => [String(i), key]));
 const response = await fetch(`${base.replace(/\/$/, '')}/chat/completions`, {
  method: 'POST', signal: AbortSignal.timeout(600000),
  headers: { 'Content-Type': 'application/json', ...(process.env.TRANSLATION_API_KEY ? { Authorization: `Bearer ${process.env.TRANSLATION_API_KEY}` } : {}) },
  body: JSON.stringify({ model, temperature: 0.15 + 0.2 * attempt, max_tokens: 6000, stream: false,
   messages: [{ role: 'system', content: `Translate Hanzo website and cloud UI strings from English into ${locale.englishName} (${locale.code}). Return ONLY a JSON object with the same numeric keys and translated string values. Keep these names exactly as written, in Latin script, never translated or transliterated: ${names.join(', ')}. Glossary: an agent is an AI software agent; a run is one execution; held-out benchmarks are test sets kept out of training and never seen by the model (not pending, retained or extra ones). Keep URLs, file paths, code, numbers and {placeholders} unchanged. Use natural professional UI language. ${locale.prompt || notes[locale.code] || ''} Translate every value, never the keys. Never return an empty string or the English text: translate short fragments as standalone UI phrases. No explanations or markdown.` }, { role: 'user', content: JSON.stringify(input) }],
   chat_template_kwargs: { enable_thinking: false, reasoning_effort: reasoning } })
 });
 if (!response.ok) throw new Error(`HTTP ${response.status}`);
 const data = await response.json();
 if (data.choices?.[0]?.finish_reason === 'length') throw new Error('Truncated response');
 const raw = data.choices?.[0]?.message?.content || '';
 const clean = raw.replace(/^<think>[\s\S]*?<\/think>\s*/, '').replace(/^```(?:json)?\s*/, '').replace(/\s*```$/, '').trim();
 const translated = JSON.parse(clean);
 if (Object.keys(translated).length !== keys.length) throw new Error('Key count differs');
 return keys.map((key, i) => translated[String(i)]);
}

async function run(locale) {
 const name = `${locale.code}.json`;
 let result = {}, fresh = false;
 try { result = JSON.parse(await readFile(new URL(`catalogs/${name}`, root), 'utf8')); } catch { fresh = true; }
 let entry = provenance[locale.code];
 if (fresh || !entry) entry = { review: 'machine-translated; native-speaker review pending', runs: [] };
 const record = { model, ...(artifact && { weights: `${artifact.weights}@${artifact.revision}/${artifact.file}` }), generatedAt: null, sourceSha256, keys: [] };
 provenance[locale.code] = entry;
 const pending = Object.keys(source).filter(k => hard(locale.code, k, result[k]).length);
 for (let start = 0; start < pending.length; start += batch) {
  let todo = pending.slice(start, start + batch), last;
  for (let attempt = 0; attempt < 4 && todo.length; attempt++) {
   try {
    const values = await request(locale, todo, attempt);
    const rejected = [];
    todo.forEach((key, i) => {
     const value = typeof values[i] === 'string' ? values[i] : '';
     // English-identical prose is retried with a warmer sample and accepted only on the last attempt.
     const found = problems(locale.code, key, value).filter(p => !soft.has(p) || attempt < 3);
     if (found.length) { rejected.push(key); last = new Error(`${JSON.stringify(key)}: ${found.join(',')}`); return; }
     result[key] = value;
     if (!record.keys.includes(key)) record.keys.push(key);
    });
    if (rejected.length < todo.length) {
     record.generatedAt = new Date().toISOString();
     if (!entry.runs.includes(record)) entry.runs.push(record);
     await save(name, result);
     await save('provenance.json', provenance);
    }
    todo = rejected;
   } catch (error) { last = error; }
  }
  // A label of names, identifiers and numbers (not prose) that the model cannot render without transliterating
  // a protected name is kept as written, and its provenance says so.
  const kept = todo.filter(key => !prose(key) && !hard(locale.code, key, key).length);
  if (kept.length) {
   const label = entry.runs.find(r => r.model === 'source') || { model: 'source', note: 'non-prose label kept as written: the model transliterated a protected name', generatedAt: null, sourceSha256, keys: [] };
   for (const key of kept) { result[key] = key; if (!label.keys.includes(key)) label.keys.push(key); }
   label.generatedAt = new Date().toISOString(); if (!entry.runs.includes(label)) entry.runs.push(label);
   await save(name, result); await save('provenance.json', provenance);
   todo = todo.filter(key => !kept.includes(key));
  }
  if (todo.length) { console.error(locale.code, start, `${todo.length} not translated:`, last?.message); failures += todo.length; }
  console.log(locale.code, Math.min(start + batch, pending.length), '/', pending.length);
 }
}
const queue = [...jobs];
await Promise.all(Array.from({ length: Number(process.env.CONCURRENCY || 2) }, async () => { while (queue.length) await run(queue.shift()); }));
await save('provenance.json', provenance);
if (failures) process.exitCode = 1;
