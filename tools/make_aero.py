# Builds docs/assets/aero.jpg: a swirled aqua-sky-green collage. Input is a small private reference image (tools/ref, not committed)
# cut into pieces, laid over an aero gradient with glossy bokeh blobs, then pushed through a flow field until it is only colour and motion.
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter
from scipy.ndimage import gaussian_filter, map_coordinates
rng = np.random.default_rng(11); W, H = 2400, 1350
ref = Image.open("tools/ref/aero_ref.png").convert("RGB")
# base gradient: sky -> aqua -> grass
y = np.linspace(0, 1, H)[:, None, None]
stops = [(0.0, (60, 170, 255)), (0.45, (150, 230, 255)), (0.75, (110, 225, 200)), (1.0, (90, 200, 80))]
base = np.zeros((H, W, 3), np.float32)
for (a, ca), (b, cb) in zip(stops, stops[1:]):
    m = ((y >= a) & (y <= b)); t = np.clip((y - a) / (b - a), 0, 1)
    base += m * (np.array(ca) * (1 - t) + np.array(cb) * t)
img = Image.fromarray(base.clip(0, 255).astype(np.uint8))
# pieces of the reference at many scales and angles
for _ in range(60):
    w = int(rng.uniform(30, 150)); h = int(rng.uniform(40, 260)); x0 = int(rng.uniform(0, ref.width - w)); y0 = int(rng.uniform(0, ref.height - h))
    p = ref.crop((x0, y0, x0 + w, y0 + h)); s = rng.uniform(2.2, 7); p = p.resize((int(w * s), int(h * s)), Image.LANCZOS).convert("RGBA").rotate(rng.uniform(-40, 40), expand=True)
    mask = Image.new("L", p.size, 0); ImageDraw.Draw(mask).ellipse((p.width * .08, p.height * .08, p.width * .92, p.height * .92), fill=210); mask = mask.filter(ImageFilter.GaussianBlur(min(p.size) * 0.12))
    img.paste(p, (int(rng.uniform(-200, W - 100)), int(rng.uniform(-300, H - 100))), mask)
# glossy bokeh blobs in the aero palette
ov = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
for _ in range(34):
    r = rng.uniform(40, 230); cx, cy = rng.uniform(0, W), rng.uniform(0, H); c = [(255, 255, 255), (120, 235, 255), (150, 255, 190), (255, 225, 120), (80, 170, 255)][int(rng.integers(0, 5))]
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=c + (int(rng.uniform(40, 120)),))
img = Image.alpha_composite(img.convert("RGBA"), ov.filter(ImageFilter.GaussianBlur(14))).convert("RGB")
# swirl it
a = np.asarray(img.resize((1600, 900), Image.LANCZOS)).astype(np.float32) / 255; h, w = a.shape[:2]
def noise(sc): f = gaussian_filter(rng.standard_normal((h, w)).astype(np.float32), sc, mode="wrap"); return f / f.std()
yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
psi = noise(70) + 0.5 * noise(32); gy, gx = np.gradient(psi); u, v = gy, -gx; m = np.sqrt(u * u + v * v).max(); u /= m; v /= m
for _ in range(12):
    sy, sx = yy - v * 20, xx - u * 20
    a = np.stack([map_coordinates(a[..., c], [sy, sx], order=1, mode="reflect") for c in range(3)], -1)
a = np.clip(a * 0.85 + gaussian_filter(a, (8, 8, 0)) * 0.35, 0, 1)
a = np.clip(a, 0, 1) ** 0.62                                  # lift the darks so it reads bright and airy, never grim
lift = np.asarray(Image.fromarray(base.clip(0, 255).astype(np.uint8)).resize((w, h), Image.LANCZOS)).astype(np.float32) / 255
a = np.clip(a * 0.8 + lift * 0.2, 0, 1)
out = Image.fromarray((a * 255).astype(np.uint8)).resize((W, H), Image.LANCZOS)
out = ImageEnhance.Color(out).enhance(1.25); out = ImageEnhance.Brightness(out).enhance(1.05)
g = np.asarray(out).astype(np.float32) + rng.normal(0, 3, (H, W, 1)).astype(np.float32)
Image.fromarray(np.clip(g, 0, 255).astype(np.uint8)).save("docs/assets/aero.jpg", quality=85); print("aero.jpg", out.size)
