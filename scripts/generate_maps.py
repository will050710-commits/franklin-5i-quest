"""
Generate 6 Tiled 1.10-compatible .tmj JSON maps for Unit 5I: Benjamin Franklin.
Each map uses all 7 specified layers:
  1. 01_Ground
  2. 02_Decor_Below
  3. 03_Collision (hidden tile layer, tile gid 32 marks blocked tiles)
  4. 04_Y_Sort_Props
  5. 05_Objects (PlayerSpawn, Chests with questionId, Portal)
  6. 06_Decor_Above (overhead canopies, roof peaks, hanging signs)
  7. 07_Lighting_VFX (object layer for warm lights, anim props, god rays)

Includes automated BFS reachability verification from PlayerSpawn to every Chest & Portal!
"""

import json
import os
import random
from collections import deque

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAPS_DIR = os.path.join(ROOT, "public", "assets", "maps")
os.makedirs(MAPS_DIR, exist_ok=True)

# Helper: Tiled GID = 0-based tile index + 1 (0 = empty)
def G(idx: int) -> int:
    return idx + 1


COLLIDE = G(31)


class MapBuilder:
    def __init__(self, width: int, height: int, name: str):
        self.w = width
        self.h = height
        self.name = name
        self.ground = [0] * (width * height)
        self.decor_below = [0] * (width * height)
        self.collision = [0] * (width * height)
        self.props = [0] * (width * height)
        self.decor_above = [0] * (width * height)
        self.objects = []
        self.lighting = []
        self._next_obj_id = 1

    def _in(self, x: int, y: int) -> bool:
        return 0 <= x < self.w and 0 <= y < self.h

    def set_tile(self, layer: list, x: int, y: int, gid: int):
        if self._in(x, y):
            layer[y * self.w + x] = gid

    def get_tile(self, layer: list, x: int, y: int) -> int:
        if not self._in(x, y):
            return COLLIDE
        return layer[y * self.w + x]

    def fill(self, layer: list, gid: int, x0=0, y0=0, x1=None, y1=None):
        x1 = self.w - 1 if x1 is None else x1
        y1 = self.h - 1 if y1 is None else y1
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.set_tile(layer, x, y, gid)

    def block(self, x: int, y: int):
        self.set_tile(self.collision, x, y, COLLIDE)

    def unblock(self, x: int, y: int):
        self.set_tile(self.collision, x, y, 0)

    def block_rect(self, x0: int, y0: int, x1: int, y1: int):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.block(x, y)

    def add_tree(self, tx: int, ty: int, style: str = "oak"):
        """Place 2x2 canopy + trunk anchored at trunk bottom tile (tx, ty)."""
        base_map = {"oak": 64, "blossom": 69, "autumn": 73}
        if style == "pine":
            self.set_tile(self.props, tx, ty, G(78))
            self.set_tile(self.decor_above, tx, ty - 1, G(77))
            self.block(tx, ty)
            return
        b = base_map[style]
        # Trunk at (tx, ty), canopy covers (tx-1..tx, ty-2..ty-1) or centered nicely
        self.set_tile(self.props, tx, ty, G(68))
        self.block(tx, ty)
        # Lower canopy row above trunk (decor_above so player walks smoothly behind)
        self.set_tile(self.decor_above, tx - 1, ty - 1, G(b + 2))
        self.set_tile(self.decor_above, tx, ty - 1, G(b + 3))
        self.set_tile(self.decor_above, tx - 1, ty - 2, G(b + 0))
        self.set_tile(self.decor_above, tx, ty - 2, G(b + 1))

    def add_lantern(self, x: int, y: int, color="#ffd478", radius=44):
        """Lantern base at (x, y), head at (x, y-1), plus warm light anchor."""
        self.set_tile(self.props, x, y, G(81))
        self.set_tile(self.decor_above, x, y - 1, G(80))
        self.block(x, y)
        self.add_light("LanternLight", x * 16 + 8, (y - 1) * 16 + 7, {
            "color": color,
            "radius": radius,
            "flicker": True,
        })

    def add_statue(self, x: int, y: int, label: str):
        self.set_tile(self.props, x, y, G(57))
        self.set_tile(self.decor_above, x, y - 1, G(56))
        self.block(x, y)
        self.add_light("LanternLight", x * 16 + 8, y * 16, {
            "color": "#fff2c2",
            "radius": 28,
            "flicker": False,
            "label": label,
        })

    def add_obj(self, name: str, obj_type: str, px: float, py: float, props: dict = None):
        props_list = []
        if props:
            for k, v in props.items():
                ptype = "bool" if isinstance(v, bool) else ("int" if isinstance(v, int) else ("float" if isinstance(v, float) else "string"))
                props_list.append({"name": k, "type": ptype, "value": v})
        obj = {
            "id": self._next_obj_id,
            "name": name,
            "type": obj_type,
            "x": px,
            "y": py,
            "width": 16,
            "height": 16,
            "point": True,
            "rotation": 0,
            "visible": True,
            "properties": props_list,
        }
        self._next_obj_id += 1
        self.objects.append(obj)

    def add_light(self, name: str, px: float, py: float, props: dict = None):
        props_list = []
        if props:
            for k, v in props.items():
                ptype = "bool" if isinstance(v, bool) else ("int" if isinstance(v, int) else ("float" if isinstance(v, float) else "string"))
                props_list.append({"name": k, "type": ptype, "value": v})
        obj = {
            "id": self._next_obj_id,
            "name": name,
            "type": name,
            "x": px,
            "y": py,
            "width": 16,
            "height": 16,
            "point": True,
            "rotation": 0,
            "visible": True,
            "properties": props_list,
        }
        self._next_obj_id += 1
        self.lighting.append(obj)

    def verify_reachability(self):
        spawn = next(o for o in self.objects if o["type"] == "PlayerSpawn")
        sx, sy = int(spawn["x"] // 16), int(spawn["y"] // 16)
        assert self.get_tile(self.collision, sx, sy) == 0, f"{self.name}: Spawn ({sx},{sy}) is blocked!"

        visited = {(sx, sy)}
        q = deque([(sx, sy)])
        while q:
            cx, cy = q.popleft()
            for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
                nx, ny = cx + dx, cy + dy
                if self._in(nx, ny) and (nx, ny) not in visited and self.get_tile(self.collision, nx, ny) == 0:
                    visited.add((nx, ny))
                    q.append((nx, ny))

        for o in self.objects:
            if o["type"] in ("Chest", "Portal"):
                ox, oy = int(o["x"] // 16), int(o["y"] // 16)
                # Chest tile itself shouldn't be blocked, or at least adjacent tile must be reachable
                adj_reachable = any((ox + dx, oy + dy) in visited for dx, dy in [(0, 0), (-1, 0), (1, 0), (0, -1), (0, 1)])
                assert adj_reachable, f"{self.name}: Object {o['name']} at ({ox},{oy}) is NOT reachable!"
                assert self.get_tile(self.collision, ox, oy) == 0, f"{self.name}: Object {o['name']} overlaps collision!"
        print(f"  [BFS OK] {self.name}: {len(visited)} walkable tiles, all objects reachable.")

    def save(self, filename: str):
        self.verify_reachability()
        tmj = {
            "compressionlevel": -1,
            "height": self.h,
            "infinite": False,
            "layers": [
                {"data": self.ground, "height": self.h, "id": 1, "name": "01_Ground", "opacity": 1, "type": "tilelayer", "visible": True, "width": self.w, "x": 0, "y": 0},
                {"data": self.decor_below, "height": self.h, "id": 2, "name": "02_Decor_Below", "opacity": 1, "type": "tilelayer", "visible": True, "width": self.w, "x": 0, "y": 0},
                {"data": self.collision, "height": self.h, "id": 3, "name": "03_Collision", "opacity": 0.4, "type": "tilelayer", "visible": False, "width": self.w, "x": 0, "y": 0},
                {"data": self.props, "height": self.h, "id": 4, "name": "04_Y_Sort_Props", "opacity": 1, "type": "tilelayer", "visible": True, "width": self.w, "x": 0, "y": 0},
                {"draworder": "topdown", "id": 5, "name": "05_Objects", "objects": self.objects, "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
                {"data": self.decor_above, "height": self.h, "id": 6, "name": "06_Decor_Above", "opacity": 1, "type": "tilelayer", "visible": True, "width": self.w, "x": 0, "y": 0},
                {"draworder": "topdown", "id": 7, "name": "07_Lighting_VFX", "objects": self.lighting, "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
            ],
            "nextlayerid": 8,
            "nextobjectid": self._next_obj_id,
            "orientation": "orthogonal",
            "renderorder": "right-down",
            "tiledversion": "1.10.2",
            "tileheight": 16,
            "tilesets": [
                {
                    "columns": 16,
                    "firstgid": 1,
                    "image": "../tilesets/world_tileset.png",
                    "imageheight": 256,
                    "imagewidth": 256,
                    "margin": 0,
                    "name": "world_tileset",
                    "spacing": 0,
                    "tilecount": 256,
                    "tileheight": 16,
                    "tilewidth": 16,
                }
            ],
            "tilewidth": 16,
            "type": "map",
            "version": "1.10",
            "width": self.w,
        }
        out_path = os.path.join(MAPS_DIR, filename)
        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(tmj, f, separators=(",", ":"))
        print(f"Saved {filename} ({self.w}x{self.h})")


def build_map1():
    """Map 1: Ex. 1 — Hall of Legends (24x16, 3 chests)"""
    m = MapBuilder(24, 16, "Map 1: Hall of Legends")
    rng = random.Random(101)
    # Lush garden border + ancient sandstone plaza interior
    for y in range(16):
        for x in range(24):
            if 2 <= x <= 21 and 2 <= y <= 13:
                m.set_tile(m.ground, x, y, G(8 if rng.random() < 0.2 else 7))
            else:
                m.set_tile(m.ground, x, y, G(1 if rng.random() < 0.25 else 0))

    # Border trim & central ceremonial mosaic
    for x in range(2, 22):
        m.set_tile(m.ground, x, 2, G(10))
        m.set_tile(m.ground, x, 13, G(10))
    for y in range(2, 14):
        m.set_tile(m.ground, 2, y, G(10))
        m.set_tile(m.ground, 21, y, G(10))

    # Red ceremonial carpet & central mosaic crest
    for y in range(4, 13):
        m.set_tile(m.decor_below, 11, y, G(27))
        m.set_tile(m.decor_below, 12, y, G(27))
    for x in range(5, 19):
        m.set_tile(m.decor_below, x, 8, G(27))
    for y in range(7, 10):
        for x in range(10, 14):
            m.set_tile(m.ground, x, y, G(9))

    # Fallen pink blossom petals scattered softly
    for px, py in [(4, 5), (6, 11), (18, 5), (19, 11), (8, 4), (15, 12), (9, 11)]:
        m.set_tile(m.decor_below, px, py, G(29))

    # Perimeter balustrade walls & collision
    for x in range(24):
        m.block(x, 0)
        m.block(x, 15)
    for y in range(16):
        m.block(0, y)
        m.block(23, y)

    for x in range(3, 21):
        if x not in (11, 12):
            m.set_tile(m.props, x, 2, G(52 if x % 4 == 3 else 51))
            m.block(x, 2)
    for x in range(3, 21):
        if x not in (11, 12):
            m.set_tile(m.props, x, 13, G(52 if x % 4 == 3 else 51))
            m.block(x, 13)

    # 3 Legend Statues overlooking their chests!
    m.add_statue(5, 4, "Trịnh Công Sơn")
    m.add_statue(18, 4, "Hưng Đạo Vương")
    m.add_statue(11, 4, "Benjamin Franklin")
    m.add_statue(12, 4, "Founding Father")

    # Blossom trees framing the courtyard (Vietnam <-> World harmony)
    for tx, ty in [(2, 3), (22, 3), (2, 13), (22, 13), (1, 8), (22, 8)]:
        m.add_tree(tx, ty, "blossom")

    # Warm courtyard lanterns
    for lx, ly in [(8, 4), (15, 4), (8, 12), (15, 12), (4, 10), (19, 10)]:
        m.add_lantern(lx, ly)

    # Planters
    for px, py in [(4, 6), (19, 6), (6, 12), (17, 12)]:
        m.set_tile(m.props, px, py, G(120))
        m.block(px, py)

    # PlayerSpawn, 3 Chests, Portal (symmetrically centered on the 2-tile royal carpet!)
    m.add_obj("PlayerSpawn", "PlayerSpawn", 12 * 16, 12 * 16 + 8)
    m.add_obj("Chest_m1_q1", "Chest", 5 * 16 + 8, 7 * 16 + 8, {"questionId": "m1_q1", "isGrand": False})
    m.add_obj("Chest_m1_q2", "Chest", 18 * 16 + 8, 7 * 16 + 8, {"questionId": "m1_q2", "isGrand": False})
    m.add_obj("Chest_m1_q3", "Chest", 12 * 16, 6 * 16 + 8, {"questionId": "m1_q3", "isGrand": False})
    m.add_obj("Portal", "Portal", 12 * 16, 2 * 16 + 8, {"targetMap": 2})

    m.save("map1.tmj")


def build_map2():
    """Map 2: Ex. 2 — Colonial Printing Quarter (28x18, 5 chests)"""
    m = MapBuilder(28, 18, "Map 2: Colonial Printing Quarter")
    rng = random.Random(202)

    # Cobblestone main street + brick sidewalks + harbor water at south
    for y in range(18):
        for x in range(28):
            if y >= 15:
                m.set_tile(m.ground, x, y, G(22 if (x + y) % 2 == 0 else 23))
                m.block(x, y)
            elif y == 14:
                m.set_tile(m.ground, x, y, G(25))
                m.block(x, y)
            elif y == 13:
                m.set_tile(m.ground, x, y, G(24))
            elif y in (5, 6, 11, 12):
                m.set_tile(m.ground, x, y, G(18))
            else:
                m.set_tile(m.ground, x, y, G(17 if rng.random() < 0.28 else 16))

    # Perimeter collision
    for y in range(18):
        m.block(0, y)
        m.block(27, y)
    for x in range(28):
        m.block(x, 0)

    # Wooden pier jutting out into harbor (walkable dock!)
    for y in range(13, 17):
        for x in range(18, 23):
            m.set_tile(m.ground, x, y, G(20))
            m.unblock(x, y)
    for x in range(18, 23):
        m.set_tile(m.ground, x, 17, G(21))
        m.block(x, 17)
    # Mooring bollards & colonial boat on harbor water
    m.set_tile(m.props, 18, 16, G(86))
    m.block(18, 16)
    m.set_tile(m.props, 22, 16, G(86))
    m.block(22, 16)
    m.set_tile(m.props, 10, 16, G(87))
    m.set_tile(m.props, 11, 16, G(88))

    # Row of Colonial Buildings along North (y=1..4)
    # 1) Franklin's Timber Printing Shop (x=2..9)
    for x in range(2, 10):
        m.set_tile(m.decor_above, x, 1, G(40))
        m.set_tile(m.decor_above, x, 2, G(41))
        m.set_tile(m.props, x, 3, G(36 if x in (3, 7, 8) else 35))
        m.set_tile(m.props, x, 4, G(37 if x == 5 else (36 if x in (3, 8) else 35)))
        m.block(x, 1)
        m.block(x, 2)
        m.block(x, 3)
        m.block(x, 4)
    m.set_tile(m.decor_above, 6, 4, G(62))  # Hanging printing sign!
    m.set_tile(m.decor_below, 5, 5, G(123))  # Welcome mat

    # 2) Brick Townhouse & Gazette Office (x=12..18)
    for x in range(12, 19):
        m.set_tile(m.decor_above, x, 1, G(38))
        m.set_tile(m.decor_above, x, 2, G(39))
        m.set_tile(m.props, x, 3, G(33 if x % 2 == 1 else 32))
        m.set_tile(m.props, x, 4, G(34 if x == 15 else (33 if x in (13, 17) else 32)))
        m.block(x, 1)
        m.block(x, 2)
        m.block(x, 3)
        m.block(x, 4)

    # 3) Poor Richard's Bookshop (x=20..25)
    for x in range(20, 26):
        m.set_tile(m.decor_above, x, 1, G(40))
        m.set_tile(m.decor_above, x, 2, G(41))
        m.set_tile(m.props, x, 3, G(36 if x in (21, 24) else 35))
        m.set_tile(m.props, x, 4, G(37 if x == 22 else 35))
        m.block(x, 1)
        m.block(x, 2)
        m.block(x, 3)
        m.block(x, 4)
    # Almanack stall outside bookshop
    m.set_tile(m.props, 24, 5, G(63))
    m.block(24, 5)

    # Crates, barrels, noticeboard, trees
    for cx, cy in [(2, 5), (3, 5), (9, 5), (12, 12), (17, 13)]:
        m.set_tile(m.props, cx, cy, G(84))
        m.block(cx, cy)
    for bx, by in [(13, 12), (23, 13), (24, 13), (2, 12)]:
        m.set_tile(m.props, bx, by, G(85))
        m.block(bx, by)
    m.set_tile(m.props, 11, 5, G(95))
    m.block(11, 5)
    m.add_tree(2, 11, "oak")
    m.add_tree(26, 9, "oak")

    # Warm flickering colonial street lamps
    for lx, ly in [(6, 6), (14, 6), (21, 6), (7, 12), (16, 12), (22, 14)]:
        m.add_lantern(lx, ly, color="#ffcb66", radius=48)

    # Warm window light pools
    for wx in (3, 8, 13, 17, 21, 24):
        m.add_light("LanternLight", wx * 16 + 8, 4 * 16 + 8, {"color": "#ffdd88", "radius": 28, "flicker": True})

    # Spawn, 5 Timeline Chests (1716, 1729, 1733, 1752, 1790), Portal
    m.add_obj("PlayerSpawn", "PlayerSpawn", 3 * 16 + 8, 9 * 16 + 8)
    m.add_obj("Chest_m2_q1", "Chest", 5 * 16 + 8, 7 * 16 + 8, {"questionId": "m2_q1", "isGrand": False})
    m.add_obj("Chest_m2_q2", "Chest", 10 * 16 + 8, 8 * 16 + 8, {"questionId": "m2_q2", "isGrand": False})
    m.add_obj("Chest_m2_q3", "Chest", 22 * 16 + 8, 7 * 16 + 8, {"questionId": "m2_q3", "isGrand": False})
    m.add_obj("Chest_m2_q4", "Chest", 10 * 16 + 8, 12 * 16 + 8, {"questionId": "m2_q4", "isGrand": False})
    m.add_obj("Chest_m2_q5", "Chest", 20 * 16 + 8, 15 * 16 + 8, {"questionId": "m2_q5", "isGrand": False})
    m.add_obj("Portal", "Portal", 25 * 16 + 8, 11 * 16 + 8, {"targetMap": 3})

    m.save("map2.tmj")


def build_map3():
    """Map 3: Ex. 3 — Pennsylvania Civic Park (28x18, 8 chests)"""
    m = MapBuilder(28, 18, "Map 3: Pennsylvania Civic Park")
    rng = random.Random(303)

    # Lush park grass base
    for y in range(18):
        for x in range(28):
            r = rng.random()
            m.set_tile(m.ground, x, y, G(1 if r < 0.14 else (2 if r < 0.24 else 0)))

    # Stone walkways forming a grand cross & central circular plaza around fountain
    for x in range(2, 26):
        m.set_tile(m.ground, x, 9, G(19))
        m.set_tile(m.ground, x, 10, G(19))
    for y in range(4, 16):
        m.set_tile(m.ground, 13, y, G(19))
        m.set_tile(m.ground, 14, y, G(19))
    for y in range(7, 13):
        for x in range(11, 17):
            m.set_tile(m.ground, x, y, G(18))

    # Fallen autumn leaves decor
    for lx, ly in [(4, 8), (7, 12), (9, 6), (19, 7), (22, 13), (17, 14), (6, 15), (24, 8), (11, 13)]:
        m.set_tile(m.decor_below, lx, ly, G(30))

    # Perimeter hedges / collision
    for x in range(28):
        m.block(x, 0)
        m.block(x, 17)
        if 1 <= x <= 26:
            m.set_tile(m.props, x, 17, G(121))
    for y in range(18):
        m.block(0, y)
        m.block(27, y)
        if 1 <= y <= 16:
            m.set_tile(m.props, 0, y, G(121))
            m.set_tile(m.props, 27, y, G(121))

    # Historic Pennsylvania Hospital Facade (NW: x=2..9, y=1..4)
    for x in range(2, 10):
        m.set_tile(m.decor_above, x, 1, G(40))
        m.set_tile(m.decor_above, x, 2, G(41))
        m.set_tile(m.props, x, 3, G(43 if x in (5, 6) else (33 if x in (3, 8) else 42)))
        m.set_tile(m.props, x, 4, G(44 if x in (5, 6) else 42))
        for ry in range(1, 5):
            m.block(x, ry)

    # Colonial Fire-Bell Tower (NE: x=21..24, y=1..5)
    m.set_tile(m.decor_above, 22, 1, G(47))
    m.set_tile(m.decor_above, 23, 1, G(47))
    m.set_tile(m.decor_above, 22, 2, G(46))  # Brass bell!
    m.set_tile(m.decor_above, 23, 2, G(46))
    for y in range(3, 5):
        for x in range(21, 25):
            m.set_tile(m.props, x, y, G(45 if x in (22, 23) else 33))
            m.block(x, y)
    m.block_rect(21, 1, 24, 2)

    # Central Animated Fountain (13..14, 9..10)
    m.set_tile(m.props, 13, 9, G(89))
    m.set_tile(m.props, 14, 9, G(90))
    m.set_tile(m.props, 13, 10, G(91))
    m.set_tile(m.props, 14, 10, G(92))
    m.block_rect(13, 9, 14, 10)
    m.add_light("AnimFountain", 14 * 16, 10 * 16, {"anim": "fountain"})

    # Park benches & noticeboard
    for bx, by in [(9, 8), (17, 8), (9, 12), (17, 12)]:
        m.set_tile(m.props, bx, by, G(82))
        m.set_tile(m.props, bx + 1, by, G(83))
        m.block(bx, by)
        m.block(bx + 1, by)
    m.set_tile(m.props, 11, 5, G(95))
    m.block(11, 5)

    # Autumn & Oak trees creating cozy park groves
    for tx, ty, st in [
        (3, 15, "autumn"), (8, 16, "oak"), (19, 16, "autumn"),
        (25, 15, "autumn"), (25, 7, "oak"), (17, 4, "autumn"), (11, 3, "oak"),
    ]:
        m.add_tree(tx, ty, st)

    # Park lanterns
    for lx, ly in [(11, 7), (16, 7), (11, 12), (16, 12), (4, 9), (23, 9)]:
        m.add_lantern(lx, ly, color="#ffda82", radius=42)

    # Spawn + 8 Collocation Chests nicely distributed across all 4 park quadrants + Portal
    m.add_obj("PlayerSpawn", "PlayerSpawn", 13 * 16 + 8, 15 * 16 + 8)
    chests = [
        ("m3_q1", 5, 6),    # In front of hospital / NW
        ("m3_q2", 3, 11),   # West grove
        ("m3_q3", 6, 13),   # SW lawn (clear of oak canopy)
        ("m3_q4", 9, 6),    # Near noticeboard / north plaza (clear of lantern)
        ("m3_q5", 18, 6),   # NE plaza (clear of lantern)
        ("m3_q6", 22, 6),   # Near Fire-Bell Tower
        ("m3_q7", 24, 11),  # East lawn
        ("m3_q8", 21, 13),  # SE autumn grove (clear of canopy)
    ]
    for qid, cx, cy in chests:
        m.add_obj(f"Chest_{qid}", "Chest", cx * 16 + 8, cy * 16 + 8, {"questionId": qid, "isGrand": False})

    m.add_obj("Portal", "Portal", 14 * 16 + 8, 3 * 16 + 8, {"targetMap": 4})
    m.save("map3.tmj")


def build_map4():
    """Map 4: Ex. 4 — Stormy Meadow Hill 1752 (24x16, 4 chests)"""
    m = MapBuilder(24, 16, "Map 4: Stormy Meadow Hill")
    rng = random.Random(404)

    # Dark moody windswept meadow
    for y in range(16):
        for x in range(24):
            m.set_tile(m.ground, x, y, G(4 if rng.random() < 0.35 else 3))

    # Winding muddy dirt hill trail
    path_tiles = [
        (3, 12), (4, 12), (5, 12), (6, 12), (7, 12), (7, 11), (7, 10), (8, 10),
        (9, 10), (10, 10), (11, 10), (12, 10), (12, 9), (12, 8), (12, 7), (13, 7),
        (14, 7), (15, 7), (16, 7), (17, 7), (17, 6), (17, 5), (18, 5), (19, 5),
        (8, 9), (8, 8), (8, 7), (8, 6), (7, 6), (6, 6), (5, 6),
    ]
    for px, py in path_tiles:
        m.set_tile(m.ground, px, py, G(5))

    # Rain puddles & swaying storm grass clusters
    for px, py in [(6, 11), (10, 11), (14, 9), (16, 12), (11, 5), (4, 8)]:
        m.set_tile(m.decor_below, px, py, G(28))
    for gx, gy in [(3, 9), (9, 13), (15, 10), (20, 11), (19, 8), (13, 4), (10, 6)]:
        m.set_tile(m.decor_below, gx, gy, G(122))

    # Perimeter cliff / pine border
    for x in range(24):
        m.block(x, 0)
        m.block(x, 15)
        m.set_tile(m.ground, x, 15, G(13))
    for y in range(16):
        m.block(0, y)
        m.block(23, y)

    # Wooden Storm Shed where Franklin sheltered (NW: x=3..7, y=2..4)
    for x in range(3, 8):
        m.set_tile(m.decor_above, x, 2, G(50))
        m.set_tile(m.props, x, 3, G(48))
        m.set_tile(m.props, x, 4, G(49 if x == 5 else 48))
        m.block(x, 2)
        m.block(x, 3)
        m.block(x, 4)
    # Warm lantern glow peeking out of the shed doorway!
    m.add_light("LanternLight", 5 * 16 + 8, 4 * 16 + 8, {"color": "#ffcf6e", "radius": 44, "flicker": True})

    # Wooden hillside fence
    for fx in range(9, 15):
        m.set_tile(m.props, fx, 3, G(53))
        m.block(fx, 3)
    m.set_tile(m.props, 15, 3, G(54))
    m.block(15, 3)

    # Storm-bent pine trees & boulders
    for tx, ty in [(1, 3), (2, 14), (21, 3), (22, 6), (22, 13), (1, 11), (18, 13), (11, 2)]:
        m.add_tree(tx, ty, "pine")
    for rx, ry in [(10, 12), (16, 9), (20, 9), (4, 14), (14, 13)]:
        m.set_tile(m.props, rx, ry, G(93))
        m.block(rx, ry)

    # Franklin's Kite + Cord + Key standing heroically near hilltop!
    m.set_tile(m.props, 16, 4, G(94))
    m.block(16, 4)
    m.add_light("LanternLight", 16 * 16 + 8, 4 * 16 + 8, {"color": "#8be4ff", "radius": 34, "flicker": True})

    # Spawn, 4 Chests (3 quiz + 1 Speaking Bonus), Portal
    m.add_obj("PlayerSpawn", "PlayerSpawn", 4 * 16 + 8, 12 * 16 + 8)
    m.add_obj("Chest_m4_q1", "Chest", 5 * 16 + 8, 6 * 16 + 8, {"questionId": "m4_q1", "isGrand": False})
    m.add_obj("Chest_m4_q2", "Chest", 12 * 16 + 8, 8 * 16 + 8, {"questionId": "m4_q2", "isGrand": False})
    m.add_obj("Chest_m4_q3", "Chest", 14 * 16 + 8, 11 * 16 + 8, {"questionId": "m4_q3", "isGrand": False})
    m.add_obj("Chest_m4_q4", "Chest", 18 * 16 + 8, 6 * 16 + 8, {"questionId": "m4_q4", "isGrand": False})
    m.add_obj("Portal", "Portal", 20 * 16 + 8, 4 * 16 + 8, {"targetMap": 5})

    m.save("map4.tmj")


def build_map5():
    """Map 5: Ex. 5 — NASA Archive Lab (28x18, 6 chests)"""
    m = MapBuilder(28, 18, "Map 5: NASA Archive Lab")

    # Modern pixel lab floor + central walkway + hazard safety stripes
    for y in range(18):
        for x in range(28):
            m.set_tile(m.ground, x, y, G(96))
    for x in range(2, 26):
        m.set_tile(m.ground, x, 9, G(97))
        m.set_tile(m.ground, x, 10, G(97))
    for y in range(4, 16):
        m.set_tile(m.ground, 13, y, G(97))
        m.set_tile(m.ground, 14, y, G(97))
    # NASA floor emblem in center
    m.set_tile(m.ground, 13, 9, G(118))
    m.set_tile(m.ground, 14, 10, G(118))
    # Hazard zone stripes around Wind Tunnel chamber (NE)
    for x in range(18, 26):
        m.set_tile(m.decor_below, x, 6, G(98))
    for x in range(4, 12):
        m.set_tile(m.decor_below, x, 8, G(119))

    # Metallic Lab Walls around perimeter
    for x in range(28):
        m.set_tile(m.props, x, 0, G(99))
        m.set_tile(m.props, x, 1, G(101 if x in (5, 6, 7, 13, 14) else 99))
        m.set_tile(m.props, x, 2, G(100))
        m.block(x, 0)
        m.block(x, 1)
        m.block(x, 2)
        m.set_tile(m.props, x, 17, G(99))
        m.block(x, 17)
    for y in range(18):
        m.set_tile(m.props, 0, y, G(99))
        m.set_tile(m.props, 27, y, G(99))
        m.block(0, y)
        m.block(27, y)

    # Wind Tunnel Aerodynamics Test Chamber (NE: x=18..25, y=3..5)
    for x in range(18, 24):
        m.set_tile(m.props, x, 3, G(110))
        m.set_tile(m.props, x, 4, G(111))  # Glass test observation window
        m.block(x, 3)
        m.block(x, 4)
    # Spinning Wind Tunnel Fan (24..25, 3..4)
    m.set_tile(m.props, 24, 3, G(112))
    m.set_tile(m.props, 25, 3, G(113))
    m.set_tile(m.props, 24, 4, G(114))
    m.set_tile(m.props, 25, 4, G(115))
    m.block_rect(24, 3, 25, 4)
    m.add_light("AnimWindFan", 25 * 16, 4 * 16, {"anim": "wind_fan"})

    # Flickering CRT Computer Consoles & Server Racks (NW & SW)
    for sx in (2, 3, 10, 11):
        m.set_tile(m.props, sx, 3, G(104))
        m.set_tile(m.props, sx, 4, G(105))
        m.block(sx, 3)
        m.block(sx, 4)
    for cx, cy in [(5, 4), (8, 4), (4, 13), (8, 13), (19, 13)]:
        m.set_tile(m.props, cx, cy, G(102))
        m.set_tile(m.props, cx + 1, cy, G(103))
        m.block(cx, cy)
        m.block(cx + 1, cy)
        m.add_light("LanternLight", (cx + 1) * 16, cy * 16 + 4, {"color": "#5ef2ff", "radius": 38, "flicker": True})

    # Kite Blueprint Drafting Tables (West & East research bays)
    for bx, by in [(3, 7), (18, 8), (22, 13)]:
        m.set_tile(m.props, bx, by, G(106))
        m.set_tile(m.props, bx + 1, by, G(107))
        m.block(bx, by)
        m.block(bx + 1, by)

    # Franklin Historical Document Archive Cases
    for ax in (15, 16):
        m.set_tile(m.props, ax, 3, G(108))
        m.set_tile(m.props, ax, 4, G(109))
        m.block(ax, 3)
        m.block(ax, 4)

    # Lab chairs & potted plants
    for lx, ly in [(5, 5), (9, 5), (4, 14), (20, 14)]:
        m.set_tile(m.props, lx, ly, G(116))
        m.block(lx, ly)
    for px, py in [(2, 15), (25, 15), (12, 3), (17, 3)]:
        m.set_tile(m.props, px, py, G(117))
        m.block(px, py)

    # Spawn + 6 NASA True/False Chests + Portal
    m.add_obj("PlayerSpawn", "PlayerSpawn", 13 * 16 + 8, 15 * 16 + 8)
    chests = [
        ("m5_q1", 7, 6),    # NW CRT bay
        ("m5_q2", 5, 11),   # SW console desk
        ("m5_q3", 10, 15),  # South-West archive
        ("m5_q4", 16, 6),   # Franklin archive showcase
        ("m5_q5", 22, 7),   # Wind tunnel observation deck
        ("m5_q6", 22, 11),  # SE Blueprint station
    ]
    for qid, cx, cy in chests:
        m.add_obj(f"Chest_{qid}", "Chest", cx * 16 + 8, cy * 16 + 8, {"questionId": qid, "isGrand": False})

    m.add_obj("Portal", "Portal", 14 * 16 + 8, 4 * 16 + 8, {"targetMap": 6})
    m.save("map5.tmj")


def build_map6():
    """Map 6: Ex. 6 — Summit of Wisdom (20x14, 1 Grand Chest)"""
    m = MapBuilder(20, 14, "Map 6: Summit of Wisdom")
    rng = random.Random(606)

    # Golden Sunset Sky backdrop at top (y=0..2), cliff edge & sunlit stone summit plateau
    for y in range(14):
        for x in range(20):
            if y < 2:
                m.set_tile(m.ground, x, y, G(15 if y == 1 else 14))
                m.block(x, y)
            elif y == 2:
                m.set_tile(m.ground, x, y, G(125))
                m.block(x, y)
            elif y == 13:
                m.set_tile(m.ground, x, y, G(13))
                m.block(x, y)
            elif x <= 1 or x >= 18:
                m.set_tile(m.ground, x, y, G(14 if y < 5 else 126))
                m.block(x, y)
            elif 4 <= x <= 15 and 3 <= y <= 11:
                m.set_tile(m.ground, x, y, G(12 if (x in (4, 15) or y in (3, 11)) else 11))
            else:
                m.set_tile(m.ground, x, y, G(6))

    # Ceremonial Stone Altar Platform at pinnacle (x=8..11, y=4..6)
    for y in range(4, 7):
        for x in range(8, 12):
            m.set_tile(m.ground, x, y, G(61))

    # Red & Gold Ceremonial Carpet + Staircase leading up to Grand Chest
    for y in range(7, 12):
        m.set_tile(m.decor_below, 9, y, G(27))
        m.set_tile(m.decor_below, 10, y, G(27))
    m.set_tile(m.decor_below, 9, 7, G(26))
    m.set_tile(m.decor_below, 10, 7, G(26))

    # Ancient Stone Pillars flanking the summit
    for px, py in [(6, 5), (13, 5), (6, 9), (13, 9)]:
        m.set_tile(m.props, px, py, G(59))
        m.set_tile(m.decor_above, px, py - 1, G(58))
        m.block(px, py)

    # Glowing Stone Braziers with flickering firelight
    for bx, by in [(7, 7), (12, 7), (7, 11), (12, 11)]:
        m.set_tile(m.props, bx, by, G(60))
        m.block(bx, by)
        m.add_light("LanternLight", bx * 16 + 8, by * 16 + 4, {"color": "#ffb347", "radius": 46, "flicker": True})

    # Mossy sunset boulders & autumn summit trees at edges
    for rx, ry in [(3, 4), (16, 4), (3, 11), (16, 11)]:
        m.set_tile(m.props, rx, ry, G(93))
        m.block(rx, ry)
    m.add_tree(3, 8, "autumn")
    m.add_tree(17, 8, "autumn")

    # Vertical Golden God-Ray descending onto the Grand Chest!
    m.add_light("GodRay", 10 * 16, 5 * 16 + 8, {"color": "#ffe88c", "radius": 72, "flicker": False})

    # Spawn, 1 Grand Chest, Victory Portal (perfectly centered on summit axis)
    m.add_obj("PlayerSpawn", "PlayerSpawn", 10 * 16, 11 * 16 + 8)
    m.add_obj("GrandChest_m6_q1", "Chest", 10 * 16, 5 * 16 + 8, {"questionId": "m6_q1", "isGrand": True})
    m.add_obj("Portal", "Portal", 10 * 16, 3 * 16 + 8, {"targetMap": 0})

    m.save("map6.tmj")


if __name__ == "__main__":
    build_map1()
    build_map2()
    build_map3()
    build_map4()
    build_map5()
    build_map6()
    print("ALL 6 TILED MAPS GENERATED & VERIFIED!")
