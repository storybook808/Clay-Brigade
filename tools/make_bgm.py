"""Creates or processes Clay Brigade's main BGM loop -> music/main.mp3.

Usage:
  python3 tools/make_bgm.py
      Synthesizes the built-in 32-bar C-major 124 BPM Toy-Soldier March loop
      and masters it with ffmpeg to music/main.mp3 (~865 KB, -17 LUFS).

  python3 tools/make_bgm.py --input raw_gemini.mp4 --start 4.0 --end 65.935
      Processes a raw Gemini/Lyria (or WAV) export into a gapless, normalized,
      SFX-friendly music/main.mp3 (raw media stays gitignored outside music/).
"""
import argparse
import array
import math
import os
import random
import subprocess
import tempfile
import wave

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_MP3 = os.path.join(ROOT, 'music', 'main.mp3')

SR = 22050  # plenty warm for matte acoustic toy march; upsampled cleanly to 44.1k by ffmpeg
BPM = 124.0
BEAT = 60.0 / BPM
STEP = BEAT / 4.0  # 16th note
BARS = 32
LOOP_DUR = BARS * 4 * BEAT  # 61.9355s exact 32-bar loop

NOTE_OFF = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def midi_hz(note):
    if isinstance(note, (int, float)):
        m = note
    else:
        n = note[0].upper()
        i = 1
        acc = 0
        if i < len(note) and note[i] in '#b':
            acc = 1 if note[i] == '#' else -1
            i += 1
        octv = int(note[i:])
        m = (octv + 1) * 12 + NOTE_OFF[n] + acc
    return 440.0 * (2.0 ** ((m - 69) / 12.0))


def add_stereo(buf_l, buf_r, start_i, samples, pan=0.0, gain=1.0):
    n = len(buf_l)
    gl = gain * math.cos((pan + 1.0) * math.pi * 0.25)
    gr = gain * math.sin((pan + 1.0) * math.pi * 0.25)
    for k, v in enumerate(samples):
        idx = (start_i + k) % n  # wrap seamlessly at loop boundary!
        buf_l[idx] += v * gl
        buf_r[idx] += v * gr


def synth_tuba(freq, dur, vel=1.0):
    n = max(1, int(dur * SR))
    out = [0.0] * n
    w = 2.0 * math.pi * freq / SR
    att = max(1, int(0.018 * SR))
    rel = max(1, int(0.06 * SR))
    for i in range(n):
        t = i / SR
        env = (i / att) if i < att else (max(0.0, (n - i) / rel) if i > n - rel else math.exp(-t * 2.2) * 0.7 + 0.3)
        ph = w * i
        # warm muted tuba: strong fundamental + 2nd + soft 3rd harmonic
        v = 0.72 * math.sin(ph) + 0.28 * math.sin(2 * ph) + 0.10 * math.sin(3 * ph) * math.exp(-t * 5.0)
        out[i] = v * env * vel
    return out


def synth_brass(freq, dur, vel=1.0):
    n = max(1, int(dur * SR))
    out = [0.0] * n
    att = max(1, int(0.025 * SR))
    rel = max(1, int(0.055 * SR))
    ph = 0.0
    two_pi = 2.0 * math.pi
    for i in range(n):
        t = i / SR
        vib = 1.0 + (0.004 * math.sin(two_pi * 5.4 * t) * min(1.0, t * 4.0))
        ph += two_pi * freq * vib / SR
        if i < att:
            env = i / att
        elif i > n - rel:
            env = max(0.0, (n - i) / rel)
        else:
            env = 0.78 + 0.22 * math.exp(-t * 4.5)
        br = math.exp(-t * 2.5)
        v = (0.62 * math.sin(ph) + 0.34 * math.sin(2 * ph) +
             0.18 * br * math.sin(3 * ph) + 0.09 * br * math.sin(4 * ph) +
             0.04 * br * math.sin(5 * ph))
        out[i] = v * env * vel
    return out


def synth_marimba(freq, dur, vel=1.0):
    n = max(1, int(min(dur, 0.42) * SR))
    out = [0.0] * n
    w = 2.0 * math.pi * freq / SR
    att = max(1, int(0.004 * SR))
    for i in range(n):
        t = i / SR
        env = (i / att) if i < att else math.exp(-t * 9.5)
        ph = w * i
        # wooden marimba: fundamental + fast-decaying 4th harmonic knock
        v = 0.80 * math.sin(ph) + 0.22 * math.sin(4 * ph) * math.exp(-t * 26.0)
        out[i] = v * env * vel
    return out


