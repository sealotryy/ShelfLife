"""Remove photos whose only labels are one box covering (almost) the whole photo.

Some source datasets are really classification sets: a pile of grapes or spinach with a
single box around the entire image. Other sources box every item. Mixing the two teaches
the model that a pile is one item, so it undercounts in crowded fridges.

Usage:
    python ml/scripts/drop_whole_photo_boxes.py            # report only
    python ml/scripts/drop_whole_photo_boxes.py --apply    # delete those photos and labels
"""
import argparse
from collections import Counter
from pathlib import Path

IMG_EXTS = (".jpg", ".jpeg", ".png", ".bmp", ".webp")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--data", type=Path, default=Path("ml/datasets/food"))
    p.add_argument("--max-area", type=float, default=0.8, help="box area (fraction of photo) counted as whole-photo")
    p.add_argument("--apply", action="store_true")
    args = p.parse_args()

    removed = Counter()
    for split in ("train", "val", "test"):
        for lbl in (args.data / "labels" / split).glob("*.txt"):
            rows = [l.split() for l in lbl.read_text().splitlines() if l.strip()]
            if not rows or not all(float(r[3]) * float(r[4]) > args.max_area for r in rows):
                continue
            removed[split] += 1
            if args.apply:
                for ext in IMG_EXTS:
                    (args.data / "images" / split / (lbl.stem + ext)).unlink(missing_ok=True)
                lbl.unlink()
    verb = "Removed" if args.apply else "Would remove"
    print(f"{verb} {sum(removed.values())} whole-photo-only photos: {dict(removed)}")
    if args.apply:
        (args.data / ".hashes.json").unlink(missing_ok=True)


if __name__ == "__main__":
    main()
