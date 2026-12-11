# KẾ HOẠCH NÂNG CẤP SFX / VFX / MOVEMENT / CUTSCENE

> **Dự án:** Unit 5I: Benjamin Franklin — Pixel Adventure Minigame  
> **Ngày lập:** 11/12/2026  
> **Trạng thái:** ĐÃ CHỐT HƯỚNG — free tier; scaffold Phase 0–1 đã tạo. Chưa generate asset nào.  
> **Mục tiêu:** Import bộ MCP/plugin chuyên thiết kế pixel art + SFX/VFX, rồi dùng nó để nâng cấp (1) âm thanh, (2) cảm giác di chuyển và boss fight, (3) cutscene theo ngôn ngữ điện ảnh trong file PDF Three.js.

> **CHỐT NGÀY 11/12/2026:**
> - **Ngân sách:** chỉ **free tier** (PixelLab 40 fast gen + 5/ngày; ElevenLabs 10k credits).
> - **Cutscene:** nâng **chest/portal + intro 52s**.
> - **Boss:** **juice điện ảnh + Guard QTE (Space)**.
> - **Aseprite:** **bỏ qua**.
> - **Phát hiện mới:** PixelLab MCP đã kết nối; `pixelart_workbench` và `vfx_workbench` là **pixel tools miễn phí, chính xác, không tốn credit AI**. Vì vậy VFX sẽ làm chủ yếu bằng workbench + PixelFX procedural; 40 fast generation để dành cho boss/staff/background.

---

## 0. TÓM TẮT — 3 QUYẾT ĐỊNH CHÍNH

1. **Bộ MCP lõi gồm 3 server:**
   - **PixelLab MCP** — pixel art, animation, VFX workbench, SFX retro.
   - **ElevenLabs MCP** — SFX điện ảnh, ambience, music bed.
   - **Playwright MCP** — QA bằng screenshot/console/FPS, bắt buộc để duyệt cutscene.

2. **Không có plugin OpenCode nào đủ tin cậy chuyên về SFX/VFX pixel.**  
   Phần “thiết kế” để cho MCP. Phần “kỷ luật asset” sẽ do **plugin nội bộ `pixel-asset-lab`** đảm nhiệm: audit kích thước, palette, alpha, frame, loudness, loop, license — chặn asset AI lỗi trước khi vào game.

3. **PDF là Three.js 3D, game là Phaser 2D 1280×720.**  
   Không thêm Three.js vào game. Chuyển thể **ngôn ngữ điện ảnh** của PDF sang 2D: 7 shot, camera rig, easing, rule of 1/3, hard cut/fade, film grade, director timeline.  
   - Làm **intro cutscene 45–52 giây** (7 shot, có skip/replay).
   - Nâng cấp cutscene rương/cổng hiện có lên 4–6 giây, dùng chung director.

---

## 1. HIỆN TRẠNG

### 1.1 Kỹ thuật

| Hạng mục | Hiện tại |
|---|---|
| Engine | Phaser 3.88.2 + Vite 6 + TypeScript strict |
| Khung hình | 1280×720, `pixelArt: true`, `roundPixels: true` |
| VFX | `PixelFX.ts` — canvas 320×180, Bayer 4×4, impact frame, beam, rune |
| Camera | `CameraRig.ts` — pan/zoom/rotation, shake, hitstop (hitstop hiện chỉ là delay) |
| Cutscene | `CutsceneManager.ts` — rương 5 góc/2.75s, cổng 2.1s |
| Boss | `BossScene.ts` — quiz 5 câu, 30s/câu, 3 trái tim, staff góc nhìn thứ nhất |
| Movement | `WorldScene.handleMovement()` — velocity trực tiếp, speed 96, chưa có accel/dash |
| Audio | 20 file WAV sinh procedural bằng `scripts/generate_audio.mjs` |
| Build | `npm run build` **chạy lại generator audio và ghi đè toàn bộ WAV** |

### 1.2 Rủi ro lớn nhất

- **Generator audio ghi đè asset AI.** Nếu thả file ElevenLabs vào `public/assets/audio/`, lần build sau sẽ mất. Phải sửa script trước khi generate.
- **Style drift.** Asset AI dễ lệch palette/outline so với sprite hiện có. Phải khóa palette + reference image + audit.
- **Context bloat.** PixelLab có rất nhiều tool; bật tất cả cùng lúc làm nặng context. Dùng Code Mode và chỉ bật server cần thiết.
- **PDF 3D không khớp game 2D.** Nếu copy nguyên code Three.js sẽ không chạy. Phải port có chủ đích.

### 1.3 Môi trường

- Có: Node, npm, `uv`, `uvx`, `py -3`, Pillow/PyMuPDF.
- **Chưa có:** `ffmpeg`, `aseprite`.
- Hệ điều hành: Windows.

---

## 2. BỘ MCP / PLUGIN ĐỀ XUẤT

### 2.1 Bảng chọn

| Vai trò | Công cụ | Cài / URL | Auth | Chi phí tham khảo | Dùng khi |
|---|---|---|---|---|---|
| Pixel art, animation, VFX | **PixelLab MCP** | `https://api.pixellab.ai/mcp` | Bearer token | Free: 40 fast gen + 5/ngày; Tier 1: **$12/tháng / 2.000 gen** | Tạo boss/staff animation, VFX sheet, background plate, SFX retro |
| SFX điện ảnh, ambience, music | **ElevenLabs MCP** | `https://api.elevenlabs.io/v1/mcp-creative` | OAuth | Free: 10k credits; Starter: **$6/tháng / 30k credits** | Whoosh, impact, thunder, portal, BGM layer |
| QA screenshot/console/FPS | **Playwright MCP** | `npx -y @playwright/mcp@latest` | Local | Free | Duyệt 3 shot, bắt lỗi console, test skip/replay |
| SFX CC0 bổ sung | Freesound MCP | `uvx --from git+https://github.com/sandraschi/sfx-mcp sfx-mcp` | `FREESOUND_API_KEY` | Free | Ambience, foley, layer nền |
| Phương án pixel art 2 | Retro Diffusion MCP | `https://mcp.retrodiffusion.ai/mcp` | Bearer token | $0.05–$0.18/ảnh; plans từ $10 | Khi PixelLab lệch style; có QA pixel miễn phí |
| Sửa frame chính xác | Aseprite MCP | local + Aseprite | Local | Aseprite ~$19.99 one-time | Cleanup pixel, onion skin, frame diff |
| **Plugin nội bộ** | `pixel-asset-lab` | `.opencode/plugins/pixel-asset-lab.ts` | — | Free | Audit asset, chặn palette/frame/loudness lỗi |

