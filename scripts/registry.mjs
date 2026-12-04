// Every locale the scripts work on: the shipped registry plus the additions proposed in
// locales-v2.json that are not tiered `skip` (none once the proposal is merged into src).
import { readFileSync } from 'node:fs';
import { locales } from '../src/locales.js';
let proposed = [];
try { proposed = JSON.parse(readFileSync(new URL('../locales-v2.json', import.meta.url), 'utf8')).filter(l => l.tier !== 'skip'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
export const registry = [...locales, ...proposed.filter(p => !locales.some(l => l.code === p.code))];
