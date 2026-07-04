"""Render AURUM PWA icons (nested gold diamonds on onyx) with Pillow."""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

ICONS_DIR = Path(__file__).resolve().parent.parent / "icons"
ONYX = (10, 10, 15, 255)
GOLD_BRIGHT = (246, 226, 122, 255)
GOLD = (212, 175, 55, 255)
GOLD_DEEP = (138, 109, 31, 255)


def diamond_points(center: float, radius: float) -> list[tuple[float, float]]:
    return [
        (center, center - radius),
        (center + radius, center),
        (center, center + radius),
        (center - radius, center),
    ]


def render_icon(edge_px: int, content_scale: float, target_name: str) -> None:
    # Render at 4x and downscale for smooth diagonal edges (Pillow has no AA polygons).
    supersample = 4
    canvas_px = edge_px * supersample
    icon_canvas = Image.new("RGBA", (canvas_px, canvas_px), ONYX)
    drawer = ImageDraw.Draw(icon_canvas)

    center = canvas_px / 2
    outer_radius = canvas_px * 0.42 * content_scale
    ring_width = int(canvas_px * 0.028 * content_scale)

    # Vertical gold gradient fill inside the inner diamond, clipped by a mask
    inner_radius = outer_radius * 0.58
    gradient_mask = Image.new("L", (canvas_px, canvas_px), 0)
    ImageDraw.Draw(gradient_mask).polygon(diamond_points(center, inner_radius), fill=255)
    gradient_fill = Image.new("RGBA", (canvas_px, canvas_px), ONYX)
    gradient_drawer = ImageDraw.Draw(gradient_fill)
    top_y = center - inner_radius
    for row_offset in range(int(inner_radius * 2) + 1):
        blend = row_offset / (inner_radius * 2)
        row_color = tuple(
            int(GOLD_BRIGHT[channel] + (GOLD_DEEP[channel] - GOLD_BRIGHT[channel]) * blend)
            for channel in range(3)
        ) + (255,)
        gradient_drawer.line(
            [(center - inner_radius, top_y + row_offset), (center + inner_radius, top_y + row_offset)],
            fill=row_color,
        )
    icon_canvas.paste(gradient_fill, mask=gradient_mask)

    drawer.polygon(diamond_points(center, outer_radius), outline=GOLD, width=ring_width)

    final_icon = icon_canvas.resize((edge_px, edge_px), Image.LANCZOS)
    ICONS_DIR.mkdir(parents=True, exist_ok=True)
    final_icon.save(ICONS_DIR / target_name)
    print(f"saved {target_name}")


if __name__ == "__main__":
    render_icon(192, 1.0, "icon-192.png")
    render_icon(512, 1.0, "icon-512.png")
    # Maskable icons need the mark inside the 80% safe zone.
    render_icon(512, 0.72, "icon-maskable-512.png")