### 2.2 Vì sao chọn

**PixelLab**
- Có `vfx_workbench`: tạo spell/hit/explosion/aura/projectile/weather, export **GIF + spritesheet PNG + JSON**; hiện là **pixel tool miễn phí** (exact, không tốn credit AI).
- Có `pixelart_workbench`: vẽ/sửa/animate pixel art trực tiếp bằng lệnh; **miễn phí**, phù hợp để dựng frame VFX và cleanup mà không đốt 40 generation.
- Có `animate_object` / `animate_character`: boss 128×128, staff 96×128, wanderer 32×32.
- Có `create_sound_effect` (0.5–30s, WAV) và `create_music`, nên có thể làm SFX retro ngay trong cùng account.
- Hỗ trợ palette hex, reference image, style image; rất hợp để khóa style game.
- Job async 2–5 phút; cần poll, không chặn build.

**ElevenLabs**
- SFX chất lượng cao, prompt tự nhiên, có duration và looping.
- Free 10k credits; SFX 200 credits/lần hoặc 40 credits/giây nếu đặt duration.
- Starter $6/tháng có **commercial license**; phù hợp video/school project.
- Hosted MCP dùng OAuth, không cần dán API key.

**Playwright**
- Bắt buộc để kiểm tra cutscene bằng ảnh thật, không tin lời agent.
- Chụp Shot 1/3/5, đọc console, đo FPS, test skip/replay/fullscreen.

### 2.3 Không khuyến nghị cho repo này

| Công cụ | Lý do |
|---|---|
| `threejs-devtools-mcp` | Game là Phaser 2D; chỉ hữu ích nếu làm trailer Three.js riêng |
| Blender MCP | Overkill cho pixel art 2D; không cần GLB |
| `mcp-sfxgen` (Stable Audio 3 local) | Yêu cầu Apple Silicon; máy Windows không chạy |
| ComfyUI MCP | Cần GPU/VRAM; pipeline nặng, không cần cho scope này |
| PolyPix64 | Mới, ít người dùng; chỉ thử nghiệm nếu muốn VFX procedural zero-GPU |
| `opencode-image-generation` | Ảnh tổng quát, không kiểm soát pixel grid/alpha/frame; dễ ra “fake pixel art” |

### 2.4 Chi phí — phương án đã chốt

| Phương án | Chi phí | Ghi chú |
|---|---|---|
| **Đã chốt: Free** | **$0** | PixelLab 40 fast gen + 5/ngày; workbench miễn phí; ElevenLabs 10k credits; Freesound CC0; Playwright free |
| Nâng cấp sau (nếu cần) | ~$18/tháng | PixelLab Tier 1 ($12) + ElevenLabs Starter ($6); hủy sau khi xong asset |
| Aseprite | $19.99 | **Bỏ qua** theo quyết định |

**Phân bổ free tier:**

| Tool | Hạn mức | Cách dùng |
|---|---|---|
| PixelLab `vfx_workbench` | Miễn phí | Toàn bộ VFX sheet: impact, charge, beam, portal, aura, explosion |
| PixelLab `pixelart_workbench` | Miễn phí | Cleanup frame, chỉnh palette, animate thủ công |
| PixelLab fast gen | 40 lần | ~14 boss/staff, ~8 background/cut-in, ~18 retry/spare |
| ElevenLabs | 10k credits | ~25–30 SFX ngắn (dùng duration) + 1–2 BGM |
| Freesound | Free CC0 | Ambience/foley fallback |

> Chiến lược: **VFX + cleanup dùng workbench miễn phí**, chỉ dùng fast generation cho thứ workbench không làm được (concept boss, background plate). Kiểm tra balance trước mỗi batch.

> **Cảnh báo:** trang PixelLab ghi workbench "Free for subscribers"; cần xác minh quyền thực tế sau khi có token. Nếu account free bị khóa workbench, fallback:
> - VFX tiếp tục dùng `PixelFX.ts` procedural + shader/particle (không tốn credit).
> - 40 fast gen dồn cho boss/staff/background; SFX dùng ElevenLabs.
> - PixelLab `create_sound_effect` **không dùng được** vì yêu cầu tier 2.

---

## 3. CẤU HÌNH OPENCODE

### 3.1 `opencode.jsonc`

Tạo file ở root repo. Chỉ bật 3 server lõi; các server phụ để `disabled: true` và bật khi cần.

