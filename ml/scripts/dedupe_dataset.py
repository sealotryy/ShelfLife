"""Remove duplicate photos from the merged dataset.

A photo that appears in both train and val/test lets the model "remember" test answers,
which makes the test score look better than real-world accuracy. This keeps one copy:
train copies win over val, val over test.

Usage:
    python ml/scripts/dedupe_dataset.py --dry-run
    python ml/scripts/dedupe_dataset.py
"""
import argparse
import json
from collections import Counter
from pathlib import Path

from remap_yolo_dataset import IMG_EXTS, image_hash

SPLIT_ORDER = ("train", "val", "test")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--root", type=Path, default=Path("ml/datasets/food"))
    p.add_argument("--dry-run", action="store_true")
    args = p.parse_args()

    seen: dict[str, str] = {}   # hash -> split of the copy we keep
    removed = Counter()
    for split in SPLIT_ORDER:
        img_dir = args.root / "images" / split
        if not img_dir.is_dir():
            continue
        for img in sorted(img_dir.iterdir()):
            if img.suffix.lower() not in IMG_EXTS:
                continue
            h = image_hash(img)
            if h not in seen:
                seen[h] = split
                continue
            removed[f"{split} (copy of {seen[h]})"] += 1
            if not args.dry_run:
                img.unlink()
                (args.root / "labels" / split / (img.stem + ".txt")).unlink(missing_ok=True)

    for what, n in removed.most_common():
        print(f"  {what:24} {n}")
    print(f"{'Would remove' if args.dry_run else 'Removed'} {sum(removed.values())} duplicates")
    if not args.dry_run:
        # rebuild the hash cache used by remap_yolo_dataset.py
        (args.root / ".hashes.json").unlink(missing_ok=True)


if __name__ == "__main__":
    main()
