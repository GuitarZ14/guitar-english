"""Index published travel batches without eagerly loading their transcripts."""
import hashlib
import json
import subprocess
from pathlib import Path

base = Path(__file__).resolve().parents[1] / 'podcast/travel'
# In sparse checkouts, previously published audio can remain in the Git index.
tracked = set(subprocess.check_output(['git', 'ls-files', '-z', '--', 'podcast/travel'],
                                     cwd=base.parents[1]).decode().split('\0'))
rows, seen_ids, seen_titles, seen_plots = [], set(), set(), set()
for p in sorted(base.glob('batch-*.js')):
    data = json.loads(p.read_text().split('.concat(', 1)[1].removesuffix(');\n'))
    rev = hashlib.sha256(p.read_bytes()).hexdigest()[:12]
    for e in data:
        plot = tuple(e['chapters'][0]['lines'][i][1].casefold() for i in range(1, len(e['chapters'][0]['lines'])))
        if e['id'] in seen_ids or e['title'] in seen_titles or plot in seen_plots:
            raise ValueError(f"Duplicate travel episode: {e['id']}")
        seen_ids.add(e['id'])
        seen_titles.add(e['title'])
        seen_plots.add(plot)
        if not (base.parent / e['file']).is_file() and ('podcast/' + e['file']) not in tracked:
            raise ValueError(f"Missing audio for {e['id']}")
        row = {k:e[k] for k in ('id','group','groupTitle','topic','title','english','description','duration','file')}
        row['batch'] = f'travel/{p.name}?v={rev}'
        rows.append(row)
(base / 'index.js').write_text('window.GE_TRAVEL_PODCAST_INDEX=' + json.dumps(rows, ensure_ascii=False, separators=(',',':')) + ';\n')
print(f'{len(rows)} travel episodes indexed')
