"""Makes the sound of the printer, in pieces that src/features/receipts/printTrack.ts puts together.

Usage: python scripts/build-sounds.py
Requires: pip install numpy

Emits:
  assets/sounds/printer.wav            the pieces, one after the other
  src/features/receipts/printClips.ts  where each one starts
Nothing is recorded: a motor whose pitch is the speed of the paper, the paper that brushes
against the lip, two blades of steel and a plastic box that takes the blow.
"""
import pathlib, wave
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent
RATE = 44_100
random = np.random.default_rng(8)


def band(x, low, high):
    """Only what is between two frequencies, with soft edges."""
    f = np.maximum(np.fft.rfftfreq(len(x), 1 / RATE), 1)
    gain = 1 / (1 + np.exp(-np.log2(f / low) * 8.6)) / (1 + np.exp(np.log2(f / high) * 8.6))
    return np.fft.irfft(np.fft.rfft(x) * gain, len(x))


def noise(seconds, low, high):
    x = band(random.standard_normal(int(seconds * RATE) // 2 * 2), low, high)
    return x / x.std()


def burst(seconds, low, high, fade):
    x = noise(seconds, low, high)
    return x * np.exp(-np.arange(len(x)) / RATE / fade)


def struck(seconds, modes):
    """A thing that is hit: (frequency, loudness, fade) of each way it rings."""
    t = np.arange(int(seconds * RATE)) / RATE
    x = sum(a * np.exp(-t / fade) * np.sin(2 * np.pi * f * t + random.uniform(0, 0.6)) for f, a, fade in modes)
    return x * np.minimum(1, t / 0.0004)


def through(x, body):
    size = len(x) + len(body)
    return np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(body, size), size)[: len(x)]


BOX = struck(0.09, [(210, 0.9, 0.018), (430, 0.7, 0.014), (780, 0.55, 0.010), (1350, 0.4, 0.007), (2300, 0.25, 0.004)])
STEEL = [(2350, 0.5, 0.020), (3870, 0.6, 0.030), (5630, 0.5, 0.024), (7900, 0.35, 0.016), (11200, 0.2, 0.010)]


class Clip:
    def __init__(self, seconds):
        self.x = np.zeros(int(seconds * RATE))

    def put(self, x, at, gain):
        start = int(at * RATE)
        x = x[: len(self.x) - start]
        self.x[start : start + len(x)] += x * gain
        return self


def motor(seconds, moving, speed):
    """Raw, so that all of them can be brought to the same loudness. `speed` in pixels a second."""
    t = np.arange(int(seconds * RATE)) / RATE
    v = np.where(t < moving, speed(np.minimum(t / moving, 1)), 0)
    v = np.convolve(v, np.ones(88) / 88, "same")
    turn = np.cumsum(140 + v * 1.55) / RATE
    parts = [(1, 0.55), (2, 1), (3, 0.55), (4, 0.42), (6, 0.25), (9, 0.12)]
    raw = sum(a * np.sin(2 * np.pi * k * turn + k) for k, a in parts)
    raw = raw * np.clip(v / 90, 0, 1) * (1 + 0.25 * np.sin(2 * np.pi * 58 * t))
    brush = noise(seconds, 2200, 8500)[: len(t)]
    brush = np.pad(brush, (0, len(t) - len(brush))) * np.clip(v / 420, 0, 1) ** 0.8
    return through(raw, BOX), raw, brush * (1 + 0.5 * np.sign(np.sin(2 * np.pi * turn)))


LINE, GRAPHIC = 0.05, 0.36  # LINE_SECONDS and GRAPHIC_SECONDS in printRun.ts
CUT = 0.15  # the blade falls this long after its clip starts
push = lambda k: 17 / LINE * 6 * k * (1 - k)
steady = lambda k: np.full_like(k, 300)
motors = [motor(0.17, LINE, push) for _ in range(3)] + [motor(0.48, GRAPHIC, steady)]
loudest = max(np.abs(body).max() for body, _, _ in motors)

clips = {}
for index, (body, raw, brush) in enumerate(motors):
    clip = Clip(len(body) / RATE)
    clip.put(body, 0, 0.46 / loudest).put(band(raw, 300, 3500), 0, 0.07).put(brush, 0, 0.040)
    knock = [(2700, 0.35, 0.003), (1240, 0.5, 0.006), (520, 0.6, 0.010), (180, 0.5, 0.016)]
    clip.put(struck(0.05, knock), 0, 0.15 * (0.85 + 0.15 * index))
    clip.put(burst(0.012, 2500, 9000, 0.003), GRAPHIC if index == 3 else LINE, 0.022)
    clips["graphic" if index == 3 else f"line{index}"] = clip.x

cut = Clip(0.75)
t = np.arange(int(0.13 * RATE)) / RATE / 0.13
turn = np.cumsum(340 + 900 * t**1.5) / RATE
servo = through(sum(np.sin(2 * np.pi * k * turn) / k for k in (1, 2, 3, 5)) * np.sin(np.pi * t) ** 0.7, BOX)
cut.put(servo, 0, 0.13 / np.abs(servo).max())
cut.put(struck(0.16, STEEL), CUT - 0.022, 0.09).put(burst(0.03, 3000, 14000, 0.006), CUT - 0.022, 0.05)
cut.put(struck(0.2, STEEL), CUT, 0.15).put(burst(0.05, 1800, 13000, 0.008), CUT, 0.10)
cut.put(struck(0.22, [(92, 1, 0.045), (168, 0.8, 0.032), (390, 0.45, 0.016), (820, 0.3, 0.009)]), CUT + 0.004, 0.34)
cut.put(burst(0.22, 900, 6500, 0.05), CUT + 0.045, 0.018)
clips["cut"] = cut.x

# A small room around everything.
room = band(random.standard_normal(int(0.22 * RATE) // 2 * 2), 250, 6000)
room *= np.exp(-np.arange(len(room)) / RATE / 0.045)
room = np.concatenate([np.zeros(int(0.006 * RATE)), room / np.sqrt((room**2).sum())])
for name, x in clips.items():
    x = x + 0.16 * through(x, room)
    x *= np.minimum(1, (len(x) - np.arange(len(x))) / (0.02 * RATE))
    clips[name] = x
loudest = max(np.abs(x).max() for x in clips.values())
sound = np.concatenate([x / loudest * 0.84 for x in clips.values()])

target = ROOT / "assets/sounds/printer.wav"
target.parent.mkdir(exist_ok=True)
with wave.open(str(target), "wb") as file:
    file.setnchannels(1)
    file.setsampwidth(2)
    file.setframerate(RATE)
    file.writeframes((sound * 32767).astype("<i2").tobytes())

starts, place = {}, 0
for name, x in clips.items():
    starts[name] = (place, place + len(x))
    place += len(x)
span = lambda name: f"[{starts[name][0]}, {starts[name][1]}]"
(ROOT / "src/features/receipts/printClips.ts").write_text(f"""/** Made by scripts/build-sounds.py. Where each piece of assets/sounds/printer.wav starts and ends. */
export const RATE = {RATE};
/** The blade falls this many seconds after its piece starts. */
export const BLADE = {CUT};
export const LINES = [{", ".join(span(f"line{i}") for i in range(3))}] as const;
export const GRAPHIC = {span("graphic")} as const;
export const CUT = {span("cut")} as const;
""")
