# MADLAD-400 MT worker for translate-mt.mjs (CTranslate2, CPU int8). Needs: ctranslate2, sentencepiece.
# stdin: one JSON object per line {"tgt": "my", "texts": [...], "sample": false}; stdout: one line {"out": [...]} per request.
import json, os, sys
import ctranslate2, sentencepiece
model = sys.argv[1]
sp = sentencepiece.SentencePieceProcessor(model_file=os.path.join(model, 'spiece.model'))
translator = ctranslate2.Translator(model, device='cpu', compute_type='int8', intra_threads=int(os.environ.get('THREADS', '8')))
for line in sys.stdin:
    job = json.loads(line)
    # The target tag leads the text and the source ends with </s>; without </s> the decoder repeats itself.
    batch = [sp.encode(f"<2{job['tgt']}> {t}", out_type=str) + ['</s>'] for t in job['texts']]
    # Retries ask for a sampled hypothesis, since beam search returns the same rejected one.
    sample = {'sampling_topk': 20, 'sampling_temperature': 0.8} if job.get('sample') else {'beam_size': 2}
    results = translator.translate_batch(batch, max_decoding_length=256, max_batch_size=16, **sample)
    print(json.dumps({'out': [sp.decode(r.hypotheses[0]) for r in results]}, ensure_ascii=False), flush=True)
