import { readFile } from 'node:fs/promises';
import { registry as locales } from './registry.mjs';
import { problems, soft } from './rules.mjs';
const base = new URL('../catalogs/', import.meta.url);
const source = JSON.parse(await readFile(new URL('en-US.json', base), 'utf8'));
const keys = Object.keys(source);
// Locales a native reader must clear before they are offered: code -> reason.
const review = JSON.parse(await readFile(new URL('review.json', base), 'utf8'));
let failed = false;
for (const [code, reason] of Object.entries(review)) if (!locales.some(l => l.code === code) || typeof reason !== 'string' || !reason.trim()) { failed = true; console.error(`review.json: ${code} needs a registered locale and a reason`); }
for (const locale of locales) {
 try {
  const messages = JSON.parse(await readFile(new URL(`${locale.code}.json`, base), 'utf8'));
  const extra = Object.keys(messages).filter(key => !Object.hasOwn(source, key));
  const counts = {};
  for (const key of keys) for (const problem of problems(locale.code, key, messages[key])) { const rule = problem.split(':')[0]; counts[rule] = (counts[rule] || 0) + 1; }
  const errors = Object.entries(counts).filter(([rule]) => !soft.has(rule)).map(([rule, n]) => `${n} ${rule}`);
  if (extra.length) errors.push(`${extra.length} extra`);
  if (errors.length) throw new Error(errors.join(', '));
  const flags = Object.entries(counts).map(([rule, n]) => `${n} ${rule}`).join(', ');
  console.log(`${locale.code}: ${keys.length} messages${flags ? ` (review: ${flags})` : ''}${review[locale.code] ? ' (native review pending: review.json)' : ''}`);
 } catch(error) { failed = true; console.error(`${locale.code}: ${error.message}`); }
}
if (failed) process.exitCode = 1;
