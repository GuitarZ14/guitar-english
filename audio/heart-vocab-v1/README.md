# Guitar English vocabulary audio
Pre-rendered on CPU with Kokoro American Heart (af_heart), English (US), speed 0.8, 24 kHz mono MP3. The page treats 0.8× as native playback speed and retains the user's selected rate.
The vocabulary map includes single words, fixed phrases, expression cards, all English examples shown by built-in word cards, and lesson keyword pronunciations. Identical verified clips already present in the lesson map are reused. No API or credentials are required. System speech remains available on browsers that cannot load a clip, and for custom entries.

## Standalone word onset correction

The original source clips remain available for rollback. The map points
the affected **single-word keys** to new, content-addressed files. These
corrections preserve the original Heart voice at native 0.8× and the rest of
each word. The revision uses per-clip speech/noise boundaries (not a fixed
trim) and a short silence pad to preserve starts when players switch tracks.
The sidecar `word-onset-corrections-v1.json` tracks both asset IDs, cut
offsets, and the checksums. Sentences and phrases were not replaced.
