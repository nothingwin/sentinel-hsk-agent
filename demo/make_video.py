#!/usr/bin/env python3
"""Render the demo video from the REAL terminal logs (compile/deploy/agent run).
Terminal-replay style: lines appear progressively in a monospace window.
Output: demo/frames/*.png -> ffmpeg -> demo/sentinel-demo.mp4
"""
import os, textwrap
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H = 1280, 720
BG = (11, 14, 20)
FG = (201, 209, 217)
GREEN = (126, 231, 135)
DIM = (139, 148, 158)
ACCENT = (88, 166, 255)
MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"
MONO_B = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"
font = ImageFont.truetype(MONO, 16)
font_b = ImageFont.truetype(MONO_B, 16)
title_f = ImageFont.truetype(MONO_B, 34)
sub_f = ImageFont.truetype(MONO, 20)
LINE_H = 24
VISIBLE = 26
WRAP = 124
FRAMES_DIR = os.path.join(ROOT, "demo", "frames")
os.makedirs(FRAMES_DIR, exist_ok=True)

def read_lines(name):
    with open(os.path.join(ROOT, name)) as f:
        return [l.rstrip("\n") for l in f if l.strip()]

def wrap(lines):
    out = []
    for l in lines:
        out.extend(textwrap.wrap(l, WRAP) or [""])
    return out

script = []
script.append(("$ npm run compile", GREEN))
for l in wrap(read_lines("compile.log")):
    script.append((l, FG))
script.append(("", FG))
script.append(("$ node scripts/deploy.mjs   # HashKey Chain Testnet, chainId 133", GREEN))
for l in wrap(read_lines("deploy.log")):
    if l.startswith("{") or l.startswith("}") or l.startswith('  "'):
        continue  # skip the raw JSON dump tail of deploy.log
    script.append((l, FG))
script.append(("", FG))
script.append(("$ EXECUTE=1 MAX_CYCLES=1 node agent/agent.mjs", GREEN))
for l in wrap(read_lines("agent-run.log")):
    color = ACCENT if ("BUY" in l or "SELL" in l) else FG
    script.append((l, color))

frames = []
def blank():
    return Image.new("RGB", (W, H), BG)

# --- title card (25 frames @10fps = 2.5s) ---
img = blank(); d = ImageDraw.Draw(img)
d.text((70, 240), "SENTINEL", font=title_f, fill=(255, 255, 255))
d.text((70, 295), "Autonomous AI Trading Agent", font=sub_f, fill=ACCENT)
d.text((70, 350), "HashKey Chain Testnet (chainId 133)", font=sub_f, fill=FG)
d.text((70, 385), "HSK Chain Horizon Hackathon - Track 1: AI Agent Trading", font=sub_f, fill=FG)
d.text((70, 440), "On-chain risk vault - signal engine - conversational CLI", font=sub_f, fill=DIM)
for _ in range(25): frames.append(img.copy())

# --- terminal replay: new line every 2 frames ---
shown = []
for text, color in script:
    shown.append((text, color))
    for _ in range(2):
        img = blank(); d = ImageDraw.Draw(img)
        d.rectangle([0, 0, W, 34], fill=(22, 27, 34))
        d.text((14, 8), "sentinel @ hashkey-testnet: ~/sentinel-hsk-agent", font=font, fill=DIM)
        y = 48
        for t, c in shown[-VISIBLE:]:
            d.text((16, y), t, font=font_b if c == GREEN else font, fill=c)
            y += LINE_H
        frames.append(img)

# --- end card (40 frames = 4s) ---
img = blank(); d = ImageDraw.Draw(img)
d.text((70, 150), "DEPLOYED & PROVEN ON-CHAIN", font=ImageFont.truetype(MONO_B, 26), fill=(255, 255, 255))
lines = [
    ("AgentVault  0x42A2cb2b458Cb36b95A87aa681d2B49906f15d74", FG),
    ("MockDEX     0xD4B21c2925f4d0Ce90c5CD7B3cF48256673e0FE5", FG),
    ("MockToken   0xE4F086C04310079f08302dCAc7c786f3132aFF9F", FG),
    ("", FG),
    ("Autonomous cycle (BUY -> SELL), no human in the loop:", GREEN),
    ("BUY   tx 0x7ce40575...f9443f47f  (block 36519718)", ACCENT),
    ("SELL  tx 0x18e2bba0...81726601  (block 36519737)", ACCENT),
    ("", FG),
    ("Explorer: testnet-explorer.hskchain.net", DIM),
    ("Vault guards: 0.02 tHSK trade cap - 5 s cooldown - 25% stop-loss freeze", DIM),
]
y = 210
for t, c in lines:
    d.text((70, y), t, font=sub_f, fill=c); y += 34
for _ in range(40): frames.append(img.copy())

for i, fr in enumerate(frames):
    fr.save(os.path.join(FRAMES_DIR, f"f{i:05d}.png"))
print(f"{len(frames)} frames -> {len(frames)/10:.1f}s @10fps")
