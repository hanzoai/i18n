// Checks every translated message must pass, shared by translate.mjs and validate.mjs.
// Protected names: kept exactly, in Latin script, in every locale. Longer names first.
export const names = ['Claude Code', 'Claude', 'Codex', 'Cursor', 'Antigravity', 'Gemini', 'Copilot', 'GitHub', 'Google', 'Apple',
 'OpenAI', 'Anthropic', 'Hugging Face', 'Hanzo', 'Zen', 'Enso', 'Kai', 'Dev', 'Studio', 'Gen', 'Lux', 'Zoo'];
const named = new RegExp(`\\b(?:${names.join('|')})\\b`, 'g');
// A possessive name that ends a fragment ("agree to Hanzo's " + link) moves into the link's grammar
// in languages that put the owner after the noun, so it is not required there.
const required = source => [...new Set(source.replace(/\b\w+'s\s+$/, '').match(named) || [])];
export const placeholders = s => [...s.matchAll(/\{\w+\}/g)].map(m => m[0]).sort().join(',');
// Natural-language source: not code, a path or a URL, and at least two words that are not names.
const terms = ['Traefik', 'LiveCodeBench', 'Diamond', 'Metal'];
const program = /[;(){}=]|^\s*(?:export|const|if|return|import)\b|^#|\w[./]\w/;
const words = s => (s.replace(named, ' ').match(/\b[A-Za-z][a-z]{2,}\b/g) || []).filter(w => !terms.includes(w));
export const prose = s => !program.test(s) && words(s).length >= 2;

const scripts = {
 am: /\p{Script=Ethiopic}/u, ar: /\p{Script=Arabic}/u, bn: /\p{Script=Bengali}/u, bho: /\p{Script=Devanagari}/u,
 gu: /\p{Script=Gujarati}/u, 'hi-IN': /\p{Script=Devanagari}/u, 'ja-JP': /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u,
 kn: /\p{Script=Kannada}/u, 'ko-KR': /\p{Script=Hangul}/u, ml: /\p{Script=Malayalam}/u, mr: /\p{Script=Devanagari}/u,
 ru: /\p{Script=Cyrillic}/u, ta: /\p{Script=Tamil}/u, te: /\p{Script=Telugu}/u, th: /\p{Script=Thai}/u, uk: /\p{Script=Cyrillic}/u,
 'zh-Hans': /\p{Script=Han}/u, 'zh-Hant': /\p{Script=Han}/u, 'zh-HK': /\p{Script=Han}/u,
};
for (const code of ['fa', 'fa-AF', 'ur', 'ps', 'ckb', 'sd', 'ug', 'pa-PK', 'ar-EG', 'ar-SA', 'ar-MA', 'ar-LB']) scripts[code] = scripts.ar;
Object.assign(scripts, {
 he: /\p{Script=Hebrew}/u, hy: /\p{Script=Armenian}/u, ka: /\p{Script=Georgian}/u, ti: /\p{Script=Ethiopic}/u,
 my: /\p{Script=Myanmar}/u, km: /\p{Script=Khmer}/u, lo: /\p{Script=Lao}/u, ne: /\p{Script=Devanagari}/u,
 si: /\p{Script=Sinhala}/u, pa: /\p{Script=Gurmukhi}/u, or: /\p{Script=Oriya}/u, as: /\p{Script=Bengali}/u,
 mn: /\p{Script=Cyrillic}/u, kk: /\p{Script=Cyrillic}/u, ky: /\p{Script=Cyrillic}/u, tg: /\p{Script=Cyrillic}/u,
});
// Frequent characters that exist in only one Chinese script.
const simplified = /[们这个说时为来会对发动与设网络数据务机开关门问题无从进运选择号证费体础执档录页输载认识应该还让图确实际级经历区现钱库]/u;
const traditional = /[們這個說時為來會對發動與設網絡數據務機開關門問題無從進運選擇號證費體礎執檔錄頁輸載認識應該還讓圖確實際級經歷區現錢庫]/u;

// A message with a hard problem is retranslated and fails validation; `english` is reported for review,
// because loanwords such as "Open source" are legitimately identical in some languages.
export const soft = new Set(['english']);
export function problems(locale, source, value) {
 if (typeof value !== 'string' || !value.trim()) return ['missing'];
 const found = [];
 if (placeholders(value) !== placeholders(source)) found.push('placeholders');
 if (/<\/?(?:script|iframe)/i.test(value)) found.push('markup');
 const lost = required(source).filter(n => !new RegExp(`\\b${n}`).test(value));
 if (lost.length) found.push(`names:${lost.join('+')}`);
 if (locale !== 'en-US' && prose(source) && value.trim() === source.trim()) found.push('english');
 if (prose(source) && scripts[locale] && !scripts[locale].test(value)) found.push('script');
 if ((locale === 'zh-Hant' || locale === 'zh-HK') && simplified.test(value)) found.push('simplified');
 if (locale === 'zh-Hans' && traditional.test(value)) found.push('traditional');
 return found;
}
