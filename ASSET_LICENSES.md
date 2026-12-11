# Asset License Manifest

Mọi asset trong `public/assets/` hiện được sinh bằng script của dự án hoặc tạo riêng cho dự án này.
Khi thêm asset từ MCP/AI hoặc nguồn ngoài, bắt buộc ghi vào bảng bên dưới **trước khi import vào game**.

## Asset hiện có (self-generated)

| Path | Nguồn | License | Ghi chú |
|---|---|---|---|
| `public/assets/audio/*.wav` | `scripts/generate_audio.mjs` | Self-generated | 22 file fallback procedural; có thể thay bằng SFX AI đã duyệt |
| `public/assets/sprites/*.png` | `scripts/generate_assets.py` | Self-generated | Pixel art procedural |
| `public/assets/tilesets/world_tileset.png` | `scripts/generate_assets.py` | Self-generated | Tileset 16×16 |
| `public/assets/ui/*.png` | `scripts/generate_assets.py` | Self-generated | UI 9-slice, seal, roller |
| `public/assets/maps/*.tmj` | Dự án | Self-generated | Tiled maps |

## Asset AI / bên thứ ba

| File | Tool | Account | Ngày | License | Prompt / nguồn |
|---|---|---|---|---|---|
| `public/assets/generated/vfx/vfx_guard.png` | PixelLab VFX (`POST /v2/vfx`, artist `lite`) | PixelLab trial (40 generations) | 2026-12-11 | PixelLab output — dự án tự tạo, dùng cho mục đích học tập | "a compact electric blue impact burst..." (64×64, 6 frame, 14fps, đã quantize về palette 24 màu); dùng làm shield Guard QTE |
| `assets-src/vfx/vfx_impact_test_source.png` | PixelLab VFX (raw) | PixelLab trial | 2026-12-11 | PixelLab output — source, không ship | Bản gốc trước khi quantize |

## Quy tắc

- **PixelLab:** chỉ dùng asset tạo từ account của dự án; ghi tier tại thời điểm tạo.
- **ElevenLabs:** free tier chỉ dùng cho mục đích học tập, không thương mại; ghi rõ "Free tier — educational".
- **Freesound:** chỉ dùng file CC0; ghi URL gốc và tác giả.
- **Retro Diffusion:** ghi model + ngày + license của plan đang dùng.
- Không dùng nhạc/asset từ trailer hoặc video tham khảo.
- Audit sẽ FAIL nếu file trong `public/assets/generated/` không có tên trong file này.
