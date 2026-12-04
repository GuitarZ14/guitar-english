# On-device scripted English pronunciation

Guitar English uses Pronunciada for practice scoring in the browser. Recording is
opt-in, held only in memory, and discarded after scoring or leaving the exercise.
It is never uploaded or stored in a learning record. The first use downloads the
scoring assets from the same GitHub Pages site. No Azure resource, API key or
paid service is used. The scores are for practice, not a proficiency diagnosis.

Pronunciada core and wrapper are available under the Apache License 2.0:
https://github.com/moglearn/pronunciada/tree/e3a24cf3a11e566e175afc66bbfcc292f7030413
The wrapper here uses only the single-thread path; no server reference lookup is
shipped. The core is built from that source using the upstream
`cpp/build-wasm-simd.sh`, Emscripten 4.0.23, and upstream verified dependencies.
English scoring data is exported with upstream `scripts/export_cpp_bundle.py
--lang en`. Reference phonemes for the same 514 existing prompts are generated
at build time with upstream `scripts/make_cpp_demo.py:target_for`.
English pronunciations derive from Carnegie Mellon University's CMUdict; see
the accompanying license notices.

The acoustic model derives from ZIPA, Zhu et al., “ZIPA: A family of efficient
models for multilingual phone recognition”
(https://github.com/lingjzhu/zipa), specifically
https://huggingface.co/anyspeech/zipa-small-crctc-500k (CC BY 4.0;
https://creativecommons.org/licenses/by/4.0/). Pronunciada's pinned variant
quantizes selected weights to 4/8 bits, stores other weights in FP16, and merges
identical tables. Our export adds metadata and exposes intermediate graph
outputs for scoring, as documented in `licenses/ZIPA-export-model-card.md`.
All rights and notices for the included components remain with their authors.
