"""Build Tab Duck with the Python standard library. No downloads or bundler."""
import json
import shutil
from pathlib import Path
from zipfile import ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "extension"
DIST = ROOT / "dist"
UNPACKED = DIST / "tab-duck"


def main():
    manifest = json.loads((SOURCE / "manifest.json").read_text(encoding="utf-8"))
    version = manifest["version"]
    if version != json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]:
        raise ValueError("The manifest and package versions differ.")
    names = [
        "manifest.json", "worker.js", "model.js", "fade.js", "site.js",
        "mixer.js", "mixer.html", "popup.js", "popup.css", "popup.html",
    ]
    for state in ("disabled", "standby", "ducking"):
        names.extend(f"icons/{state}-{size}.png" for size in (16, 24, 32, 48, 128))
    files = {name: (SOURCE / name).read_bytes() for name in names}
    files["LICENSE"] = (ROOT / "LICENSE").read_bytes()
    if UNPACKED.exists():
        shutil.rmtree(UNPACKED)
    UNPACKED.mkdir(parents=True)
    archive = DIST / f"tab-duck-{version}.zip"
    with ZipFile(archive, "w") as release:
        for name, data in sorted(files.items()):
            path = UNPACKED / name
            path.parent.mkdir(exist_ok=True)
            path.write_bytes(data)
            # Fixed date, permissions and uncompressed bytes on every platform.
            entry = ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            release.writestr(entry, data)
    print(UNPACKED)
    print(archive)


if __name__ == "__main__":
    main()