def synth_chord_note(freq, dur, vel=1.0):
    n = max(1, int(dur * SR))
    out = [0.0] * n
    w = 2.0 * math.pi * freq / SR
    att = max(1, int(0.012 * SR))
    rel = max(1, int(0.045 * SR))
    for i in range(n):
        t = i / SR
        env = (i / att) if i < att else (max(0.0, (n - i) / rel) if i > n - rel else math.exp(-t * 4.2))
        ph = w * i
        v = 0.68 * math.sin(ph) + 0.24 * math.sin(2 * ph) + 0.08 * math.sin(3 * ph)
        out[i] = v * env * vel
    return out


def synth_kick(vel=1.0):
    n = int(0.16 * SR)
    out = [0.0] * n
    ph = 0.0
    for i in range(n):
        t = i / SR
        f = 54.0 + 72.0 * math.exp(-t * 36.0)
        ph += 2.0 * math.pi * f / SR
        out[i] = math.sin(ph) * math.exp(-t * 17.0) * vel
    return out


def synth_snare(vel=1.0, rim=False, rng=None):
    rng = rng or random
    n = int((0.065 if rim else 0.13) * SR)
    out = [0.0] * n
    lp = 0.0
    prev = 0.0
    for i in range(n):
        t = i / SR
        noise = rng.uniform(-1.0, 1.0)
        # band-shaped soft woody rattle (avoiding shrill highs)
        hp = noise - prev * 0.72
        prev = noise
        lp = lp * 0.45 + hp * 0.55
        if rim:
            body = math.sin(2.0 * math.pi * 640.0 * t) * math.exp(-t * 52.0)
            out[i] = (body * 0.72 + lp * 0.28 * math.exp(-t * 48.0)) * vel
        else:
            body = math.sin(2.0 * math.pi * (195.0 - 40.0 * t) * t) * math.exp(-t * 24.0)
            out[i] = (body * 0.48 + lp * 0.52 * math.exp(-t * 20.0)) * vel
    return out


def synth_woodblock(freq, vel=1.0):
    n = int(0.055 * SR)
    out = [0.0] * n
    w = 2.0 * math.pi * freq / SR
    for i in range(n):
        t = i / SR
        v = math.sin(w * i) + 0.35 * math.sin(w * 2.52 * i) * math.exp(-t * 60.0)
        out[i] = v * math.exp(-t * 48.0) * vel
    return out


