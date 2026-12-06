# Pre-recorded audio onset audit

`full-onset-audit-v1.json` contains the inventory totals, first-sound
groups, repaired clips and ambiguous candidates for the whole referenced
audio bank. The scope is both Heart maps and the included British samples,
not a user's device voices or retired files no longer used by the maps.

Each file was decoded. When the first sound could be identified from
the text, the screen compared the expected utterance with a hypothesis
containing an extra initial schwa, and looked for a separate low-frequency
lead-in before a frication boundary or quiet closure. First-sound groups
are based on phones, not spelling. A transcript mismatch, ambiguous
voicing, or missing safe boundary was not a repair. Earlier versioned
repairs were not recut.

Each published replacement was checked after MP3 encoding for
better agreement with the intended start and preservation of its speech
tail. It retains its original voice and native 0.8× playback rate.
The original assets remain in the repository; only the affected
playback paths are changed. The screen is not a human listening review
of every clip, and an unflagged clip is not guaranteed artifact-free.