```jsonc
{
  "$schema": "https://opencode.ai/config.json",

  "mcp": {
    "timeout": {
      "startup": 45000,
      "catalog": 60000,
      "execution": 900000
    },
    "servers": {
      "pixellab": {
        "type": "remote",
        "url": "https://api.pixellab.ai/mcp",
        "oauth": false,
        "headers": {
          "Authorization": "Bearer {env:PIXELLAB_API_TOKEN}"
        },
        "timeout": { "execution": 1800000 }
      },

      "elevenlabs": {
        "type": "remote",
        "url": "https://api.elevenlabs.io/v1/mcp-creative"
      },

      "playwright": {
        "type": "local",
        "command": ["npx", "-y", "@playwright/mcp@latest"],
        "timeout": { "startup": 60000 }
      },

      "freesound": {
        "type": "local",
        "command": [
          "uvx",
          "--from",
          "git+https://github.com/sandraschi/sfx-mcp",
          "sfx-mcp"
        ],
        "environment": {
          "FREESOUND_API_KEY": "{env:FREESOUND_API_KEY}"
        },
        "disabled": true
      },

      "retrodiffusion": {
        "type": "remote",
        "url": "https://mcp.retrodiffusion.ai/mcp",
        "oauth": false,
        "headers": {
          "Authorization": "Bearer {env:RETRO_DIFFUSION_API_KEY}"
        },
        "disabled": true
      }
    }
  }
}
```

> **Lưu ý:** `oauth: false` chỉ dùng cho server xác thực bằng header. ElevenLabs phải để OAuth mặc định.  
> Plugin `pixel-asset-lab.ts` được auto-discover từ `.opencode/plugins/`, nên **không cần** khai báo trong `plugins` (tránh load trùng).

### 3.2 Biến môi trường (PowerShell)

```powershell
# Lưu cho phiên hiện tại
$env:PIXELLAB_API_TOKEN = "dán_token_ở_https://api.pixellab.ai/mcp"
$env:FREESOUND_API_KEY   = "dán_key_ở_https://freesound.org/apiv2/apply"

# Lưu lâu dài cho user (mở terminal mới mới thấy)
[Environment]::SetEnvironmentVariable("PIXELLAB_API_TOKEN", "dán_token", "User")
[Environment]::SetEnvironmentVariable("FREESOUND_API_KEY", "dán_key", "User")
```

### 3.3 Kích hoạt

```powershell
opencode mcp list
```

- `pixellab` phải `connected`.
- `elevenlabs` nếu `needs authentication` → mở OpenCode, `/mcps`, chọn ElevenLabs, đăng nhập OAuth.
- Playwright lần đầu sẽ tự tải Chromium.

### 3.4 Kiểm tra nhanh

```text
Trong chat: "Gọi tool get_balance của pixellab và cho tôi số dư."
Trong Code Mode: await tools.pixellab.get_balance(...)
```

Không đoán tên tool; dùng `/mcps` hoặc tool catalog sau khi kết nối để xem tên chính xác.

---

## 4. PLUGIN NỘI BỘ `pixel-asset-lab`

### 4.1 Vì sao cần plugin

MCP tạo asset rất nhanh nhưng không biết luật của game:

- Frame phải đúng 32×32, 96×128, 128×128…
- Palette phải nằm trong bộ màu hiện có.
- Alpha phải sạch, không viền trắng, không pixel lạc.
- WAV phải đúng peak/RMS, không clip, loop không “cụp”.
- File phải có license manifest.

Plugin này là **QA gate**, không phải AI vẽ. Nó giúp agent không tự tin đưa asset lỗi vào game.

### 4.2 Cấu trúc

```text
.opencode/
  plugins/
    pixel-asset-lab.ts
  skills/
    pixel-asset-pipeline/
      SKILL.md

scripts/
  asset_audit.py
  audio_post.mjs
  generate_film_backgrounds.py   (tùy chọn)
```

### 4.3 Tool `assets_audit`

- Input: `root` (mặc định `public/assets`), `strict` (bool).
- Output: JSON + bảng tóm tắt:
  - PNG: width/height, frame grid, alpha bbox, số màu, màu ngoài palette, pixel lạc, frame trống.
  - WAV/OGG: sample rate, channels, duration, peak dBFS, RMS dBFS, DC offset, silence đầu/cuối, loop seam.
  - License: file có trong `ASSET_LICENSES.md` chưa.
- Exit code 1 nếu có lỗi ở chế độ strict.

**Code skeleton:**

```ts
import { Plugin } from "@opencode/plugin";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

export default Plugin.define({
  id: "pixel-asset-lab",
  async setup(ctx) {
    await ctx.tool.transform((editor) => {
      editor.namespace({
        name: "assets",
        description: "Kiểm tra asset pixel/SFX trước khi đưa vào game",
      });

      editor.add({
        name: "audit",
        description:
          "Audit PNG/WAV: kích thước, frame grid, palette, alpha, loudness, loop, license.",
        input: {
          type: "object",
          properties: {
            root: { type: "string" },
            strict: { type: "boolean" },
          },
          additionalProperties: false,
        },
        options: { namespace: "assets", codemode: true },
        execute: async (input) => {
          const root = (input as { root?: string }).root ?? "public/assets";
          const strict = (input as { strict?: boolean }).strict ?? false;
          const args = ["-3", "scripts/asset_audit.py", "--root", root];
          if (strict) args.push("--strict");

          const { stdout } = await run("py", args, {
            cwd: ctx.location.directory,
            maxBuffer: 8 * 1024 * 1024,
          });

          return { content: stdout };
        },
      });
    });
  },
});
```

### 4.4 Command `/assets-audit`

Thêm vào `opencode.jsonc`:

```jsonc
"commands": {
  "assets-audit": {
    "description": "Audit toàn bộ asset pixel/SFX",
    "template": "Chạy tool assets_audit trên public/assets ở chế độ strict. Tóm tắt lỗi theo nhóm: kích thước, palette, alpha, audio, license. Không sửa file cho đến khi tôi duyệt."
  }
}
```

### 4.5 Skill `pixel-asset-pipeline`

Nội dung ngắn, được load khi làm asset:

- Palette khóa.
- Kích thước frame bắt buộc.
- Quy trình: generate → audit → xem ảnh → sửa → audit lại → mới import.
- Không bao giờ ghi đè asset gốc; chỉ ghi vào `generated/`.
- Luôn cập nhật license manifest.