def compose_wav(wav_path):
    total_samples = int(round(LOOP_DUR * SR))
    buf_l = array.array('f', [0.0]) * total_samples
    buf_r = array.array('f', [0.0]) * total_samples
    rng = random.Random(808)

    # 32-bar harmonic progression in C Major (A, A', B [Am contrast], A'')
    # Each bar: (bass1, bass3, chord_notes)
    CHORDS = {
        'C':  ('C2', 'G2', ['C4', 'E4', 'G4']),
        'G':  ('G2', 'D2', ['B3', 'D4', 'G4']),
        'F':  ('F2', 'C2', ['C4', 'F4', 'A4']),
        'Am': ('A2', 'E2', ['C4', 'E4', 'A4']),
        'Dm': ('D2', 'A2', ['D4', 'F4', 'A4']),
        'Em': ('E2', 'B2', ['B3', 'E4', 'G4']),
        'G7': ('G2', 'D2', ['B3', 'D4', 'F4']),
    }
    PROG = [
        # Bars 0-7 (A: cheerful introduction march)
        'C', 'C', 'F', 'G', 'C', 'Am', 'Dm', 'G7',
        # Bars 8-15 (A': heroic brass enters)
        'C', 'C', 'F', 'G', 'Am', 'F', 'G', 'C',
        # Bars 16-23 (B: adventurous A-minor / F / G detour)
        'Am', 'Em', 'F', 'C', 'Dm', 'Am', 'F', 'G7',
        # Bars 24-31 (A'': full brigade triumphant return)
        'C', 'G', 'Am', 'F', 'C', 'F', 'G7', 'C',
    ]

    # Catchy toy-soldier brass melodies: list of (step_in_section, note, dur_steps, vel)
    # Section A' (bars 8-15, 128 steps)
    MEL_A = [
        (0, 'G4', 3, .82), (3, 'G4', 1, .68), (4, 'C5', 4, .92), (8, 'E5', 4, .95), (12, 'D5', 2, .85), (14, 'C5', 2, .82),
        (16, 'G4', 4, .85), (20, 'A4', 2, .82), (22, 'B4', 2, .85), (24, 'C5', 6, .95), (30, 'G4', 2, .75),
        (32, 'A4', 4, .88), (36, 'C5', 4, .92), (40, 'F5', 4, .95), (44, 'E5', 2, .85), (46, 'D5', 2, .82),
        (48, 'D5', 3, .85), (51, 'C5', 1, .72), (52, 'B4', 4, .88), (56, 'G4', 6, .85),
        (64, 'E5', 3, .92), (67, 'D5', 1, .78), (68, 'C5', 4, .90), (72, 'A4', 4, .86), (76, 'C5', 2, .82), (78, 'E5', 2, .88),
        (80, 'F5', 4, .95), (84, 'D5', 2, .85), (86, 'C5', 2, .82), (88, 'A4', 6, .86),
        (96, 'G4', 3, .86), (99, 'A4', 1, .76), (100, 'B4', 4, .90), (104, 'D5', 4, .94), (108, 'B4', 2, .86), (110, 'G4', 2, .82),
        (112, 'C5', 6, .98), (120, 'E5', 2, .80), (122, 'D5', 2, .78), (124, 'C5', 3, .85),
    ]
    # Section B (bars 16-23, 128 steps: playful adventurous A-minor contrast)
    MEL_B = [
        (0, 'A4', 3, .86), (3, 'B4', 1, .76), (4, 'C5', 4, .92), (8, 'E5', 4, .95), (12, 'D5', 2, .84), (14, 'C5', 2, .82),
        (16, 'B4', 4, .88), (20, 'G4', 4, .84), (24, 'B4', 6, .90),
        (32, 'A4', 3, .86), (35, 'A4', 1, .74), (36, 'C5', 4, .90), (40, 'F5', 4, .96), (44, 'E5', 2, .86), (46, 'D5', 2, .84),
        (48, 'E5', 6, .94), (56, 'C5', 4, .85), (60, 'G4', 3, .80),
        (64, 'D5', 3, .90), (67, 'E5', 1, .78), (68, 'F5', 4, .95), (72, 'D5', 4, .88), (76, 'A4', 4, .84),
        (80, 'C5', 3, .88), (83, 'D5', 1, .78), (84, 'E5', 4, .92), (88, 'C5', 6, .88),
        (96, 'F5', 4, .95), (100, 'E5', 2, .88), (102, 'D5', 2, .86), (104, 'C5', 4, .90), (108, 'A4', 4, .85),
        (112, 'G4', 2, .86), (114, 'A4', 2, .88), (116, 'B4', 2, .90), (118, 'C5', 2, .92), (120, 'D5', 6, .96),
    ]
    # Section A'' (bars 24-31: grand toy-brigade reprise)
    MEL_A2 = [
        (0, 'E5', 3, .95), (3, 'D5', 1, .82), (4, 'C5', 4, .94), (8, 'G5', 4, 1.0), (12, 'E5', 2, .90), (14, 'C5', 2, .86),
        (16, 'D5', 4, .92), (20, 'B4', 2, .85), (22, 'G4', 2, .82), (24, 'D5', 6, .94),
        (32, 'C5', 3, .90), (35, 'D5', 1, .80), (36, 'E5', 4, .95), (40, 'A5', 4, .98), (44, 'G5', 2, .90), (46, 'E5', 2, .88),
        (48, 'F5', 4, .95), (52, 'D5', 2, .88), (54, 'C5', 2, .85), (56, 'A4', 6, .88),
        (64, 'G4', 2, .86), (66, 'C5', 2, .90), (68, 'E5', 4, .95), (72, 'G5', 4, 1.0), (76, 'E5', 2, .90), (78, 'D5', 2, .86),
        (80, 'C5', 4, .92), (84, 'A4', 2, .85), (86, 'C5', 2, .88), (88, 'F5', 6, .95),
        (96, 'E5', 2, .92), (98, 'D5', 2, .90), (100, 'C5', 2, .88), (102, 'B4', 2, .88), (104, 'D5', 4, .95), (108, 'G4', 4, .90),
        (112, 'C5', 8, 1.0), (120, 'G4', 2, .75), (122, 'A4', 2, .78), (124, 'B4', 3, .82),
    ]

    kick_s = synth_kick(0.55)
    snare_s = synth_snare(0.36, rim=False, rng=rng)
    snare_soft = synth_snare(0.18, rim=False, rng=rng)
    rim_s = synth_snare(0.24, rim=True, rng=rng)
    wb_hi = synth_woodblock(980.0, 0.22)
    wb_lo = synth_woodblock(720.0, 0.20)

    for bar in range(BARS):
        cname = PROG[bar]
        b1, b3, triad = CHORDS[cname]
        bar_t = bar * 4 * BEAT
        section = bar // 8  # 0=A, 1=A', 2=B, 3=A''

        # 1. Tuba oom-pah bass on beats 1 & 3 (+ walking pickup on phrase-end bars)
        add_stereo(buf_l, buf_r, int(bar_t * SR), synth_tuba(midi_hz(b1), BEAT * 0.85, 0.34), pan=-0.08)
        add_stereo(buf_l, buf_r, int((bar_t + 2 * BEAT) * SR), synth_tuba(midi_hz(b3), BEAT * 0.85, 0.30), pan=-0.08)
        if bar % 4 == 3:
            add_stereo(buf_l, buf_r, int((bar_t + 3 * BEAT) * SR), synth_tuba(midi_hz('G2' if bar != 31 else 'G2'), BEAT * 0.45, 0.24), pan=-0.08)
            add_stereo(buf_l, buf_r, int((bar_t + 3.5 * BEAT) * SR), synth_tuba(midi_hz('B2' if bar % 8 == 7 else 'A2'), BEAT * 0.45, 0.24), pan=-0.08)

        # 2. Staccato toy-brass/accordion off-beat chords (beats 2 & 4)
        ch_vel = 0.085 if section == 0 else 0.11
        for beat_off in (1, 3):
            st_i = int((bar_t + beat_off * BEAT) * SR)
            for note in triad:
                add_stereo(buf_l, buf_r, st_i, synth_chord_note(midi_hz(note), BEAT * 0.42, ch_vel), pan=0.28)

        # 3. Playful Marimba counter-rhythm (light 8th-note toy arpeggios)
        arp_pattern = [0, 1, 2, 1, 0, 2, 1, 2] if bar % 2 == 0 else [2, 1, 0, 1, 2, 1, 0, 2]
        m_vel = 0.17 if section == 0 else 0.13
        for e8 in range(8):
            note = triad[arp_pattern[e8]]
            hz = midi_hz(note) * (2.0 if (section == 0 and e8 in (2, 6)) else 1.0)
            add_stereo(buf_l, buf_r, int((bar_t + e8 * 0.5 * BEAT) * SR), synth_marimba(hz, BEAT * 0.45, m_vel), pan=-0.34)

        # 4. Crisp Toy-Soldier Marching Percussion (snare + kick + woodblock)
        add_stereo(buf_l, buf_r, int(bar_t * SR), kick_s, pan=0.0)
        add_stereo(buf_l, buf_r, int((bar_t + 2 * BEAT) * SR), kick_s, pan=0.0)
        # March snare groove: beat 2, 2.75, 4, plus light roll at end of every 4th bar
        add_stereo(buf_l, buf_r, int((bar_t + 1 * BEAT) * SR), snare_s, pan=0.14)
        add_stereo(buf_l, buf_r, int((bar_t + 1.75 * BEAT) * SR), snare_soft, pan=0.14)
        add_stereo(buf_l, buf_r, int((bar_t + 3 * BEAT) * SR), snare_s, pan=0.14)
        if section >= 1:
            add_stereo(buf_l, buf_r, int((bar_t + 0.5 * BEAT) * SR), rim_s, pan=-0.18)
            add_stereo(buf_l, buf_r, int((bar_t + 2.5 * BEAT) * SR), rim_s, pan=-0.18)
        if bar % 2 == 0:
            add_stereo(buf_l, buf_r, int((bar_t + 1.5 * BEAT) * SR), wb_hi, pan=-0.38)
            add_stereo(buf_l, buf_r, int((bar_t + 3.5 * BEAT) * SR), wb_lo, pan=-0.38)
        if bar % 4 == 3:
            for r_step in (13, 14, 15):
                add_stereo(buf_l, buf_r, int((bar_t + r_step * STEP) * SR), synth_snare(0.16 + (r_step - 12) * 0.05, rng=rng), pan=0.14)

    # 5. Heroic Muted Toy-Brass Lead Melody (Sections A [light marimba lead], A', B, A'')
    # Light marimba motif in opening Section A so bar 1 feels immediately inviting
    for stp, note, dur_s, vel in MEL_A:
        t0 = stp * STEP
        add_stereo(buf_l, buf_r, int(t0 * SR), synth_marimba(midi_hz(note), dur_s * STEP * 0.95, vel * 0.24), pan=0.12)
    # Full warm muted brass in A', B, A''
    for sec_idx, mel in ((1, MEL_A), (2, MEL_B), (3, MEL_A2)):
        sec_t = sec_idx * 8 * 4 * BEAT
        for stp, note, dur_s, vel in mel:
            t0 = sec_t + stp * STEP
            hz = midi_hz(note)
            add_stereo(buf_l, buf_r, int(t0 * SR), synth_brass(hz, dur_s * STEP * 0.92, vel * 0.26), pan=0.04)
            # Soft harmony octave/third sparkle in final A'' section
            if sec_idx == 3 and dur_s >= 4:
                add_stereo(buf_l, buf_r, int(t0 * SR), synth_marimba(hz * 2.0, dur_s * STEP * 0.7, vel * 0.08), pan=-0.22)

    # 6. Warm tabletop room reflection (short stereo slapback wrapped seamlessly)
    d1, d2 = int(0.031 * SR), int(0.047 * SR)
    out_l = array.array('f', [0.0]) * total_samples
    out_r = array.array('f', [0.0]) * total_samples
    peak = 1e-6
    for i in range(total_samples):
        l = buf_l[i] + 0.14 * buf_r[(i - d1) % total_samples] + 0.08 * buf_l[(i - d2) % total_samples]
        r = buf_r[i] + 0.14 * buf_l[(i - d1) % total_samples] + 0.08 * buf_r[(i - d2) % total_samples]
        out_l[i] = l
        out_r[i] = r
        ap = max(abs(l), abs(r))
        if ap > peak:
            peak = ap

    scale = 0.88 / peak
    pcm = array.array('h')
    for i in range(total_samples):
        pcm.append(max(-32767, min(32767, int(out_l[i] * scale * 32767))))
        pcm.append(max(-32767, min(32767, int(out_r[i] * scale * 32767))))

    with wave.open(wav_path, 'wb') as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def encode_mp3(src_path, out_mp3, start=None, end=None, xfade=0.8, bitrate='96k', lufs=-21):
    os.makedirs(os.path.dirname(out_mp3), exist_ok=True)
    eq_norm = f'equalizer=f=1500:t=q:w=1.2:g=-3.0,highpass=f=40,loudnorm=I={lufs}:TP=-2.0:LRA=9'
    if start is not None and end is not None:
        fc = (
            f'[0:a]atrim=start={start}:end={end},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=0.02[body];'
            f'[0:a]atrim=start={end}:end={end + xfade},asetpts=PTS-STARTPTS,afade=t=out:st=0:d={xfade}[tail];'
            f'[body][tail]amix=inputs=2:duration=first:normalize=0,{eq_norm}[out]'
        )
        cmd = ['ffmpeg', '-y', '-i', src_path, '-filter_complex', fc, '-map', '[out]',
               '-c:a', 'libmp3lame', '-b:a', bitrate, '-ar', '44100', '-ac', '2', out_mp3]
    else:
        cmd = ['ffmpeg', '-y', '-i', src_path, '-af', eq_norm,
               '-c:a', 'libmp3lame', '-b:a', bitrate, '-ar', '44100', '-ac', '2', out_mp3]
    subprocess.run(cmd, check=True)


