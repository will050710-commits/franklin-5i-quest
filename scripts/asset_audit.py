#!/usr/bin/env python3
"""Pixel/SFX asset auditor for the Unit 5I game.

Checks:
  PNG  dimensions, frame grid, empty frames, unique colors, palette drift,
       semi-transparent (anti-aliased) pixels.
  WAV  sample rate, channels, duration, peak, RMS, DC offset, clipping,
       leading/trailing silence, loop seam.
  TXT  generated assets must be listed in ASSET_LICENSES.md.

Usage:
  py -3 scripts/asset_audit.py --root public/assets
  py -3 scripts/asset_audit.py --root public/assets --strict --json

Exit codes:
  0  report mode (default) or strict mode with no failures
  1  strict mode found failures (or --fail-on-warn found warnings)
  2  invalid input / unreadable manifest / missing Pillow
"""

from __future__ import annotations

import argparse
import json
import math
import struct
import sys
import wave
from datetime import datetime, timezone
from pathlib import Path

try:
    from PIL import Image
except ImportError:  # pragma: no cover - environment guard
    print(
        "ERROR: Pillow is required. Install with: py -3 -m pip install Pillow",
        file=sys.stderr,
    )
    raise SystemExit(2)

REPO_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_ROOT = REPO_ROOT / "public" / "assets"
DEFAULT_MANIFEST = REPO_ROOT / "assets_manifest.json"
DEFAULT_PALETTE = REPO_ROOT / "src" / "data" / "palette.json"
DEFAULT_LICENSES = REPO_ROOT / "ASSET_LICENSES.md"

SEVERITY_RANK = {"ok": 0, "warn": 1, "fail": 2}
RANK_SEVERITY = {0: "ok", 1: "warn", 2: "fail"}


def read_json(path: Path, fallback):
    if not path.exists():
        return fallback
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise SystemExit(f"ERROR: invalid JSON in {path}: {exc}")


def find_rules(rules: dict, rel: str) -> dict:
    """Exact path wins; otherwise the longest matching directory prefix."""
    if not rules:
        return {}
    if rel in rules:
        return dict(rules[rel])

    best_key = ""
    for key in rules:
        if key.endswith("/") and rel.startswith(key) and len(key) > len(best_key):
            best_key = key
    return dict(rules[best_key]) if best_key else {}


def worst_status(issues: list[dict]) -> str:
    rank = 0
    for issue in issues:
        rank = max(rank, SEVERITY_RANK[issue["severity"]])
    return RANK_SEVERITY[rank]


def load_palette(path: Path) -> tuple[set[tuple[int, int, int]], list[str]]:
    data = read_json(path, [])
    colors: list[str] = []
    if isinstance(data, dict):
        data = data.get("colors", [])
    if isinstance(data, list):
        colors = [str(item) for item in data if isinstance(item, str)]

    parsed: set[tuple[int, int, int]] = set()
    for value in colors:
        raw = value.strip().lstrip("#")
        if len(raw) == 6:
            try:
                parsed.add(tuple(int(raw[i : i + 2], 16) for i in (0, 2, 4)))
            except ValueError:
                continue
    return parsed, colors


