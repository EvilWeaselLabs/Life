"""Draws the app icons (a sun rising over a horizon on a dark tile) as PNGs using only the standard library."""
import os
import struct
import zlib

BG = (11, 11, 12)
SUN = (245, 180, 83)
LINE = (236, 235, 230)
HORIZON = 0.62
SUN_R = 0.22
LINE_T = 0.022
LINE_X = (0.18, 0.82)
SAMPLES = 4


def colour(x, y):
    """Colour at a point, with x and y as fractions of the icon."""
    if LINE_X[0] <= x <= LINE_X[1] and HORIZON <= y <= HORIZON + LINE_T:
        return LINE
    if y < HORIZON and (x - 0.5) ** 2 + (y - HORIZON) ** 2 <= SUN_R ** 2:
        return SUN
    return BG


def draw(size):
    px = []
    for j in range(size):
        row = []
        for i in range(size):
            acc = [0, 0, 0]
            for sj in range(SAMPLES):
                for si in range(SAMPLES):
                    c = colour((i + (si + 0.5) / SAMPLES) / size, (j + (sj + 0.5) / SAMPLES) / size)
                    for k in range(3):
                        acc[k] += c[k]
            row.append(tuple(round(a / SAMPLES ** 2) for a in acc))
        px.append(row)
    return px


def write_png(path, px):
    h = len(px)
    w = len(px[0])
    raw = b''.join(b'\x00' + bytes(c for p in row for c in p) for row in px)

    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data) & 0xffffffff)

    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0))
    png += chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(png)


if __name__ == '__main__':
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'icons')
    os.makedirs(out, exist_ok=True)
    for s in (180, 192, 512):
        write_png(os.path.join(out, 'icon-%d.png' % s), draw(s))
