# @hanzo/i18n

Shared localization for the Hanzo landing, account interface and Platform navigation.
The registry contains all 35 languages requested for the interface, plus Arabic (36 total).
It distinguishes Simplified/Traditional Chinese and Latin-American/European Spanish.

```tsx
import { I18nProvider, LanguagePicker, useI18n } from '@hanzo/i18n/react'
import '@hanzo/i18n/rtl.css'

<I18nProvider userId={signedInSubject}>
  <LanguagePicker />
  <App />
</I18nProvider>
```

`t('English source', { name: 'Ada' })` translates authored interface copy. Never pass
user messages, organization names, code or API responses through it. Missing messages
fall back to their English source. Catalogs load only when selected. Failed loads keep
the current language and expose a retryable error. Rendering never calls an LLM.

Preferences are stored per user in this browser, with a separate anonymous preference;
other tabs for that account stay in sync. Hosts that pass `account: {base, token}` also load/save the locale through IAM’s
existing `/v1/iam/preferences` merge, shared across devices and Hanzo surfaces.
Only the locale key is written. Failed saves retain the device choice and report the
sync failure; impersonation sessions do not write account preferences.
Server prerenders use English, then hydrate the saved/browser locale. Static SEO metadata
is still English; this package does not create translated route exports.

Arabic sets the document language and direction. Use logical layout properties
(`marginInlineStart`, `paddingInlineEnd`, `text-align: start`) and direction-aware
sidebar placement. Code, URLs and email inputs are isolated LTR. Directional icons can
opt in through `data-i18n-mirror`. Language names use their own scripts, without flags.

## Generate and verify

```sh
TRANSLATION_BASE_URL=http://evo.local:8731/v1 npm run translate
npm run validate
npm test
```

Optional variables: `TRANSLATION_MODEL`, `TRANSLATION_API_KEY`, `LOCALES=ar,fr-FR`,
`CONCURRENCY=2`, `BATCH=28`, `TRANSLATION_REASONING=low` (sent as the chat template's
`reasoning_effort`). Only public source strings go to the offline generation endpoint.

`scripts/rules.mjs` holds the checks both scripts apply to every message: placeholders
unchanged; every protected name (`names`: Hanzo, Zen, Enso, Kai, Dev, Studio, Gen, Lux, Zoo
and third-party products such as Claude Code, Codex, Cursor, GitHub, OpenAI) kept exactly,
in Latin script, and listed in the generator prompt; non-Latin
locales written in their own script; no Simplified characters in `zh-Hant` (and the
reverse); no injected script markup. The generator retranslates any message that fails
them, retries only the rejected strings, and checkpoints every accepted batch. Validation
fails on a missing, extra or failing message, and lists English-identical prose for review
(loanwords such as "Open source" can be correct). Leading and trailing whitespace comes
from the source at render time, so catalogs need not preserve it.

`catalogs/provenance.json` records, per locale, every generation run: model, weights for
a pinned artifact, time, the SHA-256 of `en-US.json`, and the messages it wrote. A
message's provenance is the last run that lists it; a run without `keys` covers the rest.
English copies are never used to fake coverage. Machine translations still require
native-speaker review. `catalogs/review.json` maps each locale a native reader must clear
before it is offered to the reason (now Amharic, Bhojpuri and Hausa); validation checks
its codes. Swahili and Tamil also need a native pass.

## Arabic model

**Jais 3**, not `jais-30b-chat-v3`. The pinned official artifact is in `models.json`.
The downloaded Q4 weights are stored outside this npm package under
`../models/Jais-3-32B-Q4_K_M/`; do not commit or publish model binaries with UI assets.
The upstream card lists Apache-2.0; retain attribution and license when redistributing
or creating a Hanzo derivative. No public model fork or fine-tune has been published.

```sh
hf download IFM/Jais-3-32B-GGUF Jais-3-32B-Q4_K_M.gguf README.md \
  --revision 7f88bd89cbf83ccce89d07776ad11f7bd62cc83b \
  --local-dir ../models/Jais-3-32B-Q4_K_M
```

A server needs a llama.cpp build with K2 Horizon support (`scripts/serve-ar.sh`, alias
`jais3-ar` on port 8733). Jais 3 reasons by default; translation runs with
`reasoning_effort: low`, which answers in `content` without a reasoning trace:

```sh
TRANSLATION_BASE_URL=http://127.0.0.1:8733/v1 TRANSLATION_MODEL=jais3-ar \
  LOCALES=ar CONCURRENCY=1 npm run translate
```

Remove or archive the prior Arabic catalog before regenerating it with a different
model; existing translations are retained for resumability.
