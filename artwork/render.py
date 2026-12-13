"""Build every icon from the unchanged, user-supplied Tab Duck PNG."""
import argparse
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
ICONS = HERE.parent / "extension" / "icons"
SIZES = (16, 24, 32, 48, 128)

# Luminance anchors preserve the original wing and lower-body shading.
# All body colors use the same area and the same unmodified alpha channel.
PALETTES = {
    "standby":  ("502c05", "1c975c", "3dbd76", "69d78c", "ceffdc"),
    "ducking":  ("502c05", "d15315", "f57a22", "ff9842", "ffe1af"),
    "disabled": ("372f29", "7c8589", "979fa5", "b4bbc0", "eeeeef"),
}


def connected(mask, seed):
    """Select only the filled region around the supplied interior pixel."""
    if mask.getpixel(seed) != 255:
        raise ValueError("Unexpected master image. Check the source PNG.")
    ImageDraw.floodfill(mask, seed, 128)
    return mask.point(lambda v: 255 if v == 128 else 0)


def cutout(master):
    alpha = master.getchannel("A")
    center = (master.width // 2, master.height // 2)
    # Ignore detached specks. Preserve the semi-transparent antialiased rim.
    silhouette = connected(alpha.point(lambda a: 255 if a > 8 else 0), center)
    alpha = ImageChops.multiply(alpha, silhouette.filter(ImageFilter.MaxFilter(3)))
    if alpha.getpixel((0, 0)):
        raise ValueError("Expected a transparent background.")
    master.putalpha(alpha)
    return master.crop(alpha.getbbox())


def channel_table(colors, index):
    levels = [48, 151, 181, 204, 255]
    values = [bytes.fromhex(color)[index] for color in colors]
    table = [values[0]] * levels[0]
    for a, b, low, high in zip(levels, levels[1:], values, values[1:]):
        table.extend(round(low + (high - low) * (x - a) / (b - a)) for x in range(a, b))
    return table + [values[-1]]


def recolor(duck, name):
    light = duck.convert("L")
    center = duck.width // 2, duck.height // 2
    # The dark contour isolates the orange bill. Preserve it and the eyes.
    body = connected(light.point(lambda v: 255 if v >= 72 else 0), center)
    colors = PALETTES[name]
    tint = Image.merge("RGB", [light.point(channel_table(colors, i)) for i in range(3)])
    original = duck.convert("RGB")
    if name == "disabled":
        original = Image.merge("RGB", [light] * 3)
    result = Image.composite(tint, original, body)
    result.putalpha(duck.getchannel("A"))
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="verify the committed PNGs in place")
    check = parser.parse_args().check
    ICONS.mkdir(exist_ok=True)
    with Image.open(HERE / "master.png") as image:
        duck = cutout(image.convert("RGBA"))
    side = max(duck.size)
    offsets = ((side - duck.width) // 2, (side - duck.height) // 2)
    masks = {}
    for state in PALETTES:
        square = Image.new("RGBA", (side, side))
        square.paste(recolor(duck, state), offsets)
        # Premultiplication prevents dark fringes from invisible RGB values.
        premultiplied = square.convert("RGBa")
        for size in SIZES:
            icon = premultiplied.resize((size, size), Image.Resampling.LANCZOS).convert("RGBA")
            path = ICONS / f"{state}-{size}.png"
            alpha = icon.getchannel("A").tobytes()
            if masks.setdefault(size, alpha) != alpha or any((alpha[0], alpha[-1], alpha[size - 1], alpha[-size])):
                raise ValueError(f"Unexpected silhouette in {path}")
            if check:
                with Image.open(path) as saved:
                    if saved.mode != "RGBA" or saved.size != icon.size or saved.tobytes() != icon.tobytes():
                        raise ValueError(f"{path} differs from the rendered master")
            else:
                icon.save(path, compress_level=9)
    print("Checked" if check else "Rendered", len(SIZES) * len(PALETTES), "icons")


if __name__ == "__main__":
    main()
