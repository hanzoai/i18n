import { test } from 'node:test';
import assert from 'node:assert/strict';
import { problems, soft } from '../scripts/rules.mjs';
test('names stay in Latin script, inflection allowed, fragment-final possessive exempt', () => {
 assert.deepEqual(problems('hi-IN', 'Hand Hanzo Dev a task', 'हैंज़ो डेव को काम दें'), ['names:Hanzo+Dev']);
 assert.deepEqual(problems('fi', 'Examples and recipes for Kai decisions.', 'Esimerkkejä Kain päätöksiin.'), []);
 assert.deepEqual(problems('ar', "By continuing, you agree to Hanzo's ", 'بمتابعتك، فإنك توافق على '), []);
 assert.deepEqual(problems('ar', "Hanzo's cloud", 'سحابة'), ['names:Hanzo']);
 assert.deepEqual(problems('ml', 'Claude Code, Codex, Cursor', 'ക്ലോഡ് കോഡ്, കോഡെക്സ്, കഴ്സർ'), ['names:Claude Code+Codex+Cursor']);
 assert.deepEqual(problems('te', 'GitHub', 'గిట్‌హబ్'), ['names:GitHub']);
});
test('placeholders, script, Chinese variants and markup are hard failures', () => {
 assert.deepEqual(problems('fr-FR', 'Hello {name}', 'Bonjour'), ['placeholders']);
 assert.deepEqual(problems('ja-JP', 'Pending Invitations', 'Pending invites'), ['script']);
 assert.deepEqual(problems('zh-Hant', 'Account and organization', '账户和组织机构'), ['simplified']);
 assert.deepEqual(problems('zh-Hans', 'Account and organization', '帳戶和組織機構'), ['traditional']);
 assert.deepEqual(problems('de-DE', 'About Us', 'Über uns<script>'), ['markup']);
 assert.deepEqual(problems('de-DE', 'About Us', '  '), ['missing']);
});
test('English-identical prose is reported for review; code, paths and names are not prose', () => {
 assert.deepEqual(problems('nl', 'Open source', 'Open source'), ['english']);
 assert.ok(soft.has('english'));
 for (const s of ['src/middleware/auth.ts', '  return next(req);', 'Claude Code, Codex, Cursor', 'Hanzo Dev']) assert.deepEqual(problems('de-DE', s, s), []);
 assert.deepEqual(problems('en-US', 'Open source', 'Open source'), []);
});
