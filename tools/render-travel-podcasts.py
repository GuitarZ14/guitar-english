"""Render bilingual study cards and English two-voice travel episodes offline."""
import argparse, concurrent.futures, hashlib, io, json, re, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'podcast/travel'
RATE = 24000


def read_batch(path):
    groups, episodes, item = {}, [], None
    for number, raw in enumerate(path.read_text().splitlines(), 1):
        if not raw.strip():
            continue
        marker, parts = raw[0], [x.strip() for x in raw[1:].strip().split(' | ')]
        if marker == '#':
            topic, english_group, chinese_group = parts
            if topic in groups:
                raise ValueError(f'{path}:{number} duplicate topic')
            groups[topic] = chinese_group
        elif marker == '@':
            slug, title, english, description = parts
            if not re.fullmatch(r'[a-z0-9-]+', slug) or not slug.startswith(topic + '-'):
                raise ValueError(slug)
            item = dict(id='travel-' + slug, topic='travel', group=topic, groupTitle=groups[topic],
                        title=title, english=english, description=description,
                        words=[], dialogue=[], checks=[], roleplay=[])
            episodes.append(item)
        elif marker == '+':
            item['words'].append(parts)
        elif marker in '><':
            item['dialogue'].append(['student' if marker == '>' else 'guide', parts[0]])
        elif marker == '?':
            item['checks'].append(parts)
        elif marker == '!':
            item['roleplay'].append(parts)
        else:
            raise ValueError(f'{path}:{number} unexpected marker {marker}')
    if len({e['id'] for e in episodes}) != len(episodes):
        raise ValueError(f'{path}: duplicate episode ID')
    for e in episodes:
        if not (len(e['words']) >= 4 and len(e['dialogue']) >= 8 and len(e['checks']) >= 2 and len(e['roleplay']) >= 1):
            raise ValueError(f"{e['id']} lacks listening sections")
    return episodes