---

## 5. PIPELINE ASSET

### 5.1 Thư mục

```text
assets-src/                         # RAW, không ship, .gitignore
  sprites/
  audio/
  backgrounds/

public/assets/
  sprites/                          # asset gốc, không ghi đè
  audio/                            # fallback WAV + AI WAV/OGG
  generated/
    sprites/                        # asset AI đã duyệt
    audio/                          # SFX/BGM AI đã post-process
    backgrounds/                    # plate 320×180 cho cutscene
```

### 5.2 Palette khóa

Trích từ sprite hiện có. Dùng danh sách này cho mọi prompt PixelLab/Retro Diffusion:

```json
[
  "#0d0614", "#12091c", "#140c18", "#160e1f",
  "#1f1130", "#241038", "#24171d", "#381d52",
  "#5a3080", "#2b5c6e", "#1c3d4a", "#5d3722",
  "#7c4e32", "#9e6946", "#b82c38", "#d94e3b",
  "#e3525b", "#f5c84c", "#fff09c", "#f3e3c2",
  "#fffdf5", "#5ee6ff", "#8c5818", "#f5cba7"
]
```

Quy tắc:

- Không dùng màu bão hòa > 75%.
- Mọi asset phải qua audit palette; sai số cho phép 0 màu ngoài palette (trừ glow additive nếu được khai báo).
- Outline nhất quán: 1px tối, không anti-alias.

### 5.3 Spec sprite/VFX

| Asset | Kích thước | Frame | Ghi chú |
|---|---|---|---|
| Boss Fortuna idle | 128×128 | 4–6 | giữ silhouette hiện có |
| Boss attack | 128×128 | 6–8 | windup rõ, có anticipation |
| Boss hurt | 128×128 | 3 | flash trắng + stagger |
| Boss cast/phase 2 | 128×128 | 6 | aura đổi màu |
| Staff idle/charge/cast | 96×128 | 4/4/3 | góc nhìn thứ nhất, tay găng |
| Wanderer dash/land | 32×32 | 4/2 | chỉ thêm, không thay walk cycle |
| VFX impact | 64×64 | 8 | 24fps, additive |
| VFX slash | 96×64 | 8 | đỏ/cam cho boss |
| VFX charge | 48×48 | 10 | loop |
| VFX beam | 128×32 | 6 | cyan/gold |
| VFX explosion | 64×64 | 12 | gold/trắng |
| VFX aura | 64×64 | 8 | loop |
| VFX portal | 64×64 | 12 | cyan |
| VFX dust/spark | 16×16 | 4–6 | dùng particle |
| Cut-in | 160×90 | 3–4 | mắt Franklin, kite key, storm |

**Prompt template PixelLab:**

```text
Pixel art game VFX spritesheet, [effect name], [mô tả 1 câu],
strict palette: #0d0614 #1f1130 #5a3080 #5ee6ff #f5c84c #fffdf5,
1px dark outline, no anti-aliasing, transparent background,
centered, 64x64 per frame, [N] frames, 24fps, game-ready.
```

Với boss/staff, thêm `reference_image` là frame hiện tại và `style_image` là cut-in/sprite gốc để giữ style.

### 5.4 Spec audio

| Loại | Format | Sample rate | Kênh | Chuẩn |
|---|---|---|---|---|
| SFX one-shot | WAV PCM 16-bit | 44.1 kHz | Mono | Peak ≤ -1 dBFS; RMS -20…-14 dBFS |
| UI/voice blip | WAV PCM 16-bit | 44.1 kHz | Mono | 30–120ms, không clip |
| BGM | OGG q5 (fallback WAV) | 44.1 kHz | Stereo | -16 LUFS, true peak -1 dB; loop 60–90s |
| Ambience | OGG q5 | 44.1 kHz | Stereo | Loop 20–40s, seam khớp |

Hậu kỳ bằng `ffmpeg`:

```powershell
# Cài ffmpeg (chọn 1)
winget install Gyan.FFmpeg
# hoặc: choco install ffmpeg

# SFX: trim silence, chuẩn hóa, fade
ffmpeg -i raw.wav -af "silenceremove=start_periods=1:start_threshold=-45dB,afade=t=in:st=0:d=0.003,afade=t=out:st=0.28:d=0.02,loudnorm=I=-18:TP=-1.5:LRA=7" -ar 44100 -ac 1 sfx.wav

# BGM: loop 60s, fade, OGG
ffmpeg -i raw.mp3 -t 60 -af "afade=t=in:st=0:d=2,afade=t=out:st=57:d=3,loudnorm=I=-16:TP=-1:LRA=9" -ar 44100 -ac 2 -c:a libvorbis -q:a 5 bgm.ogg
```

> Loop thật: xuất thêm bản không fade, cắt đúng bar, crossfade 10–20ms tại điểm nối; audit seam bằng script.

### 5.5 Bảo vệ asset khỏi build ghi đè

Sửa `scripts/generate_audio.mjs`:

```js
// Trước khi ghi file
const outPath = path.join(AUDIO_DIR, filename);
if (!process.env.FORCE_FALLBACK_AUDIO && fs.existsSync(outPath)) {
  return; // giữ asset AI đã duyệt
}
```

- `npm run build` chỉ sinh file còn thiếu.
- Muốn regenerate fallback trên PowerShell: `$env:FORCE_FALLBACK_AUDIO=1; npm run build`, rồi `Remove-Item Env:FORCE_FALLBACK_AUDIO`.
- BGM load theo kiểu fallback:

```ts
this.load.audio(key, [
  `assets/audio/${key}.ogg`,
  `assets/audio/${key}.wav`,
]);
```

Phaser sẽ chọn định dạng đầu tiên trình duyệt hỗ trợ.

