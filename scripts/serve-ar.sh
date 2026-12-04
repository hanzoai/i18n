#!/usr/bin/env bash
set -euo pipefail
package_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
workspace_dir=$(dirname -- "$package_dir")
runtime=${JAIS_LLAMA_SERVER:-$workspace_dir/jais3-runtime/build/bin/llama-server}
model=${JAIS_MODEL_PATH:-$workspace_dir/models/Jais-3-32B-Q4_K_M/Jais-3-32B-Q4_K_M.gguf}
if [[ ! -x "$runtime" || ! -f "$model" ]]; then
  echo 'Build the K2 Horizon-compatible runtime and download the pinned Jais 3 weights first.' >&2
  exit 1
fi
exec "$runtime" --model "$model" --alias jais3-ar --host 127.0.0.1 --port "${JAIS_PORT:-8733}" \
  --jinja --ctx-size 8192 --parallel 1 --n-gpu-layers 99 --batch-size 512 --ubatch-size 256