def analyze_png(
    path: Path,
    rel: str,
    rules: dict,
    defaults: dict,
    palette: set[tuple[int, int, int]],
) -> dict:
    issues: list[dict] = []

    with Image.open(path) as image:
        image.load()
        rgba = image.convert("RGBA")

    width, height = rgba.size
    if width <= 0 or height <= 0:
        issues.append({"severity": "fail", "message": "image has zero dimensions"})
        return {
            "path": rel,
            "kind": "png",
            "status": "fail",
            "issues": issues,
            "metrics": {"width": width, "height": height},
            "summary": f"{width}x{height}",
        }

    raw = rgba.tobytes()
    total_pixels = width * height
    opaque_pixels = 0
    semi_pixels = 0
    colors: set[tuple[int, int, int]] = set()
    off_palette_pixels = 0
    off_palette_colors: set[tuple[int, int, int]] = set()

    for offset in range(0, len(raw), 4):
        red, green, blue, alpha = raw[offset : offset + 4]
        if alpha == 0:
            continue
        opaque_pixels += 1
        rgb = (red, green, blue)
        colors.add(rgb)
        if alpha < 255:
            semi_pixels += 1
        if palette and rgb not in palette:
            off_palette_pixels += 1
            off_palette_colors.add(rgb)

    frame_width = int(rules.get("frameWidth") or 0)
    frame_height = int(rules.get("frameHeight") or 0)
    frame_count = None
    empty_frames: list[int] = []
    check_empty_frames = bool(rules.get("checkEmptyFrames", True))

    if frame_width and frame_height:
        if width % frame_width != 0 or height % frame_height != 0:
            issues.append(
                {
                    "severity": "fail",
                    "message": (
                        f"frame size {frame_width}x{frame_height} does not divide "
                        f"image {width}x{height}"
                    ),
                }
            )
        else:
            cols = width // frame_width
            rows = height // frame_height
            frame_count = cols * rows
            if check_empty_frames:
                alpha_channel = rgba.getchannel("A")
                for index in range(frame_count):
                    x = (index % cols) * frame_width
                    y = (index // cols) * frame_height
                    if (
                        alpha_channel.crop(
                            (x, y, x + frame_width, y + frame_height)
                        ).getbbox()
                        is None
                    ):
                        empty_frames.append(index)
            if empty_frames:
                shown = ", ".join(str(index) for index in empty_frames[:8])
                suffix = "..." if len(empty_frames) > 8 else ""
                issues.append(
                    {
                        "severity": "warn",
                        "message": f"{len(empty_frames)} empty frame(s): {shown}{suffix}",
                    }
                )

    unique_colors = len(colors)
    max_colors = int(rules.get("maxColors", defaults["maxColors"]))
    if max_colors and unique_colors > max_colors:
        issues.append(
            {
                "severity": "warn",
                "message": f"{unique_colors} colors exceeds max {max_colors}",
            }
        )

    semi_ratio = semi_pixels / total_pixels if total_pixels else 0.0
    max_semi_ratio = rules.get("maxSemiRatio")
    if max_semi_ratio is not None and semi_ratio > float(max_semi_ratio):
        issues.append(
            {
                "severity": "warn",
                "message": (
                    f"semi-transparent pixels {semi_ratio * 100:.1f}% exceeds "
                    f"{float(max_semi_ratio) * 100:.1f}%"
                ),
            }
        )

    off_palette_ratio = off_palette_pixels / opaque_pixels if opaque_pixels else 0.0
    max_off_palette_ratio = rules.get("maxOffPaletteRatio")
    if palette and max_off_palette_ratio is not None and off_palette_ratio > float(
        max_off_palette_ratio
    ):
        issues.append(
            {
                "severity": "warn",
                "message": (
                    f"palette drift {off_palette_ratio * 100:.1f}% "
                    f"({len(off_palette_colors)} unique off-palette colors) exceeds "
                    f"{float(max_off_palette_ratio) * 100:.1f}%"
                ),
            }
        )

    alpha_bbox = rgba.getchannel("A").getbbox()
    parts = [f"{width}x{height}"]
    if frame_count is not None:
        parts.append(f"frames={frame_count}")
    parts.append(f"colors={unique_colors}")
    parts.append(f"semi={semi_ratio * 100:.1f}%")
    if palette:
        parts.append(f"off-palette={off_palette_pixels}")

    return {
        "path": rel,
        "kind": "png",
        "status": worst_status(issues),
        "issues": issues,
        "summary": " | ".join(parts),
        "metrics": {
            "width": width,
            "height": height,
            "frameWidth": frame_width or None,
            "frameHeight": frame_height or None,
            "frameCount": frame_count,
            "emptyFrames": empty_frames,
            "uniqueColors": unique_colors,
            "opaquePixels": opaque_pixels,
            "semiTransparentPixels": semi_pixels,
            "semiTransparentRatio": round(semi_ratio, 4),
            "offPalettePixels": off_palette_pixels,
            "offPaletteUniqueColors": len(off_palette_colors),
            "alphaBBox": list(alpha_bbox) if alpha_bbox else None,
        },
    }


def analyze_wav(path: Path, rel: str, rules: dict, defaults: dict) -> dict:
    issues: list[dict] = []

    try:
        with wave.open(str(path), "rb") as wav:
            channels = wav.getnchannels()
            sample_width = wav.getsampwidth()
            sample_rate = wav.getframerate()
            frame_count = wav.getnframes()
            raw = wav.readframes(frame_count)
    except (wave.Error, EOFError) as exc:
        issues.append({"severity": "fail", "message": f"unreadable WAV: {exc}"})
        return {
            "path": rel,
            "kind": "wav",
            "status": "fail",
            "issues": issues,
            "metrics": {},
            "summary": "unreadable",
        }

    duration = frame_count / sample_rate if sample_rate else 0.0

    if sample_width != 2:
        issues.append(
            {
                "severity": "warn",
                "message": f"{sample_width * 8}-bit samples are not analyzed (16-bit expected)",
            }
        )
        return {
            "path": rel,
            "kind": "wav",
            "status": worst_status(issues),
            "issues": issues,
            "summary": f"{sample_rate}Hz {channels}ch | {duration:.2f}s | 16-bit expected",
            "metrics": {
                "sampleRate": sample_rate,
                "channels": channels,
                "sampleWidth": sample_width,
                "duration": round(duration, 3),
            },
        }

    sample_count = len(raw) // 2
    samples = struct.unpack(f"<{sample_count}h", raw) if sample_count else ()

    peak = 0.0
    square_sum = 0.0
    dc_sum = 0.0
    clipped = 0
    for value in samples:
        absolute = abs(value)
        if absolute > peak:
            peak = absolute
        square_sum += value * value
        dc_sum += value
        if absolute >= 32767:
            clipped += 1

    peak_norm = peak / 32768.0
    rms_norm = math.sqrt(square_sum / sample_count) / 32768.0 if sample_count else 0.0
    dc_norm = dc_sum / sample_count / 32768.0 if sample_count else 0.0
    peak_db = 20 * math.log10(peak_norm) if peak_norm > 0 else -120.0
    rms_db = 20 * math.log10(rms_norm) if rms_norm > 0 else -120.0

    silence_threshold = int(32768 * (10 ** (-60 / 20)))
    first_loud = sample_count
    last_loud = -1
    for index, value in enumerate(samples):
        if abs(value) > silence_threshold:
            if first_loud == sample_count:
                first_loud = index
            last_loud = index

    if last_loud < 0:
        lead_ms = duration * 1000
        tail_ms = duration * 1000
    else:
        first_frame = first_loud // channels
        last_frame = last_loud // channels
        lead_ms = (first_frame / sample_rate) * 1000 if sample_rate else 0.0
        tail_ms = ((frame_count - 1 - last_frame) / sample_rate) * 1000 if sample_rate else 0.0

    expected_rate = int(rules.get("sampleRate", defaults.get("sampleRate", 0)) or 0)
    if expected_rate and sample_rate != expected_rate:
        severity = "fail" if rules.get("strictSampleRate") else "warn"
        issues.append(
            {
                "severity": severity,
                "message": f"sample rate {sample_rate} Hz != expected {expected_rate} Hz",
            }
        )

    expected_channels = int(rules.get("channels", defaults.get("channels", 0)) or 0)
    if expected_channels and channels != expected_channels:
        issues.append(
            {
                "severity": "warn",
                "message": f"{channels} channel(s) != expected {expected_channels}",
            }
        )

    peak_max = rules.get("peakMaxDbfs", defaults.get("peakMaxDbfs"))
    if peak_max is not None and peak_db > float(peak_max):
        issues.append(
            {
                "severity": "fail",
                "message": f"peak {peak_db:.1f} dBFS exceeds {float(peak_max):.1f} dBFS",
            }
        )

    if clipped:
        issues.append(
            {
                "severity": "fail",
                "message": f"{clipped} clipped sample(s) at full scale",
            }
        )

    if sample_count and peak_db < -50:
        issues.append(
            {
                "severity": "warn",
                "message": f"near-silent file (peak {peak_db:.1f} dBFS)",
            }
        )

    if abs(dc_norm) > 0.02:
        issues.append(
            {
                "severity": "warn",
                "message": f"DC offset {dc_norm:+.4f} exceeds +/-0.02",
            }
        )

    max_lead = rules.get("maxLeadSilenceMs")
    if max_lead is not None and lead_ms > float(max_lead):
        issues.append(
            {
                "severity": "warn",
                "message": f"leading silence {lead_ms:.0f}ms exceeds {float(max_lead):.0f}ms",
            }
        )

    max_tail = rules.get("maxTailSilenceMs")
    if max_tail is not None and tail_ms > float(max_tail):
        issues.append(
            {
                "severity": "warn",
                "message": f"trailing silence {tail_ms:.0f}ms exceeds {float(max_tail):.0f}ms",
            }
        )

    seam_delta = None
    if rules.get("checkLoopSeam") and sample_count >= channels:
        first_sample = samples[0]
        last_sample = samples[-channels]
        seam_delta = abs(first_sample - last_sample) / 32768.0
        if seam_delta > 0.02:
            issues.append(
                {
                    "severity": "warn",
                    "message": f"loop seam jump {seam_delta:.4f} exceeds 0.02",
                }
            )

    summary = (
        f"{sample_rate}Hz {channels}ch | {duration:.2f}s | "
        f"peak={peak_db:.1f} | rms={rms_db:.1f}"
    )
    return {
        "path": rel,
        "kind": "wav",
        "status": worst_status(issues),
        "issues": issues,
        "summary": summary,
        "metrics": {
            "sampleRate": sample_rate,
            "channels": channels,
            "sampleWidth": sample_width,
            "frames": frame_count,
            "duration": round(duration, 3),
            "peakDbfs": round(peak_db, 2),
            "rmsDbfs": round(rms_db, 2),
            "dcOffset": round(dc_norm, 6),
            "clippedSamples": clipped,
            "leadingSilenceMs": round(lead_ms, 1),
            "trailingSilenceMs": round(tail_ms, 1),
            "loopSeamDelta": round(seam_delta, 6) if seam_delta is not None else None,
        },
    }


def human_report(result: dict) -> str:
    lines: list[str] = []
    lines.append("=== PIXEL ASSET AUDIT ===")
    lines.append(f"root: {result['root']}")
    palette = result["palette"]
    if palette["loaded"]:
        lines.append(f"palette: {palette['colors']} colors ({palette['path']})")
    else:
        lines.append(f"palette: not loaded ({palette['path']})")

    for kind, label in (("png", "PNG"), ("wav", "WAV")):
        files = [item for item in result["files"] if item["kind"] == kind]
        lines.append("")
        lines.append(f"{label} ({len(files)}):")
        if not files:
            lines.append("  (none)")
            continue
        for item in files:
            tag = item["status"].upper().rjust(4)
            lines.append(f"  {tag}  {item['path']:<36} {item['summary']}")
            for issue in item["issues"]:
                lines.append(f"        - {issue['severity'].upper()}: {issue['message']}")

    summary = result["summary"]
    lines.append("")
    lines.append(
        f"Summary: {summary['files']} file(s), {summary['fail']} fail, "
        f"{summary['warn']} warn, {summary['ok']} ok"
    )

    license_info = result["license"]
    if license_info["enforced"]:
        if license_info["missing"]:
            lines.append(
                "License: MISSING entries for " + ", ".join(license_info["missing"])
            )
        else:
            lines.append("License: all generated assets are listed")

    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description="Audit pixel-art and audio assets")
    parser.add_argument("--root", default=str(DEFAULT_ROOT), help="asset root directory")
    parser.add_argument("--manifest", default=str(DEFAULT_MANIFEST), help="manifest JSON")
    parser.add_argument("--palette", default=str(DEFAULT_PALETTE), help="palette JSON")
    parser.add_argument("--licenses", default=str(DEFAULT_LICENSES), help="license manifest")
    parser.add_argument("--max-colors", type=int, default=64, help="fallback color cap")
    parser.add_argument("--json", action="store_true", help="print JSON instead of text")
    parser.add_argument("--strict", action="store_true", help="exit 1 when failures exist")
    parser.add_argument("--fail-on-warn", action="store_true", help="exit 1 on warnings too")
    args = parser.parse_args()

    root = Path(args.root).resolve()
    if not root.is_dir():
        print(f"ERROR: asset root not found: {root}", file=sys.stderr)
        return 2

    manifest = read_json(Path(args.manifest), {})
    palette_path = Path(args.palette)
    palette, palette_colors = load_palette(palette_path)
    defaults = {"maxColors": args.max_colors}

    files = sorted(
        path
        for path in root.rglob("*")
        if path.is_file() and path.suffix.lower() in {".png", ".wav"}
    )

    results: list[dict] = []
    for path in files:
        rel = path.relative_to(root).as_posix()
        if path.suffix.lower() == ".png":
            rules = find_rules(manifest.get("png", {}), rel)
            results.append(analyze_png(path, rel, rules, defaults, palette))
        else:
            audio_rules = manifest.get("audio", {})
            rules = {**audio_rules.get("default", {}), **find_rules(audio_rules, rel)}
            results.append(analyze_wav(path, rel, rules, {}))

    license_cfg = manifest.get("license", {})
    enforce_prefixes = license_cfg.get("enforcePrefixes", [])
    license_path = Path(args.licenses)
    license_text = license_path.read_text(encoding="utf-8") if license_path.exists() else ""
    missing: list[str] = []
    if enforce_prefixes and license_text:
        for item in results:
            rel = item["path"]
            if any(rel.startswith(prefix) for prefix in enforce_prefixes):
                if rel not in license_text and Path(rel).name not in license_text:
                    missing.append(rel)
                    item["issues"].append(
                        {
                            "severity": "fail",
                            "message": "missing from ASSET_LICENSES.md",
                        }
                    )
                    item["status"] = worst_status(item["issues"])

    summary = {"files": len(results), "ok": 0, "warn": 0, "fail": 0}
    for item in results:
        summary[item["status"]] += 1

    result = {
        "root": str(root),
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "palette": {
            "path": str(palette_path),
            "loaded": bool(palette_colors),
            "colors": len(palette_colors),
        },
        "license": {
            "path": str(license_path),
            "enforced": bool(enforce_prefixes and license_text),
            "missing": missing,
        },
        "files": results,
        "summary": summary,
    }

    if args.json:
        print(json.dumps(result, indent=2, ensure_ascii=False))
    else:
        print(human_report(result))

    if args.fail_on_warn and summary["warn"] > 0:
        return 1
    if args.strict and summary["fail"] > 0:
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