### 5.6 License manifest

Tạo `ASSET_LICENSES.md`:

```md
| File | Nguồn | Account | Ngày | License | Prompt |
|---|---|---|---|---|---|
| boss_attack.png | PixelLab | ... | 2026-12-.. | Commercial (Tier 1) | ... |
| sfx_portal_open.wav | ElevenLabs | ... | 2026-12-.. | Commercial (Starter) | ... |
```

Không dùng nhạc/asset của trailer gốc. Freesound chỉ dùng CC0.

---

## 6. NÂNG CẤP AUDIO

### 6.1 Kiến trúc `AudioManager`

Giữ API cũ để không phá code, thêm bus và tiện ích:

```ts
type Bus = "master" | "music" | "sfx" | "ui" | "ambience";

audioManager.setBusVolume("music", 0.6);
audioManager.playSfx("sfx_staff_beam", {
  volume: 0.85,
  rate: 1.0,
  pan: -0.15,
  bus: "sfx",
  cooldownMs: 80,
  maxVoices: 3,
});
audioManager.playBgm("bgm_boss", { fadeMs: 600, loop: true });
audioManager.duckBgm(true, 0.35);       // giảm 65% khi cutscene
audioManager.crossfadeBgm("bgm_boss", 800);
audioManager.stopBgm(500);
```

Thành phần:

- **Bus volume** tính vào volume cuối: `master * bus * sound`.
- **Voice limit + cooldown** cho footstep/beam để không chồng tiếng.
- **Random variation**: rate 0.94–1.06, volume ±10%, pan nhẹ.
- **Ducking**: tween BGM xuống 35% trong cutscene, hồi lại sau.
- **Loop**: BGM loop; ambience loop; SFX one-shot.
- **Mute**: giữ nguyên hành vi `M`, lưu localStorage.
- **WebAudio**: dùng `setPan`, `setDetune`, `setRate` của `Phaser.Sound.WebAudioSound` khi có.

### 6.2 Danh sách SFX cần làm

| Key | Mục đích | Layer / prompt | Dài |
|---|---|---|---|
| `sfx_interact_chime` | UI, mở rương | crystal ping + soft UI tick | 0.3s |
| `sfx_chest_creak_charge` | Rương rung | wood creak + lock rattle + rising hum | 0.9s |
| `sfx_chest_burst` | Rương bung | wood crack + gold shimmer + sub thump | 0.7s |
| `sfx_scroll_magic_rise` | Scroll bay lên | airy whoosh + choir pad + paper flutter | 1.2s |
| `sfx_paper_unfurl` | Mở giấy | parchment unroll + quill scratch | 0.8s |
| `sfx_step` | Bước chân | 4 biến thể dirt/stone, 80–120ms | 0.12s |
| `sfx_correct_kp` | Trả lời đúng | bright arpeggio + coin + soft choir | 0.8s |
| `sfx_wrong_buzz` | Trả lời sai | detuned buzz + low thud | 0.5s |
| `sfx_portal_open` | Cổng mở | reverse whoosh + energy ignition + deep boom + sparkle | 2.0s |
| `sfx_thunder` | Sấm | distant roll + close crack (2 biến thể) | 2.5s |
| `sfx_victory` | Thắng boss | 4–6s fanfare, tail reverb | 5s |
| `sfx_staff_charge` | Staff tích năng | electric crackle + rising sine + crystal ping | 1.0s |
| `sfx_staff_beam` | Staff bắn | laser zap + arc + sub hit | 0.9s |
| `sfx_boss_hit` | Boss trúng đòn | impact + armor clang + magic sizzle | 0.7s |
| `sfx_boss_attack` | Boss phản đòn | dark slash + storm rumble | 1.0s |
| `sfx_soul_crack` | Tim nứt | glass crack + heartbeat | 0.5s |
| `sfx_soul_shatter` | Tim vỡ | glass shatter + sub drop + reverb | 1.2s |
| `sfx_voice_blip` | Text voice | square/triangle blip 30–60ms | 0.06s |
| `sfx_undertale_gameover` | Thua | low drone + descending motif | 4s |
| `sfx_dash` | Dash (mới) | cloth whoosh + short wind | 0.3s |
| `sfx_land` | Tiếp đất | soft thud + dust | 0.2s |
| `sfx_guard` | Đỡ đòn (QTE) | metal shield ping + spark | 0.5s |
| `sfx_phase2` | Boss sang phase 2 | low roar + storm burst + choir hit | 2.0s |
| `sfx_heartbeat` | Căng thẳng | 2 nhịp tim + sub | 1.0s |
| `sfx_cutscene_whoosh` | Chuyển shot | airy transition, không dùng crossfade dài | 0.5s |
| `sfx_cutscene_impact` | Cao trào | braam + sub + debris | 1.5s |

### 6.3 BGM

| Key | Mục đích | Cấu trúc |
|---|---|---|
| `bgm_adventure` | World | 70–90s loop, 3 lớp: pad + bass + melody; fade 2s |
| `bgm_lab` | Lab/interior | 60–80s loop, ấm, ít percussion |
| `bgm_boss` | Boss | 75–90s loop, 2 mức intensity; phase 2 thêm layer trống/choir |
| `bgm_cutscene` | Intro cutscene | 50–55s, build theo 7 shot, tail 3s |

### 6.4 Điểm gắn vào code

- `WorldScene` footstep: thêm random variant + dust puff + landing.
- `BossScene.playStaffAttackSequence`:
  - Charge: `sfx_staff_charge` + crackle layer + staff charge anim.
  - Impact: 60ms hitstop thật + `sfx_boss_hit` + `sfx_cutscene_impact` nhẹ + shake + flash.
  - Kết thúc: beam tail + boss stagger + smoke.
