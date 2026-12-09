"""
Generate cohesive 16-bit SNES/GBA warm-palette pixel art assets for:
Unit 5I: Benjamin Franklin — Pixel Adventure Minigame.

Outputs:
  public/assets/tilesets/world_tileset.png  (256x256, 16x16 tiles)
  public/assets/sprites/wanderer.png        (128x192, 32x32 frames, 4x6)
  public/assets/sprites/chest.png           (320x64,  32x32 frames, 10x2)
  public/assets/sprites/scroll.png          (96x48,   24x24 frames, 4x2)
  public/assets/sprites/portal.png          (256x32,  32x32 frames, 8x1)
  public/assets/sprites/vfx.png             (192x16,  16x16 frames, 12x1)
  public/assets/sprites/props_anim.png      (256x32,  32x32 frames, 8x1)
  public/assets/ui/scroll_panel_9slice.png  (96x96)
  public/assets/ui/scroll_roller.png        (28x144)
  public/assets/ui/hud_frame.png            (48x48)
  public/assets/ui/seal.png                 (64x64)
"""

import math
import os
import random
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TILES_DIR = os.path.join(ROOT, "public", "assets", "tilesets")
SPRITES_DIR = os.path.join(ROOT, "public", "assets", "sprites")
UI_DIR = os.path.join(ROOT, "public", "assets", "ui")

for d in (TILES_DIR, SPRITES_DIR, UI_DIR):
    os.makedirs(d, exist_ok=True)


def hex_rgba(h: str, a: int = 255):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def blend(c1, c2, t: float):
    return tuple(int(c1[i] * (1 - t) + c2[i] * t) for i in range(4))


# Cohesive Warm 16-bit SNES/GBA Palette
P = {
    "outline": hex_rgba("#24171d"),
    "shadow": (20, 12, 24, 96),
    "grass1": hex_rgba("#588c44"),
    "grass2": hex_rgba("#6ba34e"),
    "grass3": hex_rgba("#447338"),
    "grass_hi": hex_rgba("#87bc5e"),
    "storm_g1": hex_rgba("#2f5146"),
    "storm_g2": hex_rgba("#3b6454"),
    "storm_g3": hex_rgba("#223d36"),
    "gold_g1": hex_rgba("#8e8c3f"),
    "gold_g2": hex_rgba("#b0a44b"),
    "gold_g3": hex_rgba("#6d6d31"),
    "dirt1": hex_rgba("#8a6244"),
    "dirt2": hex_rgba("#734f37"),
    "dirt3": hex_rgba("#a47956"),
    "sand1": hex_rgba("#d7c099"),
    "sand2": hex_rgba("#c4aa82"),
    "sand3": hex_rgba("#e8d6b3"),
    "sand_line": hex_rgba("#9b8262"),
    "sum_st1": hex_rgba("#c99d6e"),
    "sum_st2": hex_rgba("#b08256"),
    "sum_st3": hex_rgba("#e6be8a"),
    "cobble1": hex_rgba("#7d7882"),
    "cobble2": hex_rgba("#65606b"),
    "cobble3": hex_rgba("#99949e"),
    "cobble_gap": hex_rgba("#443f4a"),
    "brick1": hex_rgba("#a84d3b"),
    "brick2": hex_rgba("#8c3b2e"),
    "brick3": hex_rgba("#c4654d"),
    "mortar": hex_rgba("#d8cbb5"),
    "plaster1": hex_rgba("#e8d9be"),
    "plaster2": hex_rgba("#d2bf9f"),
    "wood1": hex_rgba("#7c4e32"),
    "wood2": hex_rgba("#5d3722"),
    "wood3": hex_rgba("#9e6946"),
    "wood_hi": hex_rgba("#ba855d"),
    "roof_b1": hex_rgba("#455770"),
    "roof_b2": hex_rgba("#334257"),
    "roof_b3": hex_rgba("#5e7494"),
    "roof_r1": hex_rgba("#b55038"),
    "roof_r2": hex_rgba("#8f3a28"),
    "roof_r3": hex_rgba("#d46d4f"),
    "water1": hex_rgba("#2f688a"),
    "water2": hex_rgba("#245270"),
    "water_hi": hex_rgba("#5fa3bf"),
    "gold1": hex_rgba("#f5c84c"),
    "gold2": hex_rgba("#d4972a"),
    "gold3": hex_rgba("#fff09c"),
    "gold_dk": hex_rgba("#8c5818"),
    "crimson1": hex_rgba("#b82c38"),
    "crimson2": hex_rgba("#851b26"),
    "crimson_hi": hex_rgba("#e3525b"),
    "marble1": hex_rgba("#dcd6cc"),
    "marble2": hex_rgba("#b7afa3"),
    "marble3": hex_rgba("#f4f0e8"),
    "leaf_g1": hex_rgba("#3b7338"),
    "leaf_g2": hex_rgba("#549646"),
    "leaf_g3": hex_rgba("#76b858"),
    "leaf_g0": hex_rgba("#244d28"),
    "pink1": hex_rgba("#e88ca5"),
    "pink2": hex_rgba("#f7b7c8"),
    "pink3": hex_rgba("#c4627e"),
    "aut1": hex_rgba("#c95a2b"),
    "aut2": hex_rgba("#e88c30"),
    "aut3": hex_rgba("#f5bc49"),
    "aut0": hex_rgba("#8c321d"),
    "pine1": hex_rgba("#1e423a"),
    "pine2": hex_rgba("#2c5c4e"),
    "pine3": hex_rgba("#132b27"),
    "lab_fl1": hex_rgba("#3a4252"),
    "lab_fl2": hex_rgba("#465063"),
    "lab_fl3": hex_rgba("#2e3542"),
    "lab_wl1": hex_rgba("#5b687d"),
    "lab_wl2": hex_rgba("#444f63"),
    "lab_wl3": hex_rgba("#7988a1"),
    "crt_g": hex_rgba("#4bf296"),
    "crt_c": hex_rgba("#5ee6ff"),
    "crt_bg": hex_rgba("#102924"),
    "bp_blue": hex_rgba("#1d5f9e"),
    "bp_line": hex_rgba("#8ee3ff"),
    "win_warm": hex_rgba("#ffd97d"),
    "win_glow": hex_rgba("#fff4bd"),
    "sunset1": hex_rgba("#f08843"),
    "sunset2": hex_rgba("#f7ba59"),
    "sunset3": hex_rgba("#c44e4b"),
    "sunset4": hex_rgba("#6b3657"),
    "white": hex_rgba("#fffdf5"),
    "black": hex_rgba("#120e17"),
}