def main():
    p = argparse.ArgumentParser(description='Create or process Clay Brigade BGM loops.')
    p.add_argument('--input', help='Optional raw MP4/WAV music export (e.g. from Gemini/Lyria)')
    p.add_argument('--output', default=OUT_MP3, help='Output MP3 path (default: music/main.mp3)')
    p.add_argument('--start', type=float, help='Loop start time in seconds (with --input)')
    p.add_argument('--end', type=float, help='Loop end time in seconds (with --input)')
    p.add_argument('--xfade', type=float, default=0.8, help='Tail-to-head overlap seconds')
    p.add_argument('--bitrate', default='96k', help='MP3 bitrate (default: 96k)')
    p.add_argument('--lufs', type=float, default=-21.0, help='Target loudness LUFS (default: -21.0)')
    args = p.parse_args()

    out_path = os.path.abspath(args.output)
    if args.input:
        encode_mp3(args.input, out_path, args.start, args.end, args.xfade, args.bitrate, args.lufs)
    else:
        with tempfile.TemporaryDirectory() as td:
            wav_path = os.path.join(td, 'toy_march.wav')
            print(f'Synthesizing 32-bar C-major {BPM:.0f} BPM Toy Brigade March ({LOOP_DUR:.3f}s)...')
            compose_wav(wav_path)
            encode_mp3(wav_path, out_path, bitrate=args.bitrate, lufs=args.lufs)
    size = os.path.getsize(out_path)
    print(f'Wrote {out_path} ({size:,} bytes / {size / 1024:.1f} KB)')


if __name__ == '__main__':
    main()
