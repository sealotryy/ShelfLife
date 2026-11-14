"""Merge a YOLO-format dataset (e.g. a Roboflow Universe export) into ShelfLife's dataset.

Boxes whose class is one of our foods are renumbered to our class IDs; everything
else is dropped. Images left with no boxes are skipped, and so are images already in the dataset
(many Roboflow projects are forks of each other; a photo in both train and test
would inflate the test score).

Usage:
    python ml/scripts/remap_yolo_dataset.py path/to/roboflow_export --prefix rf_fridge1
    python ml/scripts/remap_yolo_dataset.py path/to/export --dry-run   # just report the mapping
"""
import argparse
import json
import shutil
from collections import Counter
from pathlib import Path

import yaml
from PIL import Image

from classes import load_classes, to_shelflife

SPLIT_NAMES = {"train": "train", "valid": "val", "val": "val", "test": "test"}
IMG_EXTS = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}


def image_hash(path: Path) -> str:
    """Difference hash: identical for the same photo at a different size or JPEG quality."""
    with Image.open(path) as im:
        px = list(im.convert("L").resize((9, 8)).getdata())
    bits = "".join("1" if px[r * 9 + c] > px[r * 9 + c + 1] else "0" for r in range(8) for c in range(8))
    return f"{int(bits, 2):016x}"


def load_hashes(out: Path) -> dict[str, str]:
    """Hashes of every image already merged, cached in <out>/.hashes.json."""
    cache = out / ".hashes.json"
    hashes = json.loads(cache.read_text()) if cache.exists() else {}
    known = set(hashes.values())
    new = [img for img in (out / "images").rglob("*")
           if img.suffix.lower() in IMG_EXTS and img.name not in known]
    if new:
        print(f"Hashing {len(new)} existing images (one-time)...")
        for img in new:
            hashes[image_hash(img)] = img.name
        cache.write_text(json.dumps(hashes))
    return hashes


def main():
    p = argparse.ArgumentParser()
    p.add_argument("src", type=Path, help="dataset folder containing data.yaml")
    p.add_argument("--out", type=Path, default=Path("ml/datasets/food"))
    p.add_argument("--prefix", default=None, help="filename prefix to avoid collisions (default: folder name)")
    p.add_argument("--max-per-source", type=int, default=2,
                   help="Roboflow exports store several augmented copies of each photo "
                        "(name.rf.<hash>.jpg); keep at most this many per original photo")
    p.add_argument("--only-with", default="",
                   help="comma-separated ShelfLife classes; keep only images containing at least "
                        "one of them (to take a slice of a big dataset without unbalancing ours)")
    p.add_argument("--dry-run", action="store_true")
    args = p.parse_args()

    classes = load_classes()
    src_yaml = yaml.safe_load((args.src / "data.yaml").read_text())
    src_names = src_yaml["names"]
    if isinstance(src_names, dict):
        src_names = [src_names[k] for k in sorted(src_names, key=int)]

    id_map = {}  # source id -> our id
    print("Class mapping:")
    for i, name in enumerate(src_names):
        ours = to_shelflife(name, classes)
        print(f"  {name!r:28} -> {ours or '(dropped)'}")
        if ours:
            id_map[i] = classes[ours]
    if not id_map:
        raise SystemExit("No classes matched ShelfLife's list; add aliases in classes.py.")
    if args.dry_run:
        return

    prefix = args.prefix or args.src.name
    kept_imgs, box_counts = Counter(), Counter()
    hashes = load_hashes(args.out)
    dupes = 0
    per_source = Counter()
    inv = {v: k for k, v in classes.items()}
    only_with = {classes[c.strip()] for c in args.only_with.split(",") if c.strip()}

    for split_dir in args.src.iterdir():
        split = SPLIT_NAMES.get(split_dir.name)
        if not split or not (split_dir / "images").is_dir():
            continue
        out_img = args.out / "images" / split
        out_lbl = args.out / "labels" / split
        out_img.mkdir(parents=True, exist_ok=True)
        out_lbl.mkdir(parents=True, exist_ok=True)

        for i, img in enumerate((split_dir / "images").iterdir()):
            if img.suffix.lower() not in IMG_EXTS:
                continue
            lbl = split_dir / "labels" / (img.stem + ".txt")
            if not lbl.exists():
                continue
            lines = []
            for line in lbl.read_text().splitlines():
                parts = line.split()
                if len(parts) > 5 and len(parts) % 2 == 1:  # polygon row: use its bounding box
                    xs, ys = [float(v) for v in parts[1::2]], [float(v) for v in parts[2::2]]
                    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
                    parts = [parts[0], f"{(x0 + x1) / 2:.6f}", f"{(y0 + y1) / 2:.6f}",
                             f"{x1 - x0:.6f}", f"{y1 - y0:.6f}"]
                if len(parts) != 5:
                    continue
                src_id = int(parts[0])
                if src_id in id_map:
                    lines.append(" ".join([str(id_map[src_id])] + parts[1:]))
            if not lines:
                continue
            if only_with and not any(int(l.split()[0]) in only_with for l in lines):
                continue
            source = img.name.split(".rf.")[0]
            if per_source[source] >= args.max_per_source:
                continue
            h = image_hash(img)
            if h in hashes:
                dupes += 1
                continue
            stem = f"{prefix}_{split}_{i:06d}"
            shutil.copy2(img, out_img / (stem + img.suffix.lower()))
            (out_lbl / (stem + ".txt")).write_text("\n".join(lines) + "\n")
            hashes[h] = stem + img.suffix.lower()
            per_source[source] += 1
            for line in lines:
                box_counts[inv[int(line.split()[0])]] += 1
            kept_imgs[split] += 1

    (args.out / ".hashes.json").write_text(json.dumps(hashes))
    print(f"\nImages added: {dict(kept_imgs)}   duplicates skipped: {dupes}")
    print("Boxes added per class:")
    for name, n in box_counts.most_common():
        print(f"  {name:12} {n}")


if __name__ == "__main__":
    main()