def put_tile(atlas: Image.Image, idx: int, tile: Image.Image):
    tx = (idx % 16) * 16
    ty = (idx // 16) * 16
    atlas.paste(tile, (tx, ty))


def new_tile(bg=(0, 0, 0, 0)):
    return Image.new("RGBA", (16, 16), bg)


def textured_fill(img: Image.Image, base, alt1, alt2, seed: int, density=0.22):
    rng = random.Random(seed)
    px = img.load()
    for y in range(16):
        for x in range(16):
            r = rng.random()
            if r < density * 0.55:
                px[x, y] = alt1
            elif r < density:
                px[x, y] = alt2
            else:
                px[x, y] = base


def draw_grass_tile(base, hi, dk, seed, extras="none"):
    img = new_tile(base)
    textured_fill(img, base, hi, dk, seed, 0.25)
    px = img.load()
    rng = random.Random(seed + 99)
    # Little grass blade pairs
    for _ in range(5):
        bx = rng.randint(1, 14)
        by = rng.randint(2, 14)
        px[bx, by] = dk
        px[bx, by - 1] = hi
    if extras == "flowers":
        for fx, fy, col in [(3, 4, P["win_glow"]), (11, 10, P["pink2"]), (6, 13, P["white"])]:
            px[fx, fy] = col
            px[fx, fy + 1] = dk
    elif extras == "pebbles":
        for gx, gy in [(4, 6), (11, 4), (9, 12)]:
            px[gx, gy] = P["sand2"]
            px[gx + 1, gy] = P["sand_line"]
    elif extras == "tufts":
        for gx, gy in [(3, 5), (10, 4), (6, 11), (12, 12)]:
            px[gx, gy] = dk
            px[gx - 1, gy - 1] = hi
            px[gx + 1, gy - 1] = hi
    return img


def draw_stone_paving(c1, c2, hi, line, seed, crack=False, mosaic=False):
    img = new_tile(c1)
    textured_fill(img, c1, c2, hi, seed, 0.2)
    d = ImageDraw.Draw(img)
    # Two-row ashlar stone pattern
    d.line([(0, 0), (15, 0)], fill=hi)
    d.line([(0, 7), (15, 7)], fill=line)
    d.line([(0, 8), (15, 8)], fill=hi)
    d.line([(0, 15), (15, 15)], fill=line)
    d.line([(7, 0), (7, 7)], fill=line)
    d.line([(8, 0), (8, 7)], fill=hi)
    d.line([(15, 8), (15, 15)], fill=line)
    d.line([(0, 8), (0, 15)], fill=hi)
    if crack:
        px = img.load()
        for cx, cy in [(3, 3), (4, 4), (5, 4), (11, 11), (12, 12)]:
            px[cx, cy] = line
        px[4, 3] = P["grass3"]
    if mosaic:
        d.rectangle([2, 2, 13, 13], outline=P["gold2"], fill=P["sand2"])
        d.polygon([(7, 3), (12, 8), (7, 12), (3, 8)], fill=P["gold1"], outline=P["gold_dk"])
        d.point([(7, 7), (8, 7), (7, 8), (8, 8)], fill=P["crimson1"])
    return img


def draw_cobble(seed, worn=False):
    img = new_tile(P["cobble_gap"])
    d = ImageDraw.Draw(img)
    rng = random.Random(seed)
    stones = [
        (1, 1, 5, 4), (7, 1, 14, 4),
        (0, 6, 3, 9), (5, 6, 10, 9), (12, 6, 15, 9),
        (1, 11, 7, 14), (9, 11, 14, 14),
    ]
    for x0, y0, x1, y1 in stones:
        col = rng.choice([P["cobble1"], P["cobble2"], P["cobble3"]])
        if worn and rng.random() < 0.35:
            col = P["sand2"]
        d.rectangle([x0, y0, x1, y1], fill=col)
        d.line([(x0, y0), (x1, y0)], fill=P["cobble3"])
        d.line([(x0, y1), (x1, y1)], fill=P["cobble2"])
    return img


def draw_brick_wall(base, dk, hi, mortar, window=False, door=False):
    img = new_tile(mortar)
    d = ImageDraw.Draw(img)
    for row in range(4):
        y = row * 4
        offset = 0 if row % 2 == 0 else 4
        for col in range(-1, 3):
            x = col * 8 + offset
            x0, x1 = max(0, x + 1), min(15, x + 7)
            if x0 <= x1:
                c = base if (row + col) % 2 == 0 else dk
                d.rectangle([x0, y, x1, y + 2], fill=c)
                d.line([(x0, y), (x1, y)], fill=hi)
    if window:
        d.rectangle([3, 3, 12, 12], fill=P["wood2"], outline=P["outline"])
        d.rectangle([4, 4, 11, 11], fill=P["win_warm"])
        d.rectangle([5, 5, 7, 7], fill=P["win_glow"])
        d.line([(7, 4), (7, 11)], fill=P["wood2"])
        d.line([(4, 7), (11, 7)], fill=P["wood2"])
        d.rectangle([2, 12, 13, 13], fill=P["marble1"])
    if door:
        d.rectangle([3, 2, 12, 15], fill=P["wood2"], outline=P["outline"])
        d.rectangle([4, 3, 11, 15], fill=P["wood1"])
        d.rectangle([5, 4, 10, 8], fill=P["win_warm"])
        d.line([(7, 4), (7, 8)], fill=P["wood2"])
        d.point([(10, 11)], fill=P["gold1"])
    return img


def draw_timber_wall(window=False, door=False):
    img = new_tile(P["plaster1"])
    textured_fill(img, P["plaster1"], P["plaster2"], P["sand3"], 42, 0.18)
    d = ImageDraw.Draw(img)
    # Timber beams
    d.rectangle([0, 0, 15, 1], fill=P["wood2"])
    d.rectangle([0, 14, 15, 15], fill=P["wood2"])
    d.rectangle([0, 0, 1, 15], fill=P["wood1"])
    d.rectangle([14, 0, 15, 15], fill=P["wood1"])
    if not window and not door:
        d.line([(2, 2), (13, 13)], fill=P["wood1"], width=2)
    elif window:
        d.rectangle([3, 3, 12, 11], fill=P["wood2"], outline=P["outline"])
        d.rectangle([4, 4, 11, 10], fill=P["win_warm"])
        d.rectangle([5, 5, 7, 7], fill=P["win_glow"])
        d.line([(7, 4), (7, 10)], fill=P["wood2"])
        d.line([(4, 7), (11, 7)], fill=P["wood2"])
        d.rectangle([2, 11, 13, 12], fill=P["wood3"])
    elif door:
        d.rectangle([3, 2, 12, 15], fill=P["wood2"], outline=P["outline"])
        d.rectangle([4, 3, 11, 15], fill=P["wood1"])
        d.line([(7, 3), (7, 15)], fill=P["wood2"])
        d.point([(10, 10)], fill=P["gold1"])
    return img


def draw_roof(c1, c2, c3, eaves=False):
    img = new_tile(c1)
    d = ImageDraw.Draw(img)
    for y in range(0, 16, 4):
        d.line([(0, y), (15, y)], fill=c3)
        d.line([(0, y + 3), (15, y + 3)], fill=c2)
        off = 0 if (y // 4) % 2 == 0 else 4
        for x in range(off, 16, 8):
            d.line([(x, y), (x, y + 3)], fill=c2)
    if eaves:
        d.rectangle([0, 12, 15, 13], fill=P["wood2"])
        d.rectangle([0, 14, 15, 15], fill=P["outline"])
    return img


def draw_canopy_quad(qx, qy, c0, c1, c2, c3, seed):
    """Draw one 16x16 quadrant of a lush 32x32 pixel tree canopy anchored cleanly to trunk at (qx=1, x=5..10)."""
    full = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(full)
    # Upper trunk stem connecting directly into tile (tx, ty) trunk at x=21..26
    d.rectangle([21, 23, 26, 31], fill=P["wood1"], outline=P["outline"])
    d.line([(23, 24), (23, 31)], fill=P["wood3"])
    # Lush circular clusters centered over trunk seam (cx ~ 21)
    clusters = [
        (20, 16, 11, c0),
        (13, 18, 8, c0),
        (25, 18, 7, c0),
        (20, 15, 10, c1),
        (14, 16, 7, c1),
        (24, 17, 6, c1),
        (18, 12, 7, c2),
        (23, 13, 5, c2),
        (17, 10, 4, c3),
        (22, 11, 3, c3),
    ]
    for cx, cy, r, col in clusters:
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=col)
    # Pixel-art leaf dither texture
    rng = random.Random(seed)
    px = full.load()
    for y in range(2, 27):
        for x in range(4, 31):
            if px[x, y][3] > 0 and px[x, y] not in (P["wood1"], P["wood3"], P["outline"]):
                if y > 22 and rng.random() < 0.45:
                    px[x, y] = c0
                elif y < 13 and rng.random() < 0.35:
                    px[x, y] = c3
                elif rng.random() < 0.14:
                    px[x, y] = c2
    # Crisp dark outline on alpha edge
    out = full.copy()
    opx = out.load()
    for y in range(1, 31):
        for x in range(1, 31):
            if px[x, y][3] == 0:
                for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
                    if px[x + dx, y + dy][3] > 0:
                        opx[x, y] = P["outline"]
                        break
    return out.crop((qx * 16, qy * 16, qx * 16 + 16, qy * 16 + 16))


def generate_tileset():
    atlas = Image.new("RGBA", (256, 256), (0, 0, 0, 0))

    # Row 0: Grasses, Plaza Stones, Summit, Sunset Sky
    put_tile(atlas, 0, draw_grass_tile(P["grass1"], P["grass2"], P["grass3"], 1))
    put_tile(atlas, 1, draw_grass_tile(P["grass1"], P["grass2"], P["grass3"], 2, "flowers"))
    put_tile(atlas, 2, draw_grass_tile(P["grass1"], P["grass2"], P["grass3"], 3, "pebbles"))
    put_tile(atlas, 3, draw_grass_tile(P["storm_g1"], P["storm_g2"], P["storm_g3"], 4))
    put_tile(atlas, 4, draw_grass_tile(P["storm_g1"], P["storm_g2"], P["storm_g3"], 5, "tufts"))

    # 5: Dirt path
    t = new_tile(P["dirt1"])
    textured_fill(t, P["dirt1"], P["dirt2"], P["dirt3"], 6, 0.32)
    put_tile(atlas, 5, t)

    # 6: Golden summit grass
    put_tile(atlas, 6, draw_grass_tile(P["gold_g1"], P["gold_g2"], P["gold_g3"], 7, "tufts"))

    # 7-10: Sandstone plaza
    put_tile(atlas, 7, draw_stone_paving(P["sand1"], P["sand2"], P["sand3"], P["sand_line"], 8))
    put_tile(atlas, 8, draw_stone_paving(P["sand1"], P["sand2"], P["sand3"], P["sand_line"], 9, crack=True))
    put_tile(atlas, 9, draw_stone_paving(P["sand1"], P["sand2"], P["sand3"], P["sand_line"], 10, mosaic=True))
    t = new_tile(P["sand2"])
    d = ImageDraw.Draw(t)
    d.rectangle([0, 0, 15, 15], fill=P["sand2"], outline=P["sand_line"])
    d.rectangle([2, 2, 13, 13], fill=P["sand3"], outline=P["gold2"])
    put_tile(atlas, 10, t)

    # 11-12: Summit golden stone
    put_tile(atlas, 11, draw_stone_paving(P["sum_st1"], P["sum_st2"], P["sum_st3"], P["wood1"], 11))
    t = draw_stone_paving(P["sum_st1"], P["sum_st2"], P["sum_st3"], P["wood1"], 12)
    d = ImageDraw.Draw(t)
    d.rectangle([2, 2, 13, 13], outline=P["gold1"])
    put_tile(atlas, 12, t)

    # 13: Cliff rock wall
    t = new_tile(P["wood2"])
    d = ImageDraw.Draw(t)
    d.rectangle([0, 0, 15, 2], fill=P["sum_st1"])
    d.rectangle([0, 3, 15, 15], fill=P["wood2"])
    for x in (2, 7, 12):
        d.line([(x, 3), (x, 14)], fill=P["outline"])
        d.line([(x + 1, 3), (x + 1, 13)], fill=P["wood1"])
    put_tile(atlas, 13, t)

    # 14-15: Sunset sky & distant mountain silhouette
    t = new_tile()
    d = ImageDraw.Draw(t)
    for y in range(16):
        col = blend(P["sunset3"], P["sunset2"], y / 15.0)
        d.line([(0, y), (15, y)], fill=col)
    d.rectangle([2, 5, 9, 6], fill=P["win_glow"])
    d.rectangle([10, 10, 15, 11], fill=P["gold1"])
    put_tile(atlas, 14, t)

    t = t.copy()
    d = ImageDraw.Draw(t)
    d.polygon([(0, 15), (4, 8), (9, 12), (13, 7), (15, 11), (15, 15)], fill=P["sunset4"])
    put_tile(atlas, 15, t)

    # Row 1: Cobble, Sidewalk, Gravel, Docks, Water, Stairs, Carpet, Petals/Leaves
    put_tile(atlas, 16, draw_cobble(16))
    put_tile(atlas, 17, draw_cobble(17, worn=True))

    # 18: Brick sidewalk
    t = draw_stone_paving(P["brick3"], P["brick1"], P["sand1"], P["brick2"], 18)
    put_tile(atlas, 18, t)

    # 19: Park gravel walkway
    t = new_tile(P["sand2"])
    textured_fill(t, P["sand2"], P["sand1"], P["sand_line"], 19, 0.35)
    put_tile(atlas, 19, t)

    # 20: Wooden dock planks
    t = new_tile(P["wood1"])
    d = ImageDraw.Draw(t)
    for y in range(0, 16, 4):
        d.rectangle([0, y, 15, y + 2], fill=P["wood3"])
        d.line([(0, y), (15, y)], fill=P["wood_hi"])
        d.line([(0, y + 3), (15, y + 3)], fill=P["wood2"])
    d.point([(2, 1), (13, 1), (2, 9), (13, 9)], fill=P["outline"])
    put_tile(atlas, 20, t)

    # 21: Dock pilings over water
    t = new_tile(P["water2"])
    d = ImageDraw.Draw(t)
    d.rectangle([0, 0, 15, 5], fill=P["wood2"])
    d.rectangle([2, 4, 5, 14], fill=P["wood1"], outline=P["outline"])
    d.rectangle([10, 4, 13, 14], fill=P["wood1"], outline=P["outline"])
    d.line([(0, 13), (15, 13)], fill=P["water_hi"])
    put_tile(atlas, 21, t)

    # 22-23: Water frames
    for idx, shift in [(22, 0), (23, 4)]:
        t = new_tile(P["water1"])
        d = ImageDraw.Draw(t)
        textured_fill(t, P["water1"], P["water2"], P["water1"], idx, 0.2)
        for ry, rx in [(3, (2 + shift) % 12), (9, (8 + shift) % 12), (13, (4 + shift) % 12)]:
            d.line([(rx, ry), (min(15, rx + 3), ry)], fill=P["water_hi"])
        put_tile(atlas, idx, t)

    # 24-25: Harbor seawall
    t = draw_stone_paving(P["cobble3"], P["cobble1"], P["marble1"], P["cobble_gap"], 24)
    put_tile(atlas, 24, t)
    t = new_tile(P["cobble2"])
    d = ImageDraw.Draw(t)
    d.rectangle([0, 0, 15, 2], fill=P["cobble3"])
    d.rectangle([0, 10, 15, 15], fill=P["water2"])
    d.line([(0, 10), (15, 10)], fill=P["water_hi"])
    for x in (4, 11):
        d.line([(x, 3), (x, 9)], fill=P["cobble_gap"])
    put_tile(atlas, 25, t)

    # 26: Stone staircase
    t = new_tile(P["sand2"])
    d = ImageDraw.Draw(t)
    for y in range(0, 16, 4):
        d.rectangle([0, y, 15, y + 2], fill=P["sand3"])
        d.line([(0, y + 3), (15, y + 3)], fill=P["sand_line"])
    put_tile(atlas, 26, t)

    # 27: Ceremonial red carpet
    t = new_tile(P["crimson1"])
    d = ImageDraw.Draw(t)
    d.rectangle([0, 0, 1, 15], fill=P["gold1"])
    d.rectangle([14, 0, 15, 15], fill=P["gold1"])
    d.rectangle([2, 0, 2, 15], fill=P["crimson2"])
    d.rectangle([13, 0, 13, 15], fill=P["crimson2"])
    d.line([(5, 4), (10, 4)], fill=P["crimson_hi"])
    d.line([(5, 11), (10, 11)], fill=P["crimson_hi"])
    put_tile(atlas, 27, t)

    # 28: Rain puddle (transparent decor)
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.ellipse([2, 5, 13, 12], fill=(72, 124, 158, 160), outline=(120, 185, 220, 190))
    d.line([(5, 7), (9, 7)], fill=(200, 238, 255, 180))
    put_tile(atlas, 28, t)

    # 29: Fallen blossom petals
    t = new_tile()
    px = t.load()
    for x, y, c in [(3, 4, P["pink2"]), (4, 4, P["pink1"]), (11, 3, P["white"]), (8, 10, P["pink2"]), (12, 12, P["pink1"]), (4, 13, P["white"])]:
        px[x, y] = c
    put_tile(atlas, 29, t)

    # 30: Fallen autumn leaves
    t = new_tile()
    px = t.load()
    for x, y, c in [(2, 3, P["aut2"]), (3, 4, P["aut1"]), (10, 5, P["aut3"]), (6, 11, P["aut1"]), (12, 12, P["aut2"]), (13, 11, P["aut3"])]:
        px[x, y] = c
    put_tile(atlas, 30, t)

    # 31: Collision marker (visible in Tiled editor, hidden in-game layer)
    t = new_tile((255, 40, 60, 110))
    d = ImageDraw.Draw(t)
    d.line([(0, 0), (15, 15)], fill=(255, 120, 120, 180))
    put_tile(atlas, 31, t)

    # Row 2: Colonial Architecture
    put_tile(atlas, 32, draw_brick_wall(P["brick1"], P["brick2"], P["brick3"], P["mortar"]))
    put_tile(atlas, 33, draw_brick_wall(P["brick1"], P["brick2"], P["brick3"], P["mortar"], window=True))
    put_tile(atlas, 34, draw_brick_wall(P["brick1"], P["brick2"], P["brick3"], P["mortar"], door=True))
    put_tile(atlas, 35, draw_timber_wall())
    put_tile(atlas, 36, draw_timber_wall(window=True))
    put_tile(atlas, 37, draw_timber_wall(door=True))
    put_tile(atlas, 38, draw_roof(P["roof_b1"], P["roof_b2"], P["roof_b3"]))
    put_tile(atlas, 39, draw_roof(P["roof_b1"], P["roof_b2"], P["roof_b3"], eaves=True))
    put_tile(atlas, 40, draw_roof(P["roof_r1"], P["roof_r2"], P["roof_r3"]))
    put_tile(atlas, 41, draw_roof(P["roof_r1"], P["roof_r2"], P["roof_r3"], eaves=True))

    # 42-44: Pennsylvania Hospital Facade
    t = new_tile(P["marble1"])
    d = ImageDraw.Draw(t)
    d.rectangle([2, 0, 5, 15], fill=P["marble3"], outline=P["marble2"])
    d.rectangle([10, 0, 13, 15], fill=P["marble3"], outline=P["marble2"])
    d.rectangle([0, 0, 15, 2], fill=P["marble2"])
    put_tile(atlas, 42, t)

    t = new_tile(P["marble3"])
    d = ImageDraw.Draw(t)
    d.rectangle([0, 0, 15, 15], outline=P["marble2"])
    d.rectangle([6, 3, 9, 12], fill=P["crimson1"])
    d.rectangle([3, 6, 12, 9], fill=P["crimson1"])
    put_tile(atlas, 43, t)

    t = new_tile(P["marble1"])
    d = ImageDraw.Draw(t)
    d.rectangle([2, 2, 13, 15], fill=P["wood2"], outline=P["outline"])
    d.rectangle([3, 3, 7, 15], fill=P["wood1"])
    d.rectangle([8, 3, 12, 15], fill=P["wood1"])
    d.rectangle([4, 4, 6, 8], fill=P["win_warm"])
    d.rectangle([9, 4, 11, 8], fill=P["win_warm"])
    put_tile(atlas, 44, t)

    # 45-47: Colonial Fire-Bell Tower
    t = draw_brick_wall(P["brick1"], P["brick2"], P["brick3"], P["mortar"])
    d = ImageDraw.Draw(t)
    d.rectangle([0, 0, 1, 15], fill=P["marble2"])
    d.rectangle([14, 0, 15, 15], fill=P["marble2"])
    put_tile(atlas, 45, t)

    t = new_tile(P["wood2"])
    d = ImageDraw.Draw(t)
    d.rectangle([2, 2, 13, 14], fill=P["outline"])
    d.rectangle([0, 0, 15, 2], fill=P["marble1"])
    d.rectangle([0, 13, 15, 15], fill=P["marble1"])
    # Brass bell inside!
    d.polygon([(8, 4), (5, 11), (11, 11)], fill=P["gold1"], outline=P["gold_dk"])
    d.rectangle([7, 11, 8, 12], fill=P["gold3"])
    put_tile(atlas, 46, t)

    t = new_tile()
    d = ImageDraw.Draw(t)
    d.polygon([(7, 0), (8, 0), (15, 15), (0, 15)], fill=P["roof_b1"], outline=P["outline"])
    d.line([(7, 1), (3, 14)], fill=P["roof_b3"])
    d.point([(7, 0), (8, 0)], fill=P["gold1"])
    put_tile(atlas, 47, t)

    # Row 3: Storm Shed, Fences, Statues, Pillars, Shop Signs
    t = new_tile(P["wood2"])
    d = ImageDraw.Draw(t)
    for x in range(0, 16, 4):
        d.rectangle([x, 0, x + 2, 15], fill=P["wood1"])
        d.line([(x, 0), (x, 15)], fill=P["wood3"])
    put_tile(atlas, 48, t)

    t = t.copy()
    d = ImageDraw.Draw(t)
    d.rectangle([3, 2, 12, 15], fill=P["outline"])
    d.rectangle([5, 5, 10, 10], fill=(255, 210, 110, 120))
    d.rectangle([7, 6, 8, 8], fill=P["win_glow"])
    put_tile(atlas, 49, t)

    put_tile(atlas, 50, draw_roof(P["wood1"], P["wood2"], P["wood3"], eaves=True))

    # 51-52: Stone balustrade
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.rectangle([0, 5, 15, 7], fill=P["marble3"], outline=P["sand_line"])
    d.rectangle([0, 13, 15, 15], fill=P["marble2"])
    for x in (2, 7, 12):
        d.rectangle([x, 8, x + 2, 13], fill=P["marble1"], outline=P["sand_line"])
    put_tile(atlas, 51, t)

    t = new_tile()
    d = ImageDraw.Draw(t)
    d.rectangle([2, 2, 13, 15], fill=P["marble1"], outline=P["outline"])
    d.rectangle([1, 1, 14, 4], fill=P["marble3"], outline=P["sand_line"])
    put_tile(atlas, 52, t)

    # 53-54: Wooden fence
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.rectangle([0, 5, 15, 7], fill=P["wood3"], outline=P["outline"])
    d.rectangle([0, 10, 15, 12], fill=P["wood1"], outline=P["outline"])
    d.rectangle([2, 3, 4, 15], fill=P["wood1"], outline=P["outline"])
    d.rectangle([11, 3, 13, 15], fill=P["wood1"], outline=P["outline"])
    put_tile(atlas, 53, t)

    t = new_tile()
    d = ImageDraw.Draw(t)
    d.rectangle([5, 2, 10, 15], fill=P["wood1"], outline=P["outline"])
    d.rectangle([6, 3, 8, 14], fill=P["wood3"])
    put_tile(atlas, 54, t)

    # 55: Iron park railing
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.line([(0, 6), (15, 6)], fill=P["outline"], width=2)
    d.line([(0, 13), (15, 13)], fill=P["outline"], width=2)
    for x in (2, 6, 10, 14):
        d.line([(x, 4), (x, 14)], fill=P["cobble_gap"])
        d.point([(x, 3)], fill=P["gold2"])
    put_tile(atlas, 55, t)

    # 56-57: Legend Statue (Top & Base)
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.ellipse([5, 2, 10, 7], fill=P["marble3"], outline=P["outline"])
    d.polygon([(3, 15), (5, 7), (10, 7), (12, 15)], fill=P["marble1"], outline=P["outline"])
    d.line([(6, 8), (6, 14)], fill=P["marble3"])
    put_tile(atlas, 56, t)

    t = new_tile()
    d = ImageDraw.Draw(t)
    d.rectangle([2, 1, 13, 14], fill=P["sand2"], outline=P["outline"])
    d.rectangle([1, 0, 14, 2], fill=P["marble3"], outline=P["outline"])
    d.rectangle([1, 13, 14, 15], fill=P["sand_line"], outline=P["outline"])
    d.rectangle([5, 5, 10, 9], fill=P["gold1"], outline=P["gold_dk"])
    put_tile(atlas, 57, t)

    # 58-59: Ancient Summit Pillar
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.rectangle([3, 3, 12, 15], fill=P["sum_st1"], outline=P["outline"])
    d.rectangle([1, 1, 14, 4], fill=P["sum_st3"], outline=P["outline"])
    d.line([(6, 5), (6, 15)], fill=P["sum_st3"])
    d.line([(9, 5), (9, 15)], fill=P["sum_st2"])
    put_tile(atlas, 58, t)

    t = new_tile()
    d = ImageDraw.Draw(t)
    d.rectangle([3, 0, 12, 13], fill=P["sum_st1"], outline=P["outline"])
    d.rectangle([1, 12, 14, 15], fill=P["sum_st2"], outline=P["outline"])
    put_tile(atlas, 59, t)

    # 60: Stone brazier with flame
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.rectangle([4, 8, 11, 14], fill=P["cobble2"], outline=P["outline"])
    d.rectangle([2, 6, 13, 9], fill=P["cobble3"], outline=P["outline"])
    d.polygon([(8, 1), (4, 6), (11, 6)], fill=P["aut2"])
    d.polygon([(8, 2), (6, 6), (10, 6)], fill=P["gold3"])
    put_tile(atlas, 60, t)

    # 61: Ceremonial Stone Altar Platform
    t = new_tile(P["sum_st2"])
    d = ImageDraw.Draw(t)
    d.rectangle([0, 0, 15, 15], fill=P["sum_st1"], outline=P["gold2"])
    d.rectangle([2, 2, 13, 13], fill=P["sum_st3"], outline=P["gold1"])
    put_tile(atlas, 61, t)

    # 62: Printing shop hanging sign
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.line([(0, 3), (12, 3)], fill=P["outline"], width=2)
    d.rectangle([3, 5, 12, 13], fill=P["wood3"], outline=P["outline"])
    d.rectangle([5, 7, 10, 11], fill=P["plaster1"])
    d.line([(6, 8), (9, 8)], fill=P["outline"])
    d.line([(6, 10), (9, 10)], fill=P["outline"])
    put_tile(atlas, 62, t)

    # 63: Almanack wooden bookstall
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.rectangle([1, 7, 14, 15], fill=P["wood1"], outline=P["outline"])
    d.rectangle([1, 2, 14, 5], fill=P["crimson1"], outline=P["outline"])
    d.line([(4, 2), (4, 5)], fill=P["plaster1"])
    d.line([(10, 2), (10, 5)], fill=P["plaster1"])
    d.rectangle([3, 6, 6, 8], fill=P["plaster1"], outline=P["outline"])
    d.rectangle([8, 6, 12, 8], fill=P["gold1"], outline=P["outline"])
    put_tile(atlas, 63, t)

    # Row 4: Trees (Oak, Blossom, Autumn, Pine, Bush)
    for i, (qx, qy) in enumerate([(0, 0), (1, 0), (0, 1), (1, 1)]):
        put_tile(atlas, 64 + i, draw_canopy_quad(qx, qy, P["leaf_g0"], P["leaf_g1"], P["leaf_g2"], P["leaf_g3"], 100))
    # 68: Tree trunk base
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.ellipse([2, 10, 13, 15], fill=P["shadow"])
    d.rectangle([5, 0, 10, 13], fill=P["wood1"], outline=P["outline"])
    d.line([(7, 0), (7, 12)], fill=P["wood3"])
    put_tile(atlas, 68, t)

    for i, (qx, qy) in enumerate([(0, 0), (1, 0), (0, 1), (1, 1)]):
        put_tile(atlas, 69 + i, draw_canopy_quad(qx, qy, P["pink3"], P["pink1"], P["pink2"], P["white"], 200))
    for i, (qx, qy) in enumerate([(0, 0), (1, 0), (0, 1), (1, 1)]):
        put_tile(atlas, 73 + i, draw_canopy_quad(qx, qy, P["aut0"], P["aut1"], P["aut2"], P["aut3"], 300))

    # 77-78: Stormy dark pine
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.polygon([(8, 1), (2, 15), (14, 15)], fill=P["pine1"], outline=P["outline"])
    d.polygon([(8, 2), (4, 10), (12, 10)], fill=P["pine2"])
    put_tile(atlas, 77, t)

    t = new_tile()
    d = ImageDraw.Draw(t)
    d.ellipse([2, 11, 13, 15], fill=P["shadow"])
    d.rectangle([6, 9, 9, 14], fill=P["wood2"], outline=P["outline"])
    d.polygon([(8, 0), (1, 10), (15, 10)], fill=P["pine1"], outline=P["outline"])
    d.polygon([(8, 0), (3, 7), (13, 7)], fill=P["pine2"])
    put_tile(atlas, 78, t)

    # 79: Flowering bush
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.ellipse([2, 10, 13, 15], fill=P["shadow"])
    d.ellipse([2, 4, 13, 13], fill=P["leaf_g1"], outline=P["outline"])
    d.ellipse([4, 5, 11, 10], fill=P["leaf_g2"])
    d.point([(5, 7), (10, 8), (7, 6)], fill=P["pink2"])
    put_tile(atlas, 79, t)

    # Row 5: Lanterns, Benches, Crates, Barrels, Boat, Fountain, Rock, Kite, Sign
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.rectangle([5, 3, 10, 11], fill=P["win_warm"], outline=P["outline"])
    d.rectangle([6, 4, 9, 10], fill=P["win_glow"])
    d.polygon([(8, 0), (4, 3), (12, 3)], fill=P["outline"])
    d.rectangle([7, 11, 8, 15], fill=P["outline"])
    put_tile(atlas, 80, t)

    t = new_tile()
    d = ImageDraw.Draw(t)
    d.ellipse([4, 12, 11, 15], fill=P["shadow"])
    d.rectangle([7, 0, 8, 13], fill=P["outline"])
    d.rectangle([5, 12, 10, 14], fill=P["cobble2"], outline=P["outline"])
    put_tile(atlas, 81, t)

    # 82-83: Park bench L/R
    for idx, is_left in [(82, True), (83, False)]:
        t = new_tile()
        d = ImageDraw.Draw(t)
        x0, x1 = (2, 15) if is_left else (0, 13)
        d.rectangle([x0, 5, x1, 8], fill=P["wood3"], outline=P["outline"])
        d.rectangle([x0, 9, x1, 12], fill=P["wood1"], outline=P["outline"])
        lx = 3 if is_left else 11
        d.rectangle([lx, 12, lx + 1, 15], fill=P["outline"])
        put_tile(atlas, idx, t)

    # 84: Crate / newspaper stack
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.rectangle([2, 3, 13, 14], fill=P["wood3"], outline=P["outline"])
    d.rectangle([4, 5, 11, 12], fill=P["wood1"])
    d.line([(4, 5), (11, 12)], fill=P["wood2"])
    d.rectangle([5, 1, 11, 4], fill=P["plaster1"], outline=P["outline"])
    put_tile(atlas, 84, t)

    # 85: Wooden barrel
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.ellipse([3, 11, 12, 15], fill=P["shadow"])
    d.rounded_rectangle([3, 2, 12, 14], radius=3, fill=P["wood1"], outline=P["outline"])
    d.line([(4, 6), (11, 6)], fill=P["cobble2"])
    d.line([(4, 10), (11, 10)], fill=P["cobble2"])
    d.ellipse([4, 2, 11, 5], fill=P["wood3"], outline=P["outline"])
    put_tile(atlas, 85, t)

    # 86: Mooring bollard
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.rectangle([5, 5, 10, 14], fill=P["cobble2"], outline=P["outline"])
    d.rectangle([4, 4, 11, 6], fill=P["cobble3"], outline=P["outline"])
    d.line([(4, 9), (11, 10)], fill=P["sand1"])
    put_tile(atlas, 86, t)

    # 87-88: Colonial harbor boat (bow / stern)
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.polygon([(2, 7), (15, 4), (15, 12), (2, 9)], fill=P["wood1"], outline=P["outline"])
    d.polygon([(5, 7), (15, 6), (15, 10), (5, 9)], fill=P["wood3"])
    put_tile(atlas, 87, t)

    t = new_tile()
    d = ImageDraw.Draw(t)
    d.rectangle([0, 4, 13, 12], fill=P["wood1"], outline=P["outline"])
    d.rectangle([0, 6, 11, 10], fill=P["wood3"])
    d.line([(5, 5), (5, 11)], fill=P["wood2"])
    put_tile(atlas, 88, t)

    # 89-92: Civic Park Fountain 2x2
    fnt = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    fd = ImageDraw.Draw(fnt)
    fd.ellipse([1, 3, 30, 30], fill=P["marble2"], outline=P["outline"])
    fd.ellipse([3, 5, 28, 28], fill=P["marble3"], outline=P["marble2"])
    fd.ellipse([5, 7, 26, 26], fill=P["water1"], outline=P["water2"])
    fd.ellipse([8, 10, 23, 23], fill=P["water_hi"])
    fd.ellipse([12, 12, 19, 19], fill=P["marble1"], outline=P["outline"])
    fd.ellipse([14, 14, 17, 17], fill=P["marble3"])
    for i, (qx, qy) in enumerate([(0, 0), (1, 0), (0, 1), (1, 1)]):
        put_tile(atlas, 89 + i, fnt.crop((qx * 16, qy * 16, qx * 16 + 16, qy * 16 + 16)))

    # 93: Hill boulder
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.ellipse([2, 10, 14, 15], fill=P["shadow"])
    d.polygon([(3, 12), (2, 7), (6, 3), (12, 4), (14, 10), (11, 13)], fill=P["cobble1"], outline=P["outline"])
    d.polygon([(4, 7), (6, 4), (11, 5), (9, 8)], fill=P["cobble3"])
    put_tile(atlas, 93, t)

    # 94: Franklin's Kite & Key prop
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.polygon([(8, 1), (13, 6), (8, 12), (3, 6)], fill=P["crimson1"], outline=P["outline"])
    d.line([(8, 1), (8, 12)], fill=P["plaster1"])
    d.line([(3, 6), (13, 6)], fill=P["plaster1"])
    d.line([(8, 12), (11, 15)], fill=P["sand3"])
    d.rectangle([10, 13, 12, 15], fill=P["gold1"])  # metal key!
    put_tile(atlas, 94, t)

    # 95: Wooden noticeboard
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.rectangle([3, 9, 5, 15], fill=P["wood2"], outline=P["outline"])
    d.rectangle([10, 9, 12, 15], fill=P["wood2"], outline=P["outline"])
    d.rectangle([1, 2, 14, 10], fill=P["wood3"], outline=P["outline"])
    d.rectangle([3, 4, 7, 8], fill=P["plaster1"])
    d.rectangle([9, 4, 12, 7], fill=P["gold3"])
    put_tile(atlas, 95, t)

    # Row 6: NASA Archive Lab (Map 5)
    t = new_tile(P["lab_fl1"])
    d = ImageDraw.Draw(t)
    d.rectangle([0, 0, 15, 15], outline=P["lab_fl3"])
    d.point([(2, 2), (13, 13)], fill=P["lab_fl2"])
    put_tile(atlas, 96, t)

    t = new_tile(P["lab_fl2"])
    d = ImageDraw.Draw(t)
    d.rectangle([0, 0, 15, 15], outline=P["lab_fl1"])
    d.line([(1, 1), (14, 1)], fill=P["lab_wl1"])
    put_tile(atlas, 97, t)

    # 98: Hazard stripe
    t = new_tile(P["lab_fl3"])
    d = ImageDraw.Draw(t)
    for x in range(-16, 20, 6):
        d.polygon([(x, 15), (x + 3, 15), (x + 11, 0), (x + 8, 0)], fill=P["gold1"])
    put_tile(atlas, 98, t)

    # 99-100: Lab wall panels
    t = new_tile(P["lab_wl1"])
    d = ImageDraw.Draw(t)
    d.rectangle([0, 0, 15, 1], fill=P["lab_wl3"])
    d.rectangle([0, 14, 15, 15], fill=P["lab_wl2"])
    d.rectangle([2, 3, 13, 12], outline=P["lab_wl2"])
    put_tile(atlas, 99, t)

    t = new_tile(P["lab_wl2"])
    d = ImageDraw.Draw(t)
    d.rectangle([0, 0, 15, 2], fill=P["lab_wl1"])
    for y in (5, 7, 9):
        d.line([(3, y), (12, y)], fill=P["lab_fl3"])
    d.rectangle([0, 13, 15, 15], fill=P["outline"])
    put_tile(atlas, 100, t)

    # 101: Lab observation glass wall
    t = new_tile(P["lab_wl2"])
    d = ImageDraw.Draw(t)
    d.rectangle([1, 2, 14, 13], fill=hex_rgba("#182538"), outline=P["lab_wl3"])
    d.line([(3, 4), (7, 8)], fill=(120, 210, 255, 140))
    d.point([(11, 5), (5, 10), (12, 11)], fill=P["crt_c"])
    put_tile(atlas, 101, t)

    # 102-103: CRT Console Desks
    for idx, scr_col in [(102, P["crt_g"]), (103, P["crt_c"])]:
        t = new_tile()
        d = ImageDraw.Draw(t)
        d.rectangle([0, 8, 15, 15], fill=P["lab_wl1"], outline=P["outline"])
        d.rectangle([2, 1, 13, 10], fill=P["marble2"], outline=P["outline"])
        d.rectangle([3, 2, 12, 8], fill=P["crt_bg"])
        # Oscilloscope / data lines
        d.line([(4, 5), (6, 3), (8, 7), (11, 4)], fill=scr_col)
        d.rectangle([3, 11, 12, 13], fill=P["lab_fl3"])
        put_tile(atlas, idx, t)

    # 104-105: Server Rack
    t = new_tile(P["lab_fl3"])
    d = ImageDraw.Draw(t)
    d.rectangle([1, 1, 14, 15], fill=P["lab_wl2"], outline=P["outline"])
    for y in (3, 7, 11):
        d.rectangle([3, y, 12, y + 2], fill=P["black"])
        d.point([(4, y + 1)], fill=P["crt_g"])
        d.point([(6, y + 1)], fill=P["crimson_hi"] if y == 7 else P["crt_c"])
    put_tile(atlas, 104, t)

    t = new_tile(P["lab_fl3"])
    d = ImageDraw.Draw(t)
    d.rectangle([1, 0, 14, 14], fill=P["lab_wl2"], outline=P["outline"])
    for y in (2, 5, 8, 11):
        d.line([(3, y), (12, y)], fill=P["lab_fl3"])
    put_tile(atlas, 105, t)

    # 106-107: Kite Blueprint Drafting Table L/R
    for idx, is_left in [(106, True), (107, False)]:
        t = new_tile()
        d = ImageDraw.Draw(t)
        d.rectangle([0, 2, 15, 13], fill=P["wood3"], outline=P["outline"])
        d.rectangle([1, 3, 14, 11], fill=P["bp_blue"])
        if is_left:
            # Kite schematic!
            d.polygon([(7, 4), (11, 7), (7, 10), (3, 7)], outline=P["bp_line"])
            d.line([(7, 4), (7, 10)], fill=P["bp_line"])
            d.line([(3, 7), (11, 7)], fill=P["bp_line"])
        else:
            # Equations & grid lines
            d.line([(2, 5), (12, 5)], fill=P["bp_line"])
            d.line([(2, 7), (9, 7)], fill=P["bp_line"])
            d.line([(2, 9), (11, 9)], fill=P["gold3"])
        d.rectangle([1, 13, 3, 15], fill=P["outline"])
        d.rectangle([12, 13, 14, 15], fill=P["outline"])
        put_tile(atlas, idx, t)

    # 108-109: Archive Filing Cabinet / Document Case
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.rectangle([2, 1, 13, 15], fill=P["wood1"], outline=P["outline"])
    d.rectangle([4, 3, 11, 12], fill=P["plaster1"], outline=P["gold2"])
    d.line([(5, 5), (10, 5)], fill=P["wood2"])
    d.line([(5, 8), (9, 8)], fill=P["wood2"])
    put_tile(atlas, 108, t)

    t = new_tile()
    d = ImageDraw.Draw(t)
    d.rectangle([2, 0, 13, 14], fill=P["wood2"], outline=P["outline"])
    d.rectangle([4, 3, 11, 6], fill=P["wood3"])
    d.rectangle([4, 9, 11, 12], fill=P["wood3"])
    d.point([(7, 4), (8, 4), (7, 10), (8, 10)], fill=P["gold1"])
    put_tile(atlas, 109, t)

    # 110-111: Wind tunnel duct & observation glass
    t = new_tile(P["lab_wl2"])
    d = ImageDraw.Draw(t)
    d.rectangle([0, 0, 15, 15], outline=P["outline"])
    d.line([(0, 4), (15, 4)], fill=P["lab_wl3"])
    d.line([(0, 11), (15, 11)], fill=P["lab_fl3"])
    put_tile(atlas, 110, t)

    t = new_tile(P["lab_wl2"])
    d = ImageDraw.Draw(t)
    d.rectangle([1, 2, 14, 13], fill=hex_rgba("#1e3d59"), outline=P["lab_wl3"])
    d.line([(2, 6), (13, 6)], fill=(140, 230, 255, 160))
    d.line([(4, 9), (11, 9)], fill=(140, 230, 255, 120))
    put_tile(atlas, 111, t)

    # Row 7: Wind tunnel fan housing 2x2 (112..115), lab chair, plant, NASA emblem, etc.
    wt = Image.new("RGBA", (32, 32), P["lab_wl2"])
    wd = ImageDraw.Draw(wt)
    wd.rectangle([0, 0, 31, 31], outline=P["outline"])
    wd.ellipse([2, 2, 29, 29], fill=P["black"], outline=P["lab_wl3"])
    wd.ellipse([5, 5, 26, 26], fill=hex_rgba("#1b2b3b"), outline=P["crt_c"])
    for i, (qx, qy) in enumerate([(0, 0), (1, 0), (0, 1), (1, 1)]):
        put_tile(atlas, 112 + i, wt.crop((qx * 16, qy * 16, qx * 16 + 16, qy * 16 + 16)))

    # 116: Lab chair
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.ellipse([4, 4, 11, 11], fill=P["roof_b1"], outline=P["outline"])
    d.line([(7, 11), (7, 14)], fill=P["cobble3"])
    d.line([(5, 14), (10, 14)], fill=P["outline"])
    put_tile(atlas, 116, t)

    # 117: Lab potted plant
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.polygon([(4, 9), (11, 9), (10, 15), (5, 15)], fill=P["brick3"], outline=P["outline"])
    d.ellipse([3, 2, 12, 10], fill=P["leaf_g2"], outline=P["outline"])
    d.ellipse([5, 3, 10, 8], fill=P["leaf_g3"])
    put_tile(atlas, 117, t)

    # 118: NASA Archive Emblem floor inlay
    t = new_tile(P["lab_fl2"])
    d = ImageDraw.Draw(t)
    d.ellipse([1, 1, 14, 14], fill=P["bp_blue"], outline=P["marble3"])
    d.line([(2, 11), (8, 3), (13, 11)], fill=P["crimson_hi"], width=2)
    d.point([(4, 5), (11, 6), (8, 11)], fill=P["white"])
    put_tile(atlas, 118, t)

    # 119: Floor conduit
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.rectangle([0, 6, 15, 9], fill=P["lab_fl3"], outline=P["outline"])
    d.line([(0, 7), (15, 7)], fill=P["crt_c"])
    put_tile(atlas, 119, t)

    # 120: Stone flower planter
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.rectangle([2, 7, 13, 15], fill=P["marble1"], outline=P["outline"])
    d.ellipse([2, 2, 13, 9], fill=P["leaf_g2"], outline=P["outline"])
    d.point([(5, 5), (8, 4), (10, 6)], fill=P["gold1"])
    put_tile(atlas, 120, t)

    # 121: Trimmed park hedge
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.rounded_rectangle([0, 2, 15, 14], radius=3, fill=P["leaf_g1"], outline=P["outline"])
    d.rectangle([2, 3, 13, 7], fill=P["leaf_g2"])
    d.point([(4, 5), (11, 4), (8, 6)], fill=P["leaf_g3"])
    put_tile(atlas, 121, t)

    # 122: Swaying storm grass cluster
    t = new_tile()
    d = ImageDraw.Draw(t)
    for x in (3, 7, 11):
        d.line([(x, 14), (x + 2, 6)], fill=P["storm_g2"])
        d.line([(x + 1, 14), (x + 3, 8)], fill=P["grass_hi"])
    put_tile(atlas, 122, t)

    # 123: Door mat
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.rectangle([2, 4, 13, 12], fill=P["wood3"], outline=P["wood2"])
    d.rectangle([4, 6, 11, 10], fill=P["crimson1"])
    put_tile(atlas, 123, t)

    # 125-126: Sunset cliff rim & dark void
    t = new_tile(P["sunset2"])
    d = ImageDraw.Draw(t)
    d.rectangle([0, 6, 15, 15], fill=P["sum_st1"])
    d.line([(0, 6), (15, 6)], fill=P["gold3"])
    d.line([(0, 7), (15, 7)], fill=P["sum_st3"])
    put_tile(atlas, 125, t)

    t = new_tile(P["sunset4"])
    d = ImageDraw.Draw(t)
    d.rectangle([0, 0, 15, 4], fill=P["sunset3"])
    put_tile(atlas, 126, t)

    put_tile(atlas, 127, new_tile(P["black"]))

    atlas.save(os.path.join(TILES_DIR, "world_tileset.png"))
    print("Generated world_tileset.png")


def draw_wanderer_frame(direction: str, step: int, pickup: bool = False):
    """32x32 frame for The Wanderer — charming 16-bit SNES RPG traveler."""
    img = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # Colors
    cloak = hex_rgba("#2b5c6e")
    cloak_hi = hex_rgba("#428094")
    cloak_dk = hex_rgba("#1c3d4a")
    scarf = hex_rgba("#d94e3b")
    scarf_hi = hex_rgba("#f57a5b")
    hair = hex_rgba("#523326")
    hair_hi = hex_rgba("#7a4e38")
    skin = hex_rgba("#f5cba7")
    skin_sh = hex_rgba("#d9a47e")
    boot = hex_rgba("#3d261c")
    gold = P["gold1"]
    out = P["outline"]

    bob = -1 if step in (1, 3) else 0
    if pickup:
        bob = -1 if step in (1, 2) else 0

    # Ground shadow
    d.ellipse([9, 26, 22, 30], fill=P["shadow"])

    # Legs / boots
    l_off = -2 if step == 1 else (1 if step == 3 else 0)
    r_off = 1 if step == 1 else (-2 if step == 3 else 0)
    if pickup:
        l_off, r_off = 0, 0

    if direction in ("down", "up"):
        d.rectangle([11, 23 + l_off, 14, 27 + l_off], fill=boot, outline=out)
        d.rectangle([17, 23 + r_off, 20, 27 + r_off], fill=boot, outline=out)
    else:
        d.rectangle([12 + l_off, 23, 15 + l_off, 27], fill=boot, outline=out)
        d.rectangle([16 + r_off, 23, 19 + r_off, 27], fill=boot, outline=out)

    # Cloak / tunic torso (tapered adventure cloak silhouette)
    by = 15 + bob
    d.polygon([(11, by), (20, by), (22, by + 9), (9, by + 9)], fill=cloak, outline=out)
    d.polygon([(12, by + 1), (19, by + 1), (20, by + 8), (11, by + 8)], fill=cloak_hi)
    # Center cloak fold & gold belt
    d.line([(15, by + 1), (15, by + 8)], fill=cloak_dk)
    d.line([(10, by + 6), (21, by + 6)], fill=boot)
    d.rectangle([15, by + 5, 16, by + 7], fill=gold)
    d.line([(10, by + 8), (21, by + 8)], fill=gold)

    # Cozy flowing red scarf
    d.rounded_rectangle([10, by - 1, 21, by + 2], radius=1, fill=scarf, outline=out)
    d.line([(12, by), (19, by)], fill=scarf_hi)
    if direction == "left":
        d.rectangle([20, by + 1, 24, by + 4], fill=scarf, outline=out)
    elif direction == "right":
        d.rectangle([7, by + 1, 11, by + 4], fill=scarf, outline=out)
    elif direction == "up":
        d.rectangle([14, by + 1, 17, by + 6], fill=scarf, outline=out)

    # Arms (raised in pickup!)
    if pickup:
        arm_h = 3 + step * 2
        d.rectangle([8, by - arm_h + 3, 10, by + 4], fill=cloak_hi, outline=out)
        d.rectangle([21, by - arm_h + 3, 23, by + 4], fill=cloak_hi, outline=out)
        d.rectangle([8, by - arm_h + 1, 10, by - arm_h + 3], fill=skin, outline=out)
        d.rectangle([21, by - arm_h + 1, 23, by - arm_h + 3], fill=skin, outline=out)
        if step >= 2:
            d.ellipse([13, by - arm_h - 3, 18, by - arm_h + 2], fill=P["gold3"])
    else:
        swing = 1 if step == 1 else (-1 if step == 3 else 0)
        d.rectangle([8, by + 2 + swing, 10, by + 6 + swing], fill=cloak_dk, outline=out)
        d.rectangle([21, by + 2 - swing, 23, by + 6 - swing], fill=cloak_dk, outline=out)
        d.point([(9, by + 6 + swing), (22, by + 6 - swing)], fill=skin)

    # Head (warm rounded RPG proportions)
    hy = 5 + bob
    d.rounded_rectangle([10, hy + 1, 21, hy + 10], radius=4, fill=skin, outline=out)
    d.line([(12, hy + 9), (19, hy + 9)], fill=skin_sh)

    # Hair & charming adventurer hat with brim + golden feather/pin
    d.rounded_rectangle([9, hy, 22, hy + 4], radius=2, fill=hair, outline=out)
    d.rounded_rectangle([8, hy - 2, 23, hy + 1], radius=2, fill=cloak_dk, outline=out)
    d.rounded_rectangle([10, hy - 4, 21, hy], radius=2, fill=cloak, outline=out)
    d.line([(12, hy - 3), (19, hy - 3)], fill=cloak_hi)
    d.rectangle([19, hy - 3, 21, hy - 1], fill=gold)

    # Expressive RPG eyes & rosy cheeks
    if direction == "down":
        d.rectangle([12, hy + 5, 13, hy + 7], fill=out)
        d.rectangle([18, hy + 5, 19, hy + 7], fill=out)
        d.point([(12, hy + 5), (18, hy + 5)], fill=P["white"])
        d.point([(11, hy + 7), (20, hy + 7)], fill=hex_rgba("#e8998d"))
    elif direction == "up":
        d.rounded_rectangle([10, hy + 1, 21, hy + 9], radius=3, fill=hair, outline=out)
        d.line([(12, hy + 3), (19, hy + 3)], fill=hair_hi)
    elif direction == "left":
        d.rectangle([12, hy + 5, 13, hy + 7], fill=out)
        d.point([(12, hy + 5)], fill=P["white"])
        d.rectangle([17, hy + 2, 21, hy + 8], fill=hair)
    elif direction == "right":
        d.rectangle([18, hy + 5, 19, hy + 7], fill=out)
        d.point([(18, hy + 5)], fill=P["white"])
        d.rectangle([10, hy + 2, 14, hy + 8], fill=hair)

    return img


def generate_wanderer():
    sheet = Image.new("RGBA", (128, 192), (0, 0, 0, 0))
    rows = [
        ("down", False),
        ("up", False),
        ("left", False),
        ("right", False),
    ]
    for r, (direction, _) in enumerate(rows):
        for c in range(4):
            frame = draw_wanderer_frame(direction, c)
            sheet.paste(frame, (c * 32, r * 32))
    # Row 4: Idle poses (down, up, left, right)
    for c, direction in enumerate(["down", "up", "left", "right"]):
        sheet.paste(draw_wanderer_frame(direction, 0), (c * 32, 4 * 32))
    # Row 5: Pickup / Interact (4 frames)
    for c in range(4):
        sheet.paste(draw_wanderer_frame("down", c, pickup=True), (c * 32, 5 * 32))

    sheet.save(os.path.join(SPRITES_DIR, "wanderer.png"))
    print("Generated wanderer.png")


def draw_chest_frame(frame_idx: int, grand: bool = False):
    """
    32x32 Ornate Treasure Chest.
    0: Closed
    1..3: Shake + Golden Light leaking from crack
    4..8: Burst Open animation
    9: Opened resting state
    """
    img = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    wood_main = P["crimson1"] if grand else P["wood1"]
    wood_hi = P["crimson_hi"] if grand else P["wood3"]
    wood_dk = P["crimson2"] if grand else P["wood2"]
    band = P["gold1"]
    band_hi = P["gold3"]
    band_dk = P["gold_dk"]
    out = P["outline"]

    # Ground shadow
    d.ellipse([4, 24, 27, 30], fill=P["shadow"])

    dx = 0
    sy = 0
    lid_lift = 0
    glow_alpha = 0

    if frame_idx == 1:
        dx, sy, glow_alpha = -1, 1, 130
    elif frame_idx == 2:
        dx, sy, glow_alpha = 1, 0, 190
    elif frame_idx == 3:
        dx, sy, glow_alpha = -1, 2, 245
    elif frame_idx == 4:
        lid_lift, glow_alpha = 3, 255
    elif frame_idx == 5:
        lid_lift, glow_alpha = 6, 255
    elif frame_idx == 6:
        lid_lift, glow_alpha = 9, 220
    elif frame_idx == 7:
        lid_lift, glow_alpha = 11, 160
    elif frame_idx == 8:
        lid_lift, glow_alpha = 12, 110
    elif frame_idx == 9:
        lid_lift, glow_alpha = 12, 50

    # Base chest box
    bx0, by0, bx1, by1 = 5 + dx, 16 + sy, 26 + dx, 27
    d.rounded_rectangle([bx0, by0, bx1, by1], radius=2, fill=wood_main, outline=out)
    d.rectangle([bx0 + 1, by0 + 1, bx1 - 1, by0 + 3], fill=wood_hi)
    d.rectangle([bx0 + 1, by1 - 3, bx1 - 1, by1 - 1], fill=wood_dk)
    # Gold corner bands
    d.rectangle([bx0 + 2, by0, bx0 + 4, by1], fill=band, outline=band_dk)
    d.rectangle([bx1 - 4, by0, bx1 - 2, by1], fill=band, outline=band_dk)

    # Lid & Open Interior
    if frame_idx <= 3:
        ly0, ly1 = 9 + sy, 17 + sy
        d.rounded_rectangle([4 + dx, ly0, 27 + dx, ly1], radius=3, fill=wood_hi, outline=out)
        d.line([(6 + dx, ly0 + 2), (25 + dx, ly0 + 2)], fill=P["gold3"] if grand else P["wood_hi"])
        d.rectangle([7 + dx, ly0, 9 + dx, ly1], fill=band, outline=band_dk)
        d.rectangle([22 + dx, ly0, 24 + dx, ly1], fill=band, outline=band_dk)
        # Lock clasp
        d.rectangle([14 + dx, ly1 - 3, 17 + dx, ly1 + 2], fill=band, outline=out)
        d.point([(15 + dx, ly1 - 1), (16 + dx, ly1 - 1)], fill=band_hi)
        # Crack golden light leaking during shake
        if glow_alpha > 0:
            d.line([(6 + dx, ly1), (25 + dx, ly1)], fill=(255, 245, 150, glow_alpha))
            if frame_idx >= 2:
                d.line([(10 + dx, ly1 - 1), (8 + dx, ly1 - 4)], fill=(255, 245, 150, glow_alpha))
                d.line([(21 + dx, ly1 - 1), (23 + dx, ly1 - 4)], fill=(255, 245, 150, glow_alpha))
    else:
        # Clearly open hinged lid tilted back + recessed glowing cavity!
        open_progress = min(1.0, (frame_idx - 3) / 4.0)
        # Back lid rising & tilting open
        lid_h = int(6 + open_progress * 3)
        lid_top = max(2, by0 - 5 - int(open_progress * 6))
        lid_bot = lid_top + lid_h
        d.rounded_rectangle([5 + dx, lid_top, 26 + dx, lid_bot], radius=2, fill=wood_dk, outline=out)
        d.rectangle([7 + dx, lid_top + 1, 24 + dx, lid_bot - 1], fill=hex_rgba("#3a2018") if not grand else hex_rgba("#57141d"))
        d.rectangle([7 + dx, lid_top, 9 + dx, lid_bot], fill=band_dk)
        d.rectangle([22 + dx, lid_top, 24 + dx, lid_bot], fill=band_dk)
        d.line([(5 + dx, lid_top + 1), (26 + dx, lid_top + 1)], fill=band_hi)

        # Open dark/golden cavity rim right above front wall
        cavity_top = by0 - 4
        cavity_col = P["gold3"] if frame_idx <= 6 else (P["gold1"] if frame_idx <= 8 else hex_rgba("#38231a"))
        d.rectangle([bx0 + 1, cavity_top, bx1 - 1, by0 + 1], fill=cavity_col, outline=out)
        if frame_idx == 9:
            # Subtle velvet/gold treasure glint inside opened chest
            d.rectangle([bx0 + 3, cavity_top + 1, bx1 - 3, by0], fill=hex_rgba("#4c2e20"))
            d.rectangle([13, cavity_top + 2, 18, by0], fill=P["gold2"])
        elif glow_alpha > 100:
            # Radiant golden light fan shooting upward during Burst!
            d.polygon([(8, cavity_top), (23, cavity_top), (28, 1), (3, 1)], fill=(255, 244, 160, min(200, glow_alpha)))
            d.polygon([(12, cavity_top), (19, cavity_top), (22, 1), (9, 1)], fill=(255, 255, 225, min(230, glow_alpha)))

    # Grand crest detail
    if grand:
        d.point([(15 + dx, by0 + 6), (16 + dx, by0 + 5), (15 + dx, by0 + 8)], fill=P["gold3"])

    return img


def generate_chests():
    sheet = Image.new("RGBA", (320, 64), (0, 0, 0, 0))
    for i in range(10):
        sheet.paste(draw_chest_frame(i, grand=False), (i * 32, 0))
        sheet.paste(draw_chest_frame(i, grand=True), (i * 32, 32))
    sheet.save(os.path.join(SPRITES_DIR, "chest.png"))
    print("Generated chest.png")


def generate_scrolls():
    sheet = Image.new("RGBA", (96, 48), (0, 0, 0, 0))
    for row, grand in [(0, False), (1, True)]:
        for f in range(4):
            img = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
            d = ImageDraw.Draw(img)
            dy = [0, -1, 0, 1][f]
            # Glow aura
            aura = (255, 224, 110, 90 + f * 20) if grand else (255, 232, 145, 75 + f * 15)
            d.ellipse([2, 3 + dy, 21, 21 + dy], fill=aura)
            # Wooden scroll rollers
            d.rectangle([4, 6 + dy, 6, 17 + dy], fill=P["wood2"], outline=P["outline"])
            d.rectangle([17, 6 + dy, 19, 17 + dy], fill=P["wood2"], outline=P["outline"])
            d.point([(5, 5 + dy), (18, 5 + dy), (5, 18 + dy), (18, 18 + dy)], fill=P["gold1"])
            # Parchment body
            paper = P["gold3"] if grand else P["plaster1"]
            paper_sh = P["gold1"] if grand else P["sand2"]
            d.rectangle([6, 7 + dy, 17, 16 + dy], fill=paper, outline=P["outline"])
            d.line([(7, 15 + dy), (16, 15 + dy)], fill=paper_sh)
            # Red wax seal ribbon in center
            d.rectangle([10, 7 + dy, 13, 16 + dy], fill=P["crimson1"])
            d.ellipse([9, 10 + dy, 14, 14 + dy], fill=P["crimson_hi"], outline=P["outline"])
            # Twinkling sparkles
            sx, sy = [(3, 4), (20, 6), (4, 19), (19, 18)][f]
            d.point([(sx, sy)], fill=P["white"])
            sheet.paste(img, (f * 24, row * 24))
    sheet.save(os.path.join(SPRITES_DIR, "scroll.png"))
    print("Generated scroll.png")


def generate_portal():
    sheet = Image.new("RGBA", (256, 32), (0, 0, 0, 0))
    for f in range(8):
        img = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        # Carved circular stone ring
        d.ellipse([3, 5, 28, 28], fill=P["cobble2"], outline=P["outline"])
        d.ellipse([5, 7, 26, 26], fill=P["cobble3"], outline=P["cobble_gap"])
        if f < 2:
            # Dormant rune circle
            d.ellipse([8, 10, 23, 23], fill=hex_rgba("#273042"), outline=P["outline"])
            d.ellipse([11, 13, 20, 20], outline=hex_rgba("#465a7a"))
        else:
            # Ignited swirling cyan & gold portal!
            angle = (f - 2) * (math.pi / 3.0)
            d.ellipse([7, 9, 24, 24], fill=hex_rgba("#1b7fa6"), outline=P["crt_c"])
            d.ellipse([10, 12, 21, 21], fill=P["crt_c"])
            d.ellipse([13, 14, 18, 19], fill=P["white"])
            # Orbiting golden runes
            for k in range(4):
                a = angle + k * (math.pi / 2.0)
                ox = int(15.5 + math.cos(a) * 9.5)
                oy = int(16.5 + math.sin(a) * 8.5)
                d.rectangle([ox - 1, oy - 1, ox + 1, oy + 1], fill=P["gold3"])
        sheet.paste(img, (f * 32, 0))
    sheet.save(os.path.join(SPRITES_DIR, "portal.png"))
    print("Generated portal.png")


def generate_vfx():
    sheet = Image.new("RGBA", (192, 16), (0, 0, 0, 0))

    # 0: Soft radial glow
    t = new_tile()
    px = t.load()
    for y in range(16):
        for x in range(16):
            dist = math.hypot(x - 7.5, y - 7.5) / 7.5
            if dist < 1.0:
                a = int(255 * ((1.0 - dist) ** 1.8))
                px[x, y] = (255, 248, 210, a)
    sheet.paste(t, (0, 0))

    # 1: Golden dust pixel star
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.rectangle([7, 4, 8, 11], fill=P["gold3"])
    d.rectangle([4, 7, 11, 8], fill=P["gold3"])
    d.rectangle([6, 6, 9, 9], fill=P["white"])
    sheet.paste(t, (16, 0))

    # 2: Bright diamond spark
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.polygon([(8, 2), (13, 8), (8, 14), (3, 8)], fill=P["gold1"])
    d.polygon([(8, 5), (10, 8), (8, 11), (6, 8)], fill=P["white"])
    sheet.paste(t, (32, 0))

    # 3: Blossom petal
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.ellipse([5, 6, 10, 10], fill=P["pink2"], outline=P["pink1"])
    d.point([(7, 7)], fill=P["white"])
    sheet.paste(t, (48, 0))

    # 4: Autumn leaf
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.polygon([(8, 4), (12, 8), (8, 12), (4, 8)], fill=P["aut2"], outline=P["aut0"])
    d.point([(8, 7)], fill=P["aut3"])
    sheet.paste(t, (64, 0))

    # 5: Slanted rain streak
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.line([(10, 2), (6, 13)], fill=(175, 222, 255, 195), width=1)
    d.line([(11, 2), (7, 11)], fill=(225, 245, 255, 120), width=1)
    sheet.paste(t, (80, 0))

    # 6: Firefly orb
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.ellipse([4, 4, 11, 11], fill=(255, 220, 90, 110))
    d.ellipse([6, 6, 9, 9], fill=P["gold3"])
    sheet.paste(t, (96, 0))

    # 7: Exclamation icon (!)
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.rounded_rectangle([2, 1, 13, 13], radius=3, fill=P["white"], outline=P["outline"])
    d.rectangle([7, 3, 8, 8], fill=P["crimson1"])
    d.rectangle([7, 10, 8, 11], fill=P["crimson1"])
    sheet.paste(t, (112, 0))

    # 8: Expanding magic ring
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.ellipse([1, 1, 14, 14], outline=P["gold3"], width=2)
    sheet.paste(t, (128, 0))

    # 9: Fountain droplet
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.ellipse([6, 6, 10, 10], fill=P["crt_c"])
    d.point([(7, 7)], fill=P["white"])
    sheet.paste(t, (144, 0))

    # 10: Airflow wind streak (NASA lab)
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.line([(2, 8), (13, 8)], fill=(150, 235, 255, 140), width=2)
    sheet.paste(t, (160, 0))

    # 11: Pixel lightning icon (+KP reward)
    t = new_tile()
    d = ImageDraw.Draw(t)
    d.polygon([(9, 1), (4, 8), (8, 8), (6, 14), (12, 7), (8, 7)], fill=P["gold1"], outline=P["outline"])
    sheet.paste(t, (176, 0))

    sheet.save(os.path.join(SPRITES_DIR, "vfx.png"))
    print("Generated vfx.png")


def generate_props_anim():
    """Animated 32x32 overlays: 0-3 NASA wind tunnel fan, 4-7 Park fountain spray."""
    sheet = Image.new("RGBA", (256, 32), (0, 0, 0, 0))
    # 0-3: Spinning wind tunnel fan
    for f in range(4):
        img = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        cx, cy = 15.5, 15.5
        base_a = f * (math.pi / 4.0)
        for b in range(4):
            a = base_a + b * (math.pi / 2.0)
            x1 = cx + math.cos(a) * 10
            y1 = cy + math.sin(a) * 10
            x2 = cx + math.cos(a + 0.35) * 9
            y2 = cy + math.sin(a + 0.35) * 9
            d.polygon([(cx, cy), (x1, y1), (x2, y2)], fill=P["lab_wl3"], outline=P["outline"])
        d.ellipse([12, 12, 19, 19], fill=P["crt_c"], outline=P["outline"])
        sheet.paste(img, (f * 32, 0))

    # 4-7: Park fountain sparkling water arcs
    for f in range(4):
        img = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        h = [9, 11, 10, 8][f]
        d.rectangle([15, 15 - h, 16, 15], fill=P["white"])
        # Side sprays
        off = f % 2
        d.line([(15, 15 - h), (10 - off, 14)], fill=P["crt_c"])
        d.line([(16, 15 - h), (21 + off, 14)], fill=P["crt_c"])
        d.point([(9 - off, 16), (22 + off, 16), (13, 19 + off), (18, 19 - off)], fill=P["white"])
        sheet.paste(img, ((4 + f) * 32, 0))

    sheet.save(os.path.join(SPRITES_DIR, "props_anim.png"))
    print("Generated props_anim.png")


def generate_ui():
    # 1. scroll_panel_9slice.png (96x96)
    img = Image.new("RGBA", (96, 96), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([2, 2, 93, 93], radius=4, fill=hex_rgba("#f3e3c2"), outline=P["wood2"], width=3)
    d.rectangle([7, 7, 88, 88], outline=hex_rgba("#c9a978"), width=2)
    d.rectangle([11, 11, 84, 84], outline=hex_rgba("#dfc79c"), width=1)
    # Corner antique ornaments
    for cx, cy in [(9, 9), (82, 9), (9, 82), (82, 82)]:
        d.rectangle([cx, cy, cx + 4, cy + 4], fill=P["gold2"], outline=P["wood2"])
    # Subtle warm parchment grain
    rng = random.Random(77)
    px = img.load()
    for y in range(12, 84):
        for x in range(12, 84):
            if rng.random() < 0.06:
                px[x, y] = hex_rgba("#ead5ae")
    img.save(os.path.join(UI_DIR, "scroll_panel_9slice.png"))

    # 2. scroll_roller.png (28x144) — vertical mahogany & brass wooden scroll rod
    img = Image.new("RGBA", (28, 144), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Top finial
    d.rounded_rectangle([4, 2, 23, 18], radius=4, fill=P["gold2"], outline=P["outline"], width=2)
    d.rectangle([7, 5, 13, 14], fill=P["gold3"])
    # Wooden shaft
    d.rectangle([6, 17, 21, 126], fill=P["wood1"], outline=P["outline"], width=2)
    d.rectangle([9, 19, 13, 124], fill=P["wood3"])
    d.rectangle([17, 19, 19, 124], fill=P["wood2"])
    # Brass rings
    for ry in (22, 116):
        d.rectangle([5, ry, 22, ry + 5], fill=P["gold1"], outline=P["outline"])
    # Bottom finial
    d.rounded_rectangle([4, 125, 23, 141], radius=4, fill=P["gold2"], outline=P["outline"], width=2)
    d.rectangle([7, 128, 13, 137], fill=P["gold3"])
    img.save(os.path.join(UI_DIR, "scroll_roller.png"))

    # 3. hud_frame.png (48x48) — dark mahogany & antique gold HUD frame
    img = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([1, 1, 46, 46], radius=4, fill=hex_rgba("#1f1624", 232), outline=P["gold2"], width=2)
    d.rounded_rectangle([4, 4, 43, 43], radius=2, outline=hex_rgba("#593f2b"))
    for cx, cy in [(3, 3), (41, 3), (3, 41), (41, 41)]:
        d.rectangle([cx, cy, cx + 3, cy + 3], fill=P["gold1"])
    img.save(os.path.join(UI_DIR, "hud_frame.png"))

    # 4. seal.png (64x64) — Embossed Crimson & Gold Verified Wax Seal
    img = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Scalloped wax edge
    cx, cy = 32, 32
    for k in range(16):
        a = k * (2 * math.pi / 16)
        bx = cx + math.cos(a) * 23
        by = cy + math.sin(a) * 23
        d.ellipse([bx - 6, by - 6, bx + 6, by + 6], fill=P["crimson2"], outline=P["outline"])
    d.ellipse([8, 8, 56, 56], fill=P["crimson1"], outline=P["crimson2"], width=2)
    d.ellipse([13, 13, 51, 51], fill=P["crimson2"], outline=P["gold1"], width=2)
    d.ellipse([16, 16, 48, 48], fill=P["crimson1"])
    # Checkmark + gold lightning emblem
    d.line([(22, 33), (29, 40), (43, 24)], fill=P["gold3"], width=4)
    d.line([(22, 32), (29, 39), (43, 23)], fill=P["gold1"], width=2)
    img.save(os.path.join(UI_DIR, "seal.png"))
    print("Generated UI assets")


def generate_boss_fortuna():
    """
    128x128px per frame, 6 frames (768x128) — LORD FORTUNA, PHANTOM OF BLIND LUCK.
    0-1: Hovering idle (cape + roulette crown floating)
    2-3: Dark crimson-violet storm cast windup & strike
    4:   Hurt flash recoil (white-gold stagger)
    5:   Defeated cracking silhouette
    """
    sheet = Image.new("RGBA", (128 * 6, 128), (0, 0, 0, 0))
    c_cloak_dk = hex_rgba("#1f1130")
    c_cloak = hex_rgba("#381d52")
    c_cloak_hi = hex_rgba("#5a3080")
    c_trim = P["gold1"]
    c_trim_hi = P["gold3"]
    c_trim_dk = P["gold_dk"]
    c_crim = P["crimson1"]
    c_crim_hi = P["crimson_hi"]
    c_eye = hex_rgba("#ffe96b")
    c_eye_atk = hex_rgba("#ff4d6d")
    out = P["outline"]

    for f in range(6):
        img = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)

        hover = -3 if f == 1 else (2 if f == 2 else (-5 if f == 3 else (4 if f == 4 else 0)))
        dx = 6 if f == 4 else 0
        attacking = f in (2, 3)
        hurt = f == 4
        defeated = f == 5

        cx = 64 + dx
        cy = 58 + hover

        # Ground hovering shadow ellipse
        d.ellipse([30, 112, 98, 124], fill=(12, 6, 22, 130))

        # Floating Spinning Golden Roulette / Fate Halo behind Boss!
        halo_r = 44 if attacking else 40
        rot = f * 0.45
        d.ellipse([cx - halo_r, cy - halo_r - 6, cx + halo_r, cy + halo_r - 6], outline=c_trim_dk, width=4)
        d.ellipse([cx - halo_r + 2, cy - halo_r - 4, cx + halo_r - 2, cy + halo_r - 8], outline=c_crim_hi if attacking else c_trim, width=2)
        for k in range(8):
            a = rot + k * (math.pi / 4)
            sx = int(cx + math.cos(a) * halo_r)
            sy = int((cy - 6) + math.sin(a) * halo_r)
            col = c_crim_hi if (attacking and k % 2 == 0) else c_trim_hi
            d.rectangle([sx - 3, sy - 3, sx + 3, sy + 3], fill=col, outline=out)

        # Flowing tattered royal phantom cloak
        cloak_poly = [
            (cx - 26, cy - 12),
            (cx + 26, cy - 12),
            (cx + 42, cy + 44),
            (cx + 28, cy + 52 + (2 if f % 2 == 0 else -2)),
            (cx + 12, cy + 42),
            (cx, cy + 54 + (-2 if f % 2 == 0 else 2)),
            (cx - 14, cy + 42),
            (cx - 30, cy + 52 + (2 if f % 2 == 0 else -2)),
            (cx - 42, cy + 44),
        ]
        d.polygon(cloak_poly, fill=c_cloak_dk, outline=out)
        # Inner royal crimson lining & mantle folds
        d.polygon([
            (cx - 20, cy - 8), (cx + 20, cy - 8),
            (cx + 28, cy + 38), (cx, cy + 44), (cx - 28, cy + 38),
        ], fill=c_cloak, outline=out)
        d.polygon([
            (cx - 12, cy - 6), (cx + 12, cy - 6),
            (cx + 14, cy + 34), (cx, cy + 40), (cx - 14, cy + 34),
        ], fill=c_crim, outline=c_trim_dk)
        # Golden chest sigil (broken luck hourglass/diamond)
        d.polygon([(cx, cy + 2), (cx + 9, cy + 14), (cx, cy + 26), (cx - 9, cy + 14)], fill=c_trim, outline=out)
        d.polygon([(cx, cy + 6), (cx + 5, cy + 14), (cx, cy + 22), (cx - 5, cy + 14)], fill=c_eye_atk if attacking else c_trim_hi)

        # Armored Shoulder Pauldrons
        for side in (-1, 1):
            px0 = cx + side * 24
            d.ellipse([px0 - 12, cy - 16, px0 + 12, cy + 2], fill=c_cloak_hi, outline=out)
            d.arc([px0 - 12, cy - 16, px0 + 12, cy + 2], 180, 360, fill=c_trim, width=3)

        # Outstretched Spellcasting Hands + Arcane Orbs
        hand_y = cy - 12 if attacking else cy + 12
        hand_spread = 42 if attacking else 34
        for side in (-1, 1):
            hx = cx + side * hand_spread
            # Sleeve
            d.line([(cx + side * 20, cy - 4), (hx, hand_y)], fill=c_cloak_hi, width=7)
            d.ellipse([hx - 6, hand_y - 6, hx + 6, hand_y + 6], fill=P["marble2"], outline=out)
            # Energy orb in palms!
            orb_col = c_crim_hi if attacking else hex_rgba("#9c6bff")
            orb_r = 9 if f == 3 else (7 if f == 2 else 5)
            d.ellipse([hx - orb_r, hand_y - orb_r - 8, hx + orb_r, hand_y + orb_r - 8], fill=orb_col, outline=c_trim_hi if attacking else None)
            d.ellipse([hx - 3, hand_y - 11, hx + 3, hand_y - 5], fill=P["white"])

        # Deep Hood & Shadowed Phantom Face
        d.polygon([
            (cx, cy - 42),
            (cx + 22, cy - 26),
            (cx + 18, cy - 6),
            (cx - 18, cy - 6),
            (cx - 22, cy - 26),
        ], fill=c_cloak, outline=out)
        d.polygon([
            (cx, cy - 36),
            (cx + 15, cy - 24),
            (cx + 13, cy - 10),
            (cx - 13, cy - 10),
            (cx - 15, cy - 24),
        ], fill=hex_rgba("#12091c"), outline=c_cloak_hi)

        # Glowing Menacing Eyes
        eye_col = c_eye_atk if attacking else c_eye
        if not defeated:
            d.polygon([(cx - 10, cy - 20), (cx - 3, cy - 18), (cx - 6, cy - 15)], fill=eye_col)
            d.polygon([(cx + 10, cy - 20), (cx + 3, cy - 18), (cx + 6, cy - 15)], fill=eye_col)
            d.point([(cx - 6, cy - 18), (cx + 6, cy - 18)], fill=P["white"])
        else:
            # X eyes + golden cracks of defeat!
            d.line([(cx - 9, cy - 21), (cx - 4, cy - 16)], fill=P["white"], width=2)
            d.line([(cx - 4, cy - 21), (cx - 9, cy - 16)], fill=P["white"], width=2)
            d.line([(cx + 4, cy - 21), (cx + 9, cy - 16)], fill=P["white"], width=2)
            d.line([(cx + 9, cy - 21), (cx + 4, cy - 16)], fill=P["white"], width=2)
            for cr in [(cx - 18, cy - 12, cx + 10, cy + 28), (cx + 16, cy - 6, cx - 12, cy + 36), (cx - 24, cy + 16, cx + 22, cy + 10)]:
                d.line(cr, fill=P["gold3"], width=2)

        # Floating Golden Crown above hood
        d.polygon([
            (cx - 14, cy - 38), (cx - 16, cy - 48), (cx - 6, cy - 42),
            (cx, cy - 52), (cx + 6, cy - 42), (cx + 16, cy - 48), (cx + 14, cy - 38),
        ], fill=c_trim, outline=out)
        d.point([(cx, cy - 48), (cx - 12, cy - 44), (cx + 12, cy - 44)], fill=c_crim_hi)

        # Hurt frame white-hot flash tint (spritefx impact discipline!)
        if hurt:
            px = img.load()
            for y in range(128):
                for x in range(128):
                    r, g, b, a = px[x, y]
                    if a > 120:
                        px[x, y] = (
                            min(255, int(r * 0.35 + 255 * 0.65)),
                            min(255, int(g * 0.35 + 245 * 0.65)),
                            min(255, int(b * 0.35 + 210 * 0.65)),
                            a,
                        )

        sheet.paste(img, (f * 128, 0))

    sheet.save(os.path.join(SPRITES_DIR, "boss_fortuna.png"))
    print("Generated boss_fortuna.png")


def generate_staff_fp():
    """
    First-Person Magic Lightning Staff (96x128px per frame, 4 frames = 384x128).
    0: Idle held ready
    1: Charge pull-back (crystal flaring bright cyan-gold)
    2: Thrust cast release (blazing orb + electric corona!)
    3: Recoil recovery sparks
    """
    sheet = Image.new("RGBA", (96 * 4, 128), (0, 0, 0, 0))
    out = P["outline"]
    cloak = hex_rgba("#2b5c6e")
    cloak_hi = hex_rgba("#428094")

    for f in range(4):
        img = Image.new("RGBA", (96, 128), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)

        # Slight pose offsets per frame
        ox = [0, 8, -10, 4][f]
        oy = [0, 8, -14, 5][f]
        flare = [0, 1, 2, 1][f]

        # Diagonal hardwood staff shaft extending from bottom-right up-left toward crosshair!
        bx, by = 78 + ox, 126 + oy
        tx, ty = 34 + ox, 34 + oy
        d.line([(bx, by), (tx, ty)], fill=out, width=14)
        d.line([(bx, by), (tx, ty)], fill=P["wood1"], width=10)
        d.line([(bx - 2, by), (tx - 2, ty)], fill=P["wood3"], width=4)

        # Ornate brass conductor coils (Franklin's lightning rod motif!)
        for t_step in (0.28, 0.44, 0.72):
            rx = int(bx + (tx - bx) * t_step)
            ry = int(by + (ty - by) * t_step)
            d.ellipse([rx - 8, ry - 5, rx + 8, ry + 5], fill=P["gold1"], outline=out)
            d.line([(rx - 5, ry - 2), (rx + 5, ry - 2)], fill=P["gold3"], width=2)

        # Brass cradle prongs holding the Lightning Crystal Orb at staff tip
        d.arc([tx - 16, ty - 16, tx + 16, ty + 16], 35, 225, fill=out, width=7)
        d.arc([tx - 15, ty - 15, tx + 15, ty + 15], 35, 225, fill=P["gold1"], width=4)
        # Hanging mini golden key charm on the staff!
        d.line([(tx + 8, ty + 10), (tx + 14, ty + 20)], fill=P["gold2"], width=2)
        d.ellipse([tx + 11, ty + 18, tx + 17, ty + 24], fill=P["gold1"], outline=out)

        # Glowing Crystal Orb!
        orb_r = 12 + flare * 3
        if flare >= 1:
            d.ellipse([tx - orb_r - 8, ty - orb_r - 8, tx + orb_r + 8, ty + orb_r + 8], fill=(94, 230, 255, 110 if flare == 1 else 185))
        d.ellipse([tx - orb_r, ty - orb_r, tx + orb_r, ty + orb_r], fill=P["crt_c"], outline=out)
        d.ellipse([tx - orb_r + 3, ty - orb_r + 3, tx + orb_r - 3, ty + orb_r - 3], fill=P["gold3"] if flare == 2 else P["white"])
        d.ellipse([tx - 5, ty - 5, tx + 2, ty + 2], fill=P["white"])

        # Jagged pixel lightning arcs on charge/cast frames!
        if flare >= 1:
            bolts = [
                [(tx - 16, ty - 12), (tx - 24, ty - 4), (tx - 18, ty + 6)],
                [(tx + 14, ty - 16), (tx + 24, ty - 8), (tx + 18, ty + 2)],
                [(tx - 6, ty - 20), (tx + 4, ty - 28), (tx + 12, ty - 18)],
            ]
            for pts in bolts:
                d.line(pts, fill=P["white"] if flare == 2 else P["gold3"], width=2)

        # Wanderer's gloved right hand & teal cloak sleeve gripping bottom-right shaft
        hx, hy = 66 + ox, 98 + oy
        d.rounded_rectangle([hx - 4, hy + 8, hx + 28, 127], radius=6, fill=cloak, outline=out, width=2)
        d.line([(hx + 2, hy + 12), (hx + 22, hy + 12)], fill=P["gold1"], width=3)
        d.rounded_rectangle([hx - 12, hy - 10, hx + 12, hy + 14], radius=6, fill=P["wood2"], outline=out, width=2)
        for fy in (-6, 0, 6):
            d.rounded_rectangle([hx - 14, hy + fy - 2, hx - 2, hy + fy + 3], radius=2, fill=P["wood3"], outline=out)

        sheet.paste(img, (f * 96, 0))

    sheet.save(os.path.join(SPRITES_DIR, "staff_fp.png"))
    print("Generated staff_fp.png")


def generate_cutin_frames():
    """
    3 Multi-Angle 16-bit Cinematic Cut-In Insert Panels (160x90px each = 480x90):
      0: Low-angle Chest Clasp Close-Up (hand reaching for glowing lock!)
      1: Hero Eyes & Red Scarf Dramatic Reaction Cut-In
      2: Boss Lord Fortuna Low-Angle Eye Ignition Cut-In
    """
    sheet = Image.new("RGBA", (160 * 3, 90), (0, 0, 0, 0))
    out = P["outline"]

    # --- Frame 0: Dramatic Close-Up of Chest Lock + Hand + Escaping Gold Rays ---
    f0 = Image.new("RGBA", (160, 90), hex_rgba("#160e1f"))
    d = ImageDraw.Draw(f0)
    # Speed lines background
    for y in range(4, 88, 6):
        d.line([(0, y), (159, y)], fill=hex_rgba("#291a36"), width=1)
    # Giant angled chest lid & golden latch
    d.polygon([(38, 18), (148, 8), (156, 48), (44, 58)], fill=P["wood3"], outline=out)
    d.polygon([(44, 58), (156, 48), (156, 88), (48, 88)], fill=P["wood1"], outline=out)
    # Blazing light crack escaping between lid & base!
    d.line([(44, 58), (156, 48)], fill=P["gold3"], width=6)
    d.line([(44, 58), (156, 48)], fill=P["white"], width=2)
    # Radiant light shafts
    d.polygon([(70, 54), (92, 52), (55, 2), (24, 2)], fill=(255, 240, 150, 90))
    d.polygon([(110, 50), (132, 48), (150, 2), (120, 2)], fill=(255, 240, 150, 90))
    # Ornate golden clasp
    d.rounded_rectangle([86, 40, 114, 68], radius=4, fill=P["gold1"], outline=out, width=2)
    d.rectangle([97, 48, 103, 60], fill=out)
    # Wanderer's gloved hand reaching in from bottom-left!
    d.polygon([(0, 62), (48, 46), (62, 54), (56, 68), (0, 88)], fill=hex_rgba("#2b5c6e"), outline=out)
    d.rounded_rectangle([46, 42, 74, 60], radius=5, fill=hex_rgba("#f5cba7"), outline=out, width=2)
    sheet.paste(f0, (0, 0))

    # --- Frame 1: Hero Eyes / Scarf Dramatic Anime Cut-In ---
    f1 = Image.new("RGBA", (160, 90), hex_rgba("#172838"))
    d = ImageDraw.Draw(f1)
    for y in range(2, 88, 5):
        d.line([(0, y), (159, y)], fill=hex_rgba("#223e54"), width=2)
    # Hat shadow brim across top
    d.polygon([(0, 0), (159, 0), (159, 28), (0, 18)], fill=hex_rgba("#1c3d4a"), outline=out)
    d.line([(0, 18), (159, 28)], fill=P["gold1"], width=2)
    # Face band
    d.rectangle([20, 22, 140, 74], fill=hex_rgba("#f5cba7"), outline=out)
    # Determined crisp pixel eyes reflecting golden treasure light!
    for ex in (48, 100):
        d.rectangle([ex, 36, ex + 24, 56], fill=P["white"], outline=out, width=2)
        d.rectangle([ex + 6, 39, ex + 19, 54], fill=hex_rgba("#24171d"))
        d.rectangle([ex + 9, 42, ex + 15, 48], fill=P["gold1"])
        d.rectangle([ex + 15, 39, ex + 19, 43], fill=P["white"])
    # Flowing red scarf at bottom
    d.polygon([(0, 68), (159, 62), (159, 89), (0, 89)], fill=hex_rgba("#d94e3b"), outline=out)
    d.line([(0, 73), (159, 68)], fill=hex_rgba("#f57a5b"), width=3)
    sheet.paste(f1, (160, 0))

    # --- Frame 2: Boss Lord Fortuna Low-Angle Eye Ignition Cut-In ---
    f2 = Image.new("RGBA", (160, 90), hex_rgba("#140821"))
    d = ImageDraw.Draw(f2)
    for y in range(3, 88, 5):
        d.line([(0, y), (159, y)], fill=hex_rgba("#2b1240"), width=1)
    # Hood silhouette framing glowing eyes
    d.polygon([(0, 0), (159, 0), (140, 89), (20, 89)], fill=hex_rgba("#241038"), outline=out)
    d.polygon([(22, 16), (138, 16), (124, 84), (36, 84)], fill=hex_rgba("#0d0614"))
    # Golden crown rim at top
    d.polygon([(35, 16), (48, 2), (68, 14), (80, 0), (92, 14), (112, 2), (125, 16)], fill=P["gold1"], outline=out)
    # Blazing crimson-gold eyes with horizontal light flare!
    d.line([(10, 48), (150, 48)], fill=(255, 80, 110, 140), width=4)
    d.polygon([(40, 38), (72, 48), (52, 58)], fill=P["crimson_hi"], outline=P["gold3"])
    d.polygon([(120, 38), (88, 48), (108, 58)], fill=P["crimson_hi"], outline=P["gold3"])
    d.ellipse([52, 44, 62, 52], fill=P["white"])
    d.ellipse([98, 44, 108, 52], fill=P["white"])
    sheet.paste(f2, (320, 0))

    sheet.save(os.path.join(SPRITES_DIR, "cutin_frames.png"))
    print("Generated cutin_frames.png")


def generate_soul_heart():
    """
    Undertale-inspired Pixel SOUL Heart (32x32px x 4 frames = 128x32):
      0: Intact crimson pixel heart
      1: Cracked split heart (dramatic jagged split!)
      2: Heart shard A
      3: Heart shard B
    """
    sheet = Image.new("RGBA", (128, 32), (0, 0, 0, 0))
    heart_c = hex_rgba("#ff1e2d")
    heart_hi = hex_rgba("#ff7580")
    heart_dk = hex_rgba("#a80d1a")

    # 16x14 crisp pixel heart bitmap (scaled 2x cleanly into 32x32!)
    pattern = [
        "..xxxx....xxxx..",
        ".xxxxxx..xxxxxx.",
        "xxxxxxxxxxxxxxxx",
        "xxxxxxxxxxxxxxxx",
        "xxxxxxxxxxxxxxxx",
        "xxxxxxxxxxxxxxxx",
        ".xxxxxxxxxxxxxx.",
        "..xxxxxxxxxxxx..",
        "...xxxxxxxxxx...",
        "....xxxxxxxx....",
        ".....xxxxxx.....",
        "......xxxx......",
        ".......xx.......",
    ]

    # Frame 0: Intact
    f0 = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    d0 = ImageDraw.Draw(f0)
    for r, row in enumerate(pattern):
        for c, ch in enumerate(row):
            if ch == "x":
                col = heart_hi if (r in (1, 2) and c in (2, 3, 10, 11)) else (heart_dk if r >= 9 else heart_c)
                d0.rectangle([c * 2, 3 + r * 2, c * 2 + 1, 3 + r * 2 + 1], fill=col)
    sheet.paste(f0, (0, 0))

    # Frame 1: Split down the jagged center!
    f1 = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    d1 = ImageDraw.Draw(f1)
    for r, row in enumerate(pattern):
        split_col = 8 + (1 if r % 3 == 0 else (-1 if r % 3 == 1 else 0))
        for c, ch in enumerate(row):
            if ch == "x":
                shift = -2 if c < split_col else 2
                col = heart_c if r < 9 else heart_dk
                px0 = c * 2 + shift
                if 0 <= px0 <= 30:
                    d1.rectangle([px0, 3 + r * 2, px0 + 1, 3 + r * 2 + 1], fill=col)
    sheet.paste(f1, (32, 0))

    # Frame 2 & 3: Heart shards for shatter burst!
    f2 = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    ImageDraw.Draw(f2).polygon([(12, 10), (20, 13), (17, 22), (10, 18)], fill=heart_c, outline=heart_hi)
    sheet.paste(f2, (64, 0))

    f3 = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    ImageDraw.Draw(f3).polygon([(14, 11), (22, 16), (13, 21)], fill=heart_c, outline=heart_dk)
    sheet.paste(f3, (96, 0))

    sheet.save(os.path.join(SPRITES_DIR, "soul_heart.png"))
    print("Generated soul_heart.png")


if __name__ == "__main__":
    generate_tileset()
    generate_wanderer()
    generate_chests()
    generate_scrolls()
    generate_portal()
    generate_vfx()
    generate_props_anim()
    generate_ui()
    generate_boss_fortuna()
    generate_staff_fp()
    generate_cutin_frames()
    generate_soul_heart()
    print("ALL PIXEL ART ASSETS GENERATED SUCCESSFULLY!")
