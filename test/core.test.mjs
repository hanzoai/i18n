import { test } from 'node:test';
import assert from 'node:assert/strict';
import { locales, resolveLocale, direction, translate, preferenceKey } from '../src/index.js';
test('all requested locales have unique valid BCP-47 tags and native names', () => {
 assert.equal(locales.length, 36);
 assert.equal(new Set(locales.map(l => l.code)).size, 36);
 for (const l of locales) { assert.equal(Intl.getCanonicalLocales(l.code)[0], l.code); assert.ok(l.name); }
});
test('regional language negotiation preserves Chinese scripts and Spanish regions', () => {
 for (const [input, expected] of Object.entries({ 'zh-TW':'zh-Hant', 'zh_HK':'zh-Hant', 'zh-SG':'zh-Hans', 'zh-Hant-TW':'zh-Hant', 'es-MX':'es-419', 'es-ES':'es-ES', 'fr-CA':'fr-FR', 'en-GB':'en-US', 'ar-AE':'ar', 'tl':'fil', 'no':'nb', 'unknown':'en-US' })) assert.equal(resolveLocale(input),expected);
});
test('Arabic is RTL, switching to other locales is LTR', () => {
 assert.equal(direction('ar-AE'), 'rtl');
 for (const l of locales.filter(l=>l.code!=='ar')) assert.equal(direction(l.code),'ltr');
});
test('fallback, interpolation, and prototype keys are safe', () => {
 assert.equal(translate({'Hello {name}':'مرحبا {name}'},'Hello {name}',{name:'Ada'}),'مرحبا Ada');
 assert.equal(translate({},'Missing {count}'), 'Missing {count}');
 assert.equal(translate({},'constructor'), 'constructor');
});
test('preferences are isolated between accounts and anonymous visitors', () => {
 assert.notEqual(preferenceKey('alice'),preferenceKey('bob'));
 assert.notEqual(preferenceKey('alice'),preferenceKey());
});
test('every translated locale loader resolves a catalog with every source message', async () => {
 const { loaders } = await import('../src/loaders.js');
 const { default: source } = await import('../catalogs/en-US.json', { with: { type: 'json' } });
 for (const l of locales.filter(l => l.code !== 'en-US')) {
  const { default: messages } = await loaders[l.code]();
  for (const key of Object.keys(source)) assert.ok(messages[key]?.trim(), `${l.code}: ${key}`);
 }
});