def render(args):
    import numpy as np
    import onnxruntime as ort
    import soundfile as sf
    from kokoro_onnx import Kokoro
    episode, model, voices_file, cache_dir = args
    slug = episode['id']
    source_digest = hashlib.sha256(json.dumps(episode, ensure_ascii=False, sort_keys=True).encode()).hexdigest()
    cache_path = cache_dir / (slug + '.json')
    audio_path = OUT / (slug + '.mp3')
    if cache_path.is_file() and audio_path.is_file():
        cached = json.loads(cache_path.read_text())
        if cached.get('source_digest') == source_digest and cached.get('audio_digest') == hashlib.sha256(audio_path.read_bytes()).hexdigest():
            return cached['episode']
    cfg = ort.SessionOptions()
    cfg.intra_op_num_threads = 1
    cfg.inter_op_num_threads = 1
    sess = ort.InferenceSession(model, sess_options=cfg, providers=['CPUExecutionProvider'])
    run = sess.run
    if next(i.type for i in sess.get_inputs() if i.name == 'speed') == 'tensor(float)':
        sess.run = lambda outputs, inputs, *a, **kw: run(
            outputs, {**inputs, 'speed': np.array([0.91], dtype=np.float32)}, *a, **kw)
    k = Kokoro.from_session(sess, voices_file)
    voice = {'guide':'af_heart', 'student':'am_michael'}
    dialogue = episode.pop('dialogue')
    checks = episode.pop('checks')
    roleplay = episode.pop('roleplay')
    words = episode['words']
    setup = {
        'airport-connection':'Your first flight was late. Listen for the difference between leaving time and boarding time.',
        'airport-missing-bag':'The belt has stopped and your suitcase is nowhere to be seen. Listen for what to tell the baggage desk.',
        'hotel-early-arrival':'You get to your hotel before lunch, but the room is not ready. Listen for what you can leave at the desk.',
        'hotel-night-noise':'You have an early start, and the hotel hallway is keeping you awake. Listen for how the front desk solves it.',
        'transit-wrong-platform':'The platform number in your phone does not match the board. Listen for two ways to identify the right train.',
        'transit-last-bus':'It is late at night and your usual bus has gone. Listen for the name of the new stop.',
        'food-wrong-order':'The waiter has brought something you did not order. Listen for how the customer explains the mistake without blaming anyone.',
        'food-allergy':'You need to ask about peanuts before you order. Listen for the difference between what is in a dish and where it is prepared.',
        'shopping-card-currency':'The card machine is offering two currencies. Listen for when it is still possible to change the selection.',
        'essentials-lost-phone':'You borrowed a phone to call the taxi company. Listen for the details that help them identify your ride.',
    }
    target = episode['id'].removeprefix('travel-')
    opening = setup.get(target, 'Listen to the conversation. Try to pick out the detail that changes what the traveler does next.')
    chapters = [
        ('先听一遍', [('guide', opening, 1.2)] + [(r,t,.7) for r,t in dialogue]),
        ('核对听懂的细节', [('guide','Two questions. Answer them in your head before you hear the answer.',1.2)] +
            [line for q,a in checks for line in [('guide',q,4.8),('student',a,1.4)]]),
        ('跟读四个表达', [('guide','Say each phrase out loud in the space that follows.',1.2)] +
            [('student', eng, 3.6) for eng,_ in words]),
        ('再听一次对话', [('guide','Listen again. Notice where the traveler checks a detail rather than guessing.',1.2)] +
            [(r,t,.7) for r,t in dialogue]),
        ('换个场景自己说', [line for q,a in roleplay for line in [('guide',q,6.5),('student',a,1.4)]])
    ]
    buf, samples, starts, cache, frozen = [], 0, [], {}, []
    for title, lines in chapters:
        starts.append(samples / RATE)
        frozen.append({'title': title, 'lines': [[r, t] for r,t,_ in lines]})
        for role, content, pause in lines:
            key = (role, content)
            if key not in cache:
                wave, hz = k.create(content, voice=voice[role], speed=.91, lang='en-us')
                if hz != RATE or not len(wave) or not np.isfinite(wave).all():
                    raise ValueError(content)
                cache[key] = wave
            silence = np.zeros(round(pause * RATE), dtype='float32')
            buf.extend((cache[key], silence))
            samples += len(cache[key]) + len(silence)
    total = samples / RATE
    tempo = min(1.12, max(.81, total / 279))
    wav = io.BytesIO()
    sf.write(wav, np.concatenate(buf), RATE, subtype='PCM_16', format='WAV')
    target_file = OUT / (episode['id'] + '.pending.mp3')
    subprocess.run(['ffmpeg','-v','error','-y','-f','wav','-i','pipe:0','-af',
                    f'atempo={tempo:.6f},loudnorm=I=-17:TP=-2:LRA=8','-ar','16000','-ac','1',
                    '-codec:a','libmp3lame','-b:a','24k',str(target_file)],
                   input=wav.getvalue(), check=True)
    duration = float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration',
                                             '-of','default=nw=1:nk=1',str(target_file)],text=True))
    if not 216 <= duration <= 310:
        target_file.unlink()
        raise ValueError((episode['id'],duration,total))
    for start, chapter in zip(starts, frozen):
        chapter['start'] = round(start / tempo)
    target_file.replace(audio_path)
    episode.update(duration=round(duration), file='travel/' + audio_path.name, chapters=frozen)
    cache_path.write_text(json.dumps({'source_digest':source_digest,
                          'audio_digest':hashlib.sha256(audio_path.read_bytes()).hexdigest(),
                          'episode':episode},ensure_ascii=False))
    print(slug, round(duration), audio_path.stat().st_size, flush=True)
    return episode


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--batch', required=True)
    parser.add_argument('--model', required=True)
    parser.add_argument('--voices', required=True)
    parser.add_argument('--jobs', type=int, default=4)
    args = parser.parse_args()
    source = OUT / (args.batch + '.txt')
    episodes = read_batch(source)
    cache_dir = OUT / '.render-cache'
    cache_dir.mkdir(exist_ok=True)
    payload = [(e, args.model, args.voices, cache_dir) for e in episodes]
    with concurrent.futures.ProcessPoolExecutor(max_workers=args.jobs) as pool:
        done = list(pool.map(render, payload))
    intro = 'window.GE_TRAVEL_PODCAST_EPISODES=(window.GE_TRAVEL_PODCAST_EPISODES||[]).concat('
    (OUT / (args.batch + '.js')).write_text(intro + json.dumps(done, ensure_ascii=False, separators=(',',':')) + ');\n')


if __name__ == '__main__':
    main()