- `BossScene.playBossCounterattackSequence`:
  - Windup: `sfx_boss_attack` + low rumble + red vignette.
  - Slash: `sfx_cutscene_whoosh` + `sfx_soul_crack` + camera shake.
  - Nếu guard thành công: `sfx_guard` + shield VFX + không mất tim.
- `CutsceneManager`:
  - Mỗi angle có 1 cue âm thanh riêng; duck BGM; fade tail.
  - Portal: thêm lowpass/duck + boom + sparkle tail.

### 6.5 Acceptance audio

- Không clip; peak ≤ -1 dBFS.
- Footstep không “machine gun”; có ít nhất 4 biến thể.
- BGM loop không có tiếng “cụp”; nghe thử 3 vòng.
- Cutscene duck BGM rõ, không lấn SFX.
- Mute hoạt động ở mọi scene; nhớ trạng thái.
- Tổng dung lượng audio < 12MB.

---

## 7. NÂNG CẤP MOVEMENT & BOSS FEEL

### 7.1 World movement

Hiện tại: `body.setVelocity` trực tiếp, speed 96.

Nâng cấp:

- **Acceleration/deceleration**: 900 px/s² / 1200 px/s²; vẫn giữ tốc độ tối đa 96–104.
- **8 hướng normalize**, không đi nhanh hơn khi chéo.
- **Camera look-ahead**: `CameraRig.followPlayer` thêm offset theo velocity 6–10px, lerp chậm.
- **Footstep**: 4 biến thể, pitch 0.94–1.06, dust puff nhỏ.
- **Dash (tuỳ chọn)**: `Shift`, 0.18s, 150px, cooldown 0.9s; afterimage + `sfx_dash`; không xuyên tường.
- **Landing squash**: sau dash/teleport, scaleY 0.9 → 1 trong 120ms.
- **Không đổi control scheme** của bài quiz.

Acceptance:

- Di chuyển mượt hơn rõ rệt nhưng không trượt băng.
- Dash không phá collision/npc/chest.
- 60 FPS trên laptop trường.

### 7.2 Boss feel — phase 1

Mỗi đòn phải có **3 lớp**: visual + camera + audio.

| Sự kiện | Visual | Camera | Audio |
|---|---|---|---|
| Boss xuất hiện | mây đen, lightning, aura | zoom 1.12 → 1.0 | thunder + low drone |
| Staff charge | rune converge, crackle, glow | shake 0.5–1px | charge + riser |
| Beam | helical beam, impact frame | 60ms hitstop + shake 4px | beam + hit + sub |
| Boss hurt | flash trắng, stagger, sparks, smoke | shake 3px + flash | boss_hit + debris |
| Boss counter | crimson slash, red vignette | shake 6px + flash đỏ | boss_attack + soul_crack |
| Tim nứt | heart frame 1, rung | micro shake | heartbeat + crack |

Kỹ thuật:

- **Hitstop thật**: tạm đặt `this.tweens.timeScale = 0.05` và `this.anims.globalTimeScale = 0.05` trong 45–70ms, sau đó khôi phục. Không dùng `await wait()` đơn thuần.
- **Damage number**: thêm scale punch, màu theo loại đòn.
- **Impact frame**: giữ `PixelFX.playImpactFrame`, thêm 1 frame inverted.
- **Secondary motion**: boss float sine + staff sway + cloak lag.
- **Reduced motion**: setting tắt shake/flash mạnh cho lớp học.

### 7.3 Boss phase 2

Kích hoạt khi `bossHp <= 250` hoặc bắt đầu round 4:

- Aura đổi tím → đỏ/cam; mắt sáng.
- Float nhanh hơn 20%; lightning nền dày hơn.
- Staff beam đổi cyan → gold/cyan; thêm tia thứ 2.
- `bgm_boss` thêm layer; `sfx_phase2`.
- Banner “LUCK FRENZY — PHASE 2”.
- Vẫn giữ 5 câu / 30s / 3 tim; không tăng độ khó câu hỏi.

### 7.4 Guard QTE (tuỳ chọn, khuyến nghị)

Thêm một lớp “movement” nhẹ cho boss mà không phá quiz:

- Khi boss counter, hiện `[SPACE] GUARD` trong 0.55s.
- Nếu bấm đúng: shield VFX + `sfx_guard`, không mất tim, +5 KP.
- Nếu sai: mất tim như hiện tại.
- Chỉ bật khi `phase === 'ANIMATING'`, không ảnh hưởng submit đáp án.
- Có toggle `ENABLE_GUARD_QTE` để tắt nếu buổi thuyết trình cần đơn giản.

> **Không làm soul-dodge bullet-hell** trong pass đầu: đổi gameplay quá nhiều, dễ vỡ flow 30s/câu. Có thể làm sau nếu user muốn.

### 7.5 Acceptance boss

- Mỗi đòn có ít nhất 1 VFX + 1 camera effect + 1 SFX.
- Không block input quá 250ms (trừ cutscene).
- Phase 2 trigger đúng 1 lần, không soft-lock.
- 60 FPS; không rò rỉ sprite/emitter sau 5 round.
- Skip intro vẫn hoạt động.

---

## 8. CUTSCENE THEO PDF

### 8.1 Chuyển thể Three.js → Phaser 2D

| PDF (Three.js) | Phaser 2D |
|---|---|
| FOV 38° | Zoom 1.0–1.15 cho wide, 2.0–2.6 cho close-up |
| Camera rig + lookAt | `ShotCamera` với center/zoom/rotation/shake |
| EaseInOutCubic, EaseOutCubic, EaseInOutSine | Cùng hàm easing, không lerp tuyến tính |
| FogExp2 | Lớp overlay tint + mist parallax + hạt mưa/bụi |
| ACES tone mapping | `FilmGradePipeline` (contrast/saturation/lift-gamma-gain) |
| Bloom threshold 0.85 | Additive glow sprite (không dùng bloom nặng) |
| DOF | Bỏ; dùng foreground parallax + fog |
| 7 shot / 52s | 7 shot / 45–52s cho intro; chest/portal 4–6s |
| Seed 1337 | `mulberry32(1337)` cho particle |
| Draw calls < 80 | FPS ≥ 55; object count thấp; không alloc trong update |
| Timeline scrub | Dev overlay + skip/replay |

