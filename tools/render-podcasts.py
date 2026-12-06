"""Render the original podcast scripts with local Kokoro ONNX and FFmpeg."""
import argparse
import json
import re
import subprocess
import tempfile
from pathlib import Path

import numpy as np
import onnxruntime as ort
import soundfile as sf
from kokoro_onnx import Kokoro

parser = argparse.ArgumentParser()
parser.add_argument("--model", required=True)
parser.add_argument("--voices", required=True)
parser.add_argument("--episode")
parser.add_argument("--metadata")
args = parser.parse_args()
root = Path(__file__).resolve().parents[1] / "podcast"
episodes = json.loads((root / "scripts.json").read_text())
cfg = ort.SessionOptions()
cfg.intra_op_num_threads = 3
cfg.inter_op_num_threads = 1
session = ort.InferenceSession(args.model, sess_options=cfg, providers=["CPUExecutionProvider"])
original_run = session.run
if next(i.type for i in session.get_inputs() if i.name == "speed") == "tensor(float)":
    # kokoro-onnx 0.4.9 coerces speed to int for input_ids exports.
    def run_float_speed(outputs, inputs, *a, **kw):
        if inputs["speed"].dtype != np.float32:
            inputs = {**inputs, "speed": np.array([0.91], dtype=np.float32)}
        return original_run(outputs, inputs, *a, **kw)
    session.run = run_float_speed
k = Kokoro.from_session(session, args.voices)
rate = 24000
voices = {"guide": "af_heart", "student": "am_michael"}
if bool(args.episode) != bool(args.metadata):
    parser.error("--episode and --metadata must be used together")
if args.episode:
    episodes = [e for e in episodes if e["id"] == args.episode]
    if not episodes:
        parser.error("episode not found")
for episode in episodes:
    chunks, samples_so_far = [], 0

    def append(samples):
        global samples_so_far
        chunks.append(samples)
        samples_so_far += len(samples)

    def silence(seconds):
        append(np.zeros(round(rate * seconds), dtype=np.float32))

    positions = []
    silence(0.2)
    for chapter in episode["chapters"]:
        positions.append(samples_so_far / rate)
        for role, paragraph in chapter["lines"]:
            fragments = re.split(r"(?<=[.!?])\s+", paragraph)
            for i in range(0, len(fragments), 2):
                text = " ".join(fragments[i : i + 2])
                wave, sample_rate = k.create(text, voice=voices[role], speed=0.91, lang="en-us")
                if sample_rate != rate or not len(wave) or not np.isfinite(wave).all():
                    raise ValueError(f"Invalid speech: {text}")
                append(wave)
                if i + 2 < len(fragments):
                    silence(0.10)
            silence(0.42)
        silence(0.7)
    raw_seconds = samples_so_far / rate
    tempo = min(1.18, max(0.74, raw_seconds / 290))
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "speech.wav"
        mp3 = root / (episode["id"] + ".mp3")
        sf.write(wav, np.concatenate(chunks), rate, subtype="PCM_16")
        subprocess.run(
            ["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", str(wav),
             "-af", f"atempo={tempo:.5f},loudnorm=I=-17:TP=-2:LRA=8",
             "-ar", str(rate), "-ac", "1", "-codec:a", "libmp3lame", "-b:a", "40k", str(mp3)],
            check=True,
        )
        probed = subprocess.check_output(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of",
             "default=nw=1:nk=1", str(mp3)], text=True)
        episode["duration"] = round(float(probed))
        if not 250 <= episode["duration"] <= 325:
            raise ValueError(f"{mp3.name}: {episode['duration']}s is not near five minutes")
    for chapter, position in zip(episode["chapters"], positions):
        chapter["start"] = round(position / tempo)
    episode["chapters"][0]["start"] = 0
    print(episode["id"], "raw", round(raw_seconds), "final", episode["duration"], flush=True)

if args.metadata:
    Path(args.metadata).write_text(json.dumps(episodes[0], ensure_ascii=False))
else:
    (root / "catalog.js").write_text("window.GE_PODCAST_EPISODES=" + json.dumps(episodes, ensure_ascii=False, separators=(",", ":")) + ";\n")
