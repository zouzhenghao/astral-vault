from math import cos, sin, tau, exp
from pathlib import Path
import random
import struct

# Indexed-color GIF. Reset the LZW dictionary before its code width can grow.
WIDTH, HEIGHT, FRAMES = 128, 72, 32
rng = random.Random(1402)
stars = [(rng.randrange(WIDTH), rng.randrange(HEIGHT), rng.uniform(0, tau)) for _ in range(68)]

def data_blocks(data):
    return b''.join(bytes([len(data[i:i + 255])]) + data[i:i + 255]
                    for i in range(0, len(data), 255)) + b'\0'

def image_data(pixels):
    codes = []
    for start in range(0, len(pixels), 27):
        codes.append(32)
        codes.extend(pixels[start:start + 27])
    codes.append(33)
    packed = bytearray()
    bits = value = 0
    for code in codes:
        value |= code << bits
        bits += 6
        while bits >= 8:
            packed.append(value & 255)
            value >>= 8
            bits -= 8
    if bits:
        packed.append(value)
    return data_blocks(bytes(packed))

def frame(index):
    angle = tau * index / FRAMES
    pixels = bytearray(WIDTH * HEIGHT)
    for y in range(HEIGHT):
        for x in range(WIDTH):
            dx, dy = x - WIDTH / 2, y - HEIGHT / 2
            warped = dy - 7 * sin(dx / 17 + angle)
            strand = exp(-abs(warped) / 4) * (0.45 + 0.55 * cos(dx / 18 - angle) ** 2)
            grain = (sin(dx / 5 + dy / 8 - angle) + 1) * .5
            pixels[y * WIDTH + x] = int(min(31, (strand * 28 + grain * 2) * exp(-abs(dx) / 90)))
    for x, y, offset in stars:
        pixels[y * WIDTH + x] = max(pixels[y * WIDTH + x], 13 + int((sin(offset + angle) + 1) * 7))
    return image_data(pixels)

palette = bytes(component for i in range(32)
                for component in (min(255, i * 7), min(255, i * 5), min(255, i * 8)))
size = struct.pack('<HH', WIDTH, HEIGHT)
gif = bytearray(b'GIF89a' + size + b'\xf4\0\0' + palette)
gif += b'\x21\xff\x0bNETSCAPE2.0\x03\x01\x00\x00\x00'
for index in range(FRAMES):
    gif += b'\x21\xf9\x04\x04\x07\x00\x00\x00\x2c\0\0\0\0' + size + b'\0\x05'
    gif += frame(index)
gif += b';'
Path(__file__).with_name('media').joinpath('stellar-current.gif').write_bytes(gif)