### 8.2 Shot list intro 52s

Bối cảnh: đêm bão Philadelphia, Franklin thả diều, chiếc chìa khóa trên dải lụa, phòng thí nghiệm.

| # | Thời gian | Shot | Camera 2D | Nội dung | Âm thanh |
|---|---|---|---|---|---|
| 1 | 0–8s | Establishing | wide 1.0 → 1.12, drift phải | Nóc nhà, ống khói, mưa, xa xa phòng lab sáng | wind + thunder xa |
| 2 | 8–15s | Low angle | zoom 1.25, tilt lên | Dây diều, chìa khóa lắc, bầu trời | wind mạnh + dây rung |
| 3 | 15–24s | Interior track | pan trái → phải, zoom 1.0 | Kệ sách, máy in, bóng Franklin, nến | lửa + giấy + drone |
| 4 | 24–30s | Close-up | zoom 2.2 → 2.5 | Chìa khóa, tia lửa, mắt Franklin | heartbeat + spark |
| 5 | 30–38s | Tracking | song song, zoom 1.1 | Franklin chạy trên mái, diều kéo | mưa + bước chân + gió |
| 6 | 38–46s | High angle | zoom 0.95, hạ xuống | Thành phố, mái nhà, Franklin nhỏ | thunder lớn + drone |
| 7 | 46–52s | Final | zoom 1.0 → 1.2 rồi lùi | Sét đánh, chìa khóa sáng, title | impact + braam + fade |

Quy tắc:

- Chủ thể ở 1/3 trái hoặc phải, không giữa khung (trừ shot 7).
- Đường chân trời 1/3 dưới (shot 1–2), 1/3 trên (shot 6).
- Luôn có foreground: cây, ống khói, mép mái, hạt mưa gần camera.
- Hard cut hoặc fade 0.4s; không crossfade dài.
- Mỗi cut đổi góc > 30° hoặc khoảng cách > 2×.

### 8.3 Kiến trúc director

```ts
type EaseName = "inOutCubic" | "outCubic" | "inOutSine";

interface Shot {
  id: string;
  start: number;
  duration: number;
  from: { x: number; y: number; zoom: number; rotation: number };
  to:   { x: number; y: number; zoom: number; rotation: number };
  ease: EaseName;
}

interface Cue {
  at: number;
  fired?: boolean;
  run: () => void;
}

class CinematicDirector {
  t = 0;
  playing = true;
  shots: Shot[] = [];
  cues: Cue[] = [];

  update(dt: number) {
    if (!this.playing) return;
    this.t += dt;
    const shot = this.shots.find(s => this.t >= s.start && this.t < s.start + s.duration);
    if (shot) this.camera.applyShot(shot, this.t - shot.start);
    for (const cue of this.cues) {
      if (!cue.fired && this.t >= cue.at) {
        cue.fired = true;
        cue.run();
      }
    }
  }

  scrub(t: number) { /* reset cues, set t, apply shot */ }
  skip() { /* jump to end state, resolve */ }
}
```

- `ShotCamera`: `centerOn`, `setZoom`, `setRotation`, `shake`; lưu/khôi phục trạng thái camera gameplay.
- `FadeOverlay`: rectangle depth cao, fade 0.4s; không dùng `cam.fadeOut` vì dễ dính UI.
- `skip()` phải dọn cue, dừng audio, trả camera về player.
- `replay()` reset seed + state.

### 8.4 Film grade

`FilmGradePipeline` (PostFXPipeline) với uniform:

- `uVignette` 0.25–0.35
- `uGrain` 0.04–0.08, grain 12fps
- `uSaturation` 0.85–0.95
- `uContrast` 1.05
- `uWarm` / `uCool` cho lift-gamma-gain
- `uFlash` cho lightning/impact
- `uTime`

Fallback Canvas: overlay vignette + grain tile + tint, không cần shader.

### 8.5 Nâng cấp chest/portal

- Chest: giữ 5 angle nhưng đổi timing, thêm anticipation, impact frame, debris, scroll trail; 3.2–3.8s.
- Portal: thêm low-angle ignition, sky pillar, shockwave, embers; 3–4s.
- Cả hai dùng chung `CinematicDirector` + `ShotCamera` + audio cue.
- Không kéo dài quá 4s vì đây là game lớp học.

### 8.6 QA 4 vòng (theo PDF)

| Vòng | Làm gì | Pass |
|---|---|---|
| 1 Blockout | 7 shot, camera, timing, chưa post FX | Không lỗi console; camera mượt; đúng tỉ lệ |
| 2 Environment | background, mưa, fog, parallax, đèn | Có chiều sâu; không rối; palette đúng |
| 3 Cinematic | title, fade, audio cue, skip/replay | Cắt đúng nhịp; title đẹp; skip sạch |
| 4 Polish | film grade, grain, vignette, tối ưu | FPS ≥ 55; không lỗi khi replay 10 lần |

Sau mỗi vòng:

- Chụp screenshot Shot 1, 3, 5.
- Đo FPS trung bình 10s.
- Đếm object/particle; kiểm tra console.
- Chỉ sửa 1–2 lỗi mỗi vòng.

### 8.7 Acceptance cutscene

