#!/usr/bin/env python3
"""Draw simple teal app icons. No university marks."""
import struct
import zlib
from pathlib import Path

TEAL = (14, 107, 87, 255)
CREAM = (244, 240, 230, 255)


def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)


def png(size, paint):
    raw = bytearray()
    for y in range(size):
        raw.append(0)
        for x in range(size):
            raw.extend(paint(x, y, size))
    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")


def rounded(size, radius, pad, bg):
    def paint(x, y, s):
        inset = pad
        if x < inset or y < inset or x >= s - inset or y >= s - inset:
            return bg
        nx, ny = x - inset, y - inset
        inner = s - inset * 2
        r = radius
        cx = min(max(nx, r), inner - 1 - r)
        cy = min(max(ny, r), inner - 1 - r)
        if (nx - cx) ** 2 + (ny - cy) ** 2 > r * r:
            return bg
        return mark(x, y, s)

    return paint


def mark(x, y, s):
    def blob(cx, cy, r, color):
        if (x - cx) ** 2 + (y - cy) ** 2 <= r * r:
            return color
        return None

    dots = [
        (0.50, 0.50, 0.11, CREAM),
        (0.30, 0.34, 0.035, CREAM),
        (0.68, 0.32, 0.035, CREAM),
        (0.66, 0.68, 0.035, CREAM),
        (0.33, 0.70, 0.035, CREAM),
    ]
    for px, py, pr, color in dots:
        hit = blob(s * px, s * py, s * pr, color)
        if hit:
            return hit
    return TEAL


def write(path, size, pad, radius, bg):
    path.write_bytes(png(size, rounded(size, radius, pad, bg)))


if __name__ == "__main__":
    out = Path(__file__).resolve().parents[1] / "public" / "icons"
    out.mkdir(parents=True, exist_ok=True)
    transparent = (0, 0, 0, 0)
    write(out / "icon-192.png", 192, 0, 42, TEAL)
    write(out / "icon-512.png", 512, 0, 112, TEAL)
    write(out / "icon-maskable-512.png", 512, 64, 88, TEAL)
    print("wrote", out)
