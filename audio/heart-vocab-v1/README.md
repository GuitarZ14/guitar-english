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

## Fixed-phrase onsets

A separate fixed-phrase audit resolved all 634 deck entries to their assets
and acoustically screened 521 comparable consonant-initial recordings. The
remainder were not suitable for that screen (for example, vowel-initial
phrases). The replacement set contains 23 high-confidence corrections;
not every source was individually cleared. The reported `let go of`
recording was reviewed separately; a 122 ms cut retains the initial /l/
and the original remainder of the utterance. For the screened subset,
only a distinct voiced lead-in followed by a located fricative and
confirmed by a second alignment passed the cut gate. The patch does not
change example-sentence, standalone-word, or lesson clips. Asset hashes,
per-file cut points and alignment checks are in
`phrase-onset-corrections-v1.json`.

## Keyword-card onset corrections

Screened 156 mapped, previously uncorrected S-initial vocabulary and phrase
keys drawn from the sentence-training keyword bank. This revision adds 20
sample-specific replacements, including the reported `swimming`: the
extraneous lead-in is removed, the initial /s/ is retained, and the original
Heart voice and 0.8× native speed remain. The sidecar
`keyword-onset-corrections-v1.json` records the original and replacement
asset IDs, alignment checks, and exact trim points. Example and whole-sentence
audio mappings are unchanged by this revision.