- Đúng 7 shot, tổng 45–52s (±10%).
- Không crossfade dài; hard cut/fade 0.4s.
- Chủ thể 1/3 khung; có foreground.
- Skip hoạt động tức thì, không kẹt camera.
- Replay 10 lần không lỗi, không rò rỉ.
- FPS ≥ 55 trên laptop trường; audio khớp cue.
- Không dùng asset/nhạc của trailer gốc.

---

## 9. LỘ TRÌNH THỰC HIỆN

| Phase | Nội dung | Thời gian | Deliverable |
|---|---|---|---|
| 0 | Chốt account/budget; backup; cài ffmpeg; tạo palette/license | 0.5 ngày | `palette.json`, `ASSET_LICENSES.md`, môi trường sẵn sàng |
| 1 | Import MCP + plugin; chạy audit baseline | 0.5–1 ngày | `opencode.jsonc`, plugin, báo cáo audit |
| 2 | SFX/BGM: generate → chọn → hậu kỳ → tích hợp | 2–3 ngày | 20+ SFX, 4 BGM, AudioManager mới |
| 3 | Sprite/VFX: boss/staff/VFX sheet | 2–3 ngày | asset đã duyệt, animation registry |
| 4 | Boss feel + movement juice | 2 ngày | hitstop, phase 2, guard QTE (optional) |
| 5 | Cutscene: director, 7 shot, chest/portal | 3–4 ngày | intro 52s + cutscene ngắn |
| 6 | QA/Playwright + build/deploy | 1 ngày | screenshot, FPS report, build xanh |

**Tổng:** ~10–14 ngày làm đầy đủ; **3–5 ngày** nếu chỉ làm boss + 2 cutscene ngắn, chưa có intro 52s.

---

## 10. RỦI RO & GIẢM THIỂU

| Rủi ro | Giảm thiểu |
|---|---|
| Build ghi đè audio AI | Guard `fs.existsSync` + `FORCE_FALLBACK_AUDIO` |
| Asset AI lệch style | Palette lock + reference image + audit + Aseprite cleanup |
| Pixel art bị mờ | Nearest-neighbor, đúng frame size, không scale lẻ |
| MCP async treo | Timeout dài, poll, batch; không chạy trong build |
| Context bloat | Code Mode, chỉ bật server cần; disable server phụ |
| Vượt budget | Batch nhỏ, free QA, `get_balance`, không auto-generate |
| Cutscene 52s làm lớp học chán | Skip rõ ràng; chỉ auto-play lần đầu; có nút replay |
| Camera 2D giật pixel | Tắt `roundPixels` khi pan chậm, bật lại khi gameplay |
| Post FX tụt FPS | Shader nhẹ; quality toggle; giảm particle; đo trên máy trường |
| Bản quyền | Chỉ dùng asset tự generate; lưu license; không dùng trailer gốc |

---

## 11. CÂU HỎI CẦN CHỐT TRƯỚC KHI CÀI

1. **Budget/account:** Free trial hay mua gói 1 tháng (~$18: PixelLab $12 + ElevenLabs $6)?  
2. **Scope cutscene:** Chỉ nâng chest/portal, hay làm thêm intro 45–52s?  
3. **Boss movement:** Chỉ juice điện ảnh, hay thêm Guard QTE bằng Space?  
4. **Aseprite:** Có sẵn / muốn mua ($19.99) hay bỏ qua, dùng PixelLab + audit script?

---

## 12. TRẠNG THÁI THỰC HIỆN & VIỆC CẦN LÀM

### Đã xong (11/12/2026)

- [x] `opencode.jsonc` với PixelLab, ElevenLabs, Playwright; Freesound/Retro Diffusion để disabled.
- [x] Plugin `pixel-asset-lab` + tool `assets_audit` + command `/assets-audit`.
- [x] `scripts/asset_audit.py`: PNG frame/palette/alpha + WAV peak/RMS/DC/clipping/loop + license.
- [x] `src/data/palette.json` (24 màu khóa) + `assets_manifest.json`.
- [x] `ASSET_LICENSES.md` + `.env.example` + thư mục `public/assets/generated/`.
- [x] Guard chống ghi đè audio: `FORCE_FALLBACK_AUDIO=1` mới regenerate.
- [x] Audit baseline: **0 fail**, 9 warn (DC offset ở audio procedural; không chặn build).
- [x] `AudioManager` mới: bus, ducking fade, crossfade, cooldown, max voices, variation, mute lưu localStorage.
- [x] Footstep dùng variation + cooldown + max 2 voices; `tsc` và `npm run build` xanh; browser test không lỗi console.

### Blocker cần user xử lý

1. **PixelLab token:** đăng nhập https://pixellab.ai/signin → lấy API token → đặt biến `PIXELLAB_API_TOKEN` → khởi động lại OpenCode.
2. **ElevenLabs:** mở `/mcps` → chọn `elevenlabs` → đăng nhập OAuth (free account).
3. **Freesound (tùy chọn):** lấy key tại https://freesound.org/apiv2/apply nếu muốn fallback CC0.

### Việc làm ngay sau khi có auth

1. Gọi `get_balance`, xác minh quyền `pixelart_workbench`/`vfx_workbench` trên account free.
2. Nếu workbench bị khóa: giữ VFX procedural, dùng 40 fast gen cho boss/staff/background; SFX dùng ElevenLabs.
3. Generate 3 VFX thử nghiệm (impact, charge, portal) + 3 SFX thử nghiệm.
4. Duyệt style/palette trước khi generate hàng loạt.
5. Bắt đầu Phase 4 (boss hitstop/phase 2/Guard QTE) và Phase 5 (CinematicDirector + intro 52s).

> **Lưu ý license:** ElevenLabs free tier chỉ dùng cho mục đích học tập, không thương mại; ghi rõ trong `ASSET_LICENSES.md`. PixelLab `create_sound_effect` yêu cầu tier 2 nên không nằm trong phương án free.
