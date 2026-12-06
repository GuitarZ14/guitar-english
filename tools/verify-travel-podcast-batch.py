"""Validate new travel podcast audio and preserve the existing public catalog."""
import argparse
import concurrent.futures
import hashlib
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'podcast/travel'


def load_js(content, marker, trailer):
    _, payload = content.split(marker, 1)
    assert payload.rstrip().endswith(trailer), marker
    return json.loads(payload.rstrip().removesuffix(trailer))


def validate_track(e):
    assert re.fullmatch(r'travel-[a-z0-9-]+', e['id'])
    assert e['file'] == 'travel/' + e['id'] + '.mp3'
    audio = BASE / (e['id'] + '.mp3')
    assert 0 < audio.stat().st_size < 1000000, e['id']
    assert all(isinstance(w, list) and len(w) == 2 and all(isinstance(v, str) and v.strip() for v in w) for w in e['words'])
    assert len(e['words']) >= 4 and len(e['chapters']) == 5, e['id']
    times = [c['start'] for c in e['chapters']]
    assert times[0] == 0 and sorted(set(times)) == times and times[-1] < e['duration'], (e['id'], times)
    assert {r for r, _ in e['chapters'][0]['lines']} == {'guide', 'student'}
    info = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-show_streams',
                      '-show_format', '-of', 'json', audio], text=True))
    assert len(info['streams']) == 1 and info['streams'][0]['codec_name'] == 'mp3'
    duration = float(info['format']['duration'])
    assert 216 <= duration <= 310 and abs(duration-e['duration']) <= .5
    subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-i', audio, '-f', 'null', '-'], check=True)
    return (e['id'], e['duration'], audio.stat().st_size)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--batch', required=True)
    p.add_argument('--base-ref', default='HEAD')
    args = p.parse_args()
    assert re.fullmatch(r'batch-\d+', args.batch)
    current = load_js((BASE/'index.js').read_text(), '=', ';')
    prior_source = subprocess.check_output(['git','show',args.base_ref+':podcast/travel/index.js'], cwd=ROOT, text=True)
    previous = load_js(prior_source, '=', ';')
    assert current[:len(previous)] == previous, 'Published episode metadata changed'
    assert len({e['id'] for e in current}) == len(current)
    assert len({e['title'] for e in current}) == len(current)
    details_path = BASE / (args.batch + '.js')
    details = load_js(details_path.read_text(), '.concat(', ');')
    new = current[len(previous):]
    assert len(new) > 0 and [e['id'] for e in new] == [e['id'] for e in details]
    batch = 'travel/'+details_path.name+'?v='+hashlib.sha256(details_path.read_bytes()).hexdigest()[:12]
    for row, detail in zip(new, details):
        assert row['batch'] == batch and all(row[k] == detail[k] for k in row if k != 'batch')
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        tracks = list(pool.map(validate_track, details))
    extra = sum(size for _, _, size in tracks)
    for track in tracks:
        print(*track)
    print(f'{len(details)} new; {len(current)} total; {extra} bytes; average {round(extra/len(details))} bytes')


if __name__ == '__main__':
    main()
