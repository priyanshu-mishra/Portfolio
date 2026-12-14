#!/usr/bin/env python3
"""
Build-time monocular depth map generator using Depth Anything V2 Small (Apache-2.0).
Runs locally on the owner's machine; outputs <= 150 KB resized color + 8-bit depth PNG
into public/depth/ so no depth model ever ships to visitors.

Usage:
  .venv/bin/python scripts/depth.py --input path/to/photo.jpg --name portrait
"""
import argparse
import io
from pathlib import Path

from PIL import Image, ImageOps
import torch
from transformers import AutoImageProcessor, AutoModelForDepthEstimation

MODEL_ID = "depth-anything/Depth-Anything-V2-Small-hf"


def save_within_budget(img: Image.Image, out_path: Path, fmt: str, max_bytes: int) -> int:
    if fmt == "PNG":
        for colors in (None, 256, 128, 64):
            cur = img.quantize(colors=colors) if colors else img
            buf = io.BytesIO()
            cur.save(buf, format="PNG", optimize=True)
            if buf.tell() <= max_bytes or colors == 64:
                out_path.write_bytes(buf.getvalue())
                return buf.tell()
    else:
        for quality in (86, 76, 66, 56, 46):
            buf = io.BytesIO()
            img.save(buf, format="WEBP", quality=quality, method=6)
            if buf.tell() <= max_bytes or quality == 46:
                out_path.write_bytes(buf.getvalue())
                return buf.tell()
    return out_path.stat().st_size


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate depth relief PNGs via Depth Anything V2 Small (Apache-2.0).")
    parser.add_argument("--input", required=True, type=Path, help="Input photo path")
    parser.add_argument("--name", required=True, help="Output slug (e.g. portrait, city-frankfurt)")
    parser.add_argument("--out", type=Path, default=Path("public/depth"), help="Output directory (default: public/depth)")
    parser.add_argument("--max-size", type=int, default=512, help="Max edge length in px (default: 512)")
    parser.add_argument("--max-kb", type=int, default=150, help="Max output size per file in KB (default: 150)")
    parser.add_argument("--skyline-boost", action="store_true", help="Suppress flat foreground water ramp and enhance distant skyline tower relief")
    args = parser.parse_args()

    src = ImageOps.exif_transpose(Image.open(args.input)).convert("RGB")
    src.thumbnail((args.max_size, args.max_size), Image.Resampling.LANCZOS)

    device = "mps" if torch.backends.mps.is_available() else "cpu"
    processor = AutoImageProcessor.from_pretrained(MODEL_ID)
    model = AutoModelForDepthEstimation.from_pretrained(MODEL_ID).to(device).eval()

    inputs = processor(images=src, return_tensors="pt").to(device)
    with torch.no_grad():
        predicted = model(**inputs).predicted_depth

    interp = torch.nn.functional.interpolate(
        predicted.unsqueeze(1),
        size=(src.height, src.width),
        mode="bicubic",
        align_corners=False,
    ).squeeze()
    lo, hi = float(interp.min()), float(interp.max())
    norm_f = ((interp - lo) / max(hi - lo, 1e-6)).clamp(0.0, 1.0)
    if args.skyline_boost:
        h_px, w_px = norm_f.shape
        # Convert image luminance on CPU tensor (h_px, w_px) in [0, 1]
        luma_t = torch.from_numpy(
            (torch.ByteTensor(list(src.convert("L").getdata())).numpy() / 255.0).reshape(h_px, w_px)
        ).to(norm_f.device, dtype=norm_f.dtype)
        row_std = norm_f.std(dim=1)
        y_coords = torch.linspace(0.0, 1.0, h_px, device=norm_f.device, dtype=norm_f.dtype).unsqueeze(1)
        # Attenuate smooth foreground water ramp in the bottom 36% of the frame
        water_rows = (y_coords > 0.64) & (row_std.unsqueeze(1) < 0.08)
        skyline_mask = (~water_rows) & (norm_f > 0.035)
        if skyline_mask.any():
            s_vals = norm_f[skyline_mask]
            s_lo, s_hi = float(s_vals.quantile(0.05)), float(s_vals.quantile(0.98))
            sky_rel = ((norm_f - s_lo) / max(s_hi - s_lo, 1e-4)).clamp(0.0, 1.0)
            # Combine normalized skyline depth with crisp illuminated tower facades
            edge_x = torch.zeros_like(luma_t)
            edge_x[:, 1:] = (luma_t[:, 1:] - luma_t[:, :-1]).abs()
            boosted = (0.72 * sky_rel + 0.28 * (0.65 * luma_t + 1.8 * edge_x).clamp(0.0, 1.0)).clamp(0.0, 1.0)
            boosted = 0.28 + 0.72 * boosted
            norm_f = torch.where(
                skyline_mask,
                boosted,
                torch.where(water_rows, (norm_f * 0.24).clamp(0.0, 0.22), norm_f * 0.15),
            )
    norm = (norm_f * 255.0).clamp(0, 255).byte().cpu().numpy()
    depth_img = Image.fromarray(norm, mode="L")

    args.out.mkdir(parents=True, exist_ok=True)
    max_bytes = args.max_kb * 1024
    color_path = args.out / f"{args.name}-color.webp"
    depth_path = args.out / f"{args.name}-depth.png"
    c_bytes = save_within_budget(src, color_path, "WEBP", max_bytes)
    d_bytes = save_within_budget(depth_img, depth_path, "PNG", max_bytes)
    print(f"{args.name}: {src.width}x{src.height} -> color {c_bytes/1024:.1f} KB ({color_path}), depth {d_bytes/1024:.1f} KB ({depth_path})")


if __name__ == "__main__":
    main()
