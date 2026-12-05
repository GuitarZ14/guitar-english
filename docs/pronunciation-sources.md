# Word-card pronunciation data

The static word and fixed-phrase card IPA data uses the General American list
from [open-dict-data/ipa-dict](https://github.com/open-dict-data/ipa-dict/blob/972cd67dd5f96bc5660e28070cde26e3928abcd7/data/en_US.txt)
(see [MIT license](licenses/ipa-dict-MIT.txt)). This list builds on
[cmudict-ipa](https://github.com/lingz/cmudict-ipa)
([MIT license](licenses/cmudict-ipa-MIT.txt)) and the
[CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict)
([license](licenses/cmudict-LICENSE.txt)).

The site uses only entries needed by this deck, simplifies dark-l notation to
phonemic /l/, and supplements guitar terms and abbreviations not in that source.
For multiword entries without a direct lookup, the UI displays a reference
reading composed from individual word pronunciations rather than claiming to
transcribe the audio or all connected-speech variants. Common unstressed forms
are used in such reference phrases. Complete sentence-expression entries and
locally added entries without a checked pronunciation are not assigned guessed
transcriptions. Original example audio and progress data are unchanged.

Especially: the default display shows both the initial short /ɪ/ and an
unstressed /ə/ variant. See
[Cambridge Dictionary](https://dictionary.cambridge.org/us/pronunciation/english/especially)
for its /ɪ/ entry and example audio.

Example gloss popovers use the same data sources and add a reference reading
for the terms emitted by the bundled example and sentence banks. Playback
reuses a matching Heart word clip where available; otherwise it uses an
installed local English speech voice (it does not make an API request).
For this UI, staccato is shown as the broad US phonemic /stəˈkɑtoʊ/; compare the
[Cambridge example pronunciation](https://dictionary.cambridge.org/pronunciation/english/staccato),
which also marks the surface flap in its US transcription.
