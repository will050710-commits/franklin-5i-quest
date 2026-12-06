# Unit 5I: Benjamin Franklin — Pixel Adventure Minigame

Top-down 2D Pixel Adventure + Educational Quiz + Cinematic Cutscene minigame built for **Tiếng Anh 11 (*Friends Global*) — Unit 5I: Culture (Page 70)**.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in Chrome or Edge.

## Offline Backup Mode (For School Projector / USB)

1. Run `npm run build` to create the self-contained `dist/` folder (includes all pixel art, Tiled maps, audio, and bundled Vietnamese/English pixel fonts — zero internet required!).
2. Double-click `START_OFFLINE.bat` on any Windows machine with Python or Node to launch the game locally at `http://localhost:4173`.

## Controls & Presenter Shortcuts

| Control | Action |
| :--- | :--- |
| `WASD` / `Arrow Keys` | Move The Wanderer |
| `E` / `Space` | Open Treasure Chest (triggers Cutscene) / Enter Ignited Portal |
| `1` – `6` | Instant Jump to Exercise 1 – 6 Map |
| `M` / `Esc` | Open/Close Presenter Map Hub |
| `A/B/C/D` or `1–4` | Answer MCQ Scroll via keyboard (`T`/`F` for True/False) |
| `Space` / `Enter` | Continue after Verified Wax Seal |
| `F` | Toggle Fullscreen (recommended for classroom projector) |

## Regenerate Assets / Maps / Audio

```bash
npm run gen:assets
```

Edit quiz questions anytime without touching code in `src/data/questions_unit5i.json`.
