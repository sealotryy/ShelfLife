"""Zip the merged dataset (plus a ready-to-use data.yaml) for upload to Google Drive / Colab.

If there is no validation split, moves --val-frac of train images into val first
(a model can't be evaluated without one).

Usage: python ml/scripts/package_dataset.py            -> ml/food_dataset.zip
"""
import argparse
import random
import zipfile
from pathlib import Path

import yaml

from classes import FOOD_YAML, load_classes

IMG_EXTS = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}


def ensure_val(root: Path, frac: float):
    val_imgs = root / "images" / "val"
    if val_imgs.exists() and any(val_imgs.iterdir()):
        return
    train_imgs = sorted(p for p in (root / "images" / "train").iterdir() if p.suffix.lower() in IMG_EXTS)
    random.seed(0)
    moved = random.sample(train_imgs, max(1, int(len(train_imgs) * frac)))
    (root / "images" / "val").mkdir(parents=True, exist_ok=True)
    (root / "labels" / "val").mkdir(parents=True, exist_ok=True)
    for img in moved:
        lbl = root / "labels" / "train" / (img.stem + ".txt")
        img.rename(root / "images" / "val" / img.name)
        if lbl.exists():
            lbl.rename(root / "labels" / "val" / lbl.name)
    print(f"No val split found: moved {len(moved)} train images into val.")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--root", type=Path, default=Path("ml/datasets/food"))
    p.add_argument("--out", type=Path, default=Path("ml/food_dataset.zip"))
    p.add_argument("--val-frac", type=float, default=0.15)
    args = p.parse_args()

    ensure_val(args.root, args.val_frac)
    classes = load_classes()
    cfg = {
        "path": ".",  # notebook rewrites this to the unzip location
        "train": "images/train",
        "val": "images/val",
        "names": {i: n for n, i in sorted(classes.items(), key=lambda kv: kv[1])},
    }
    if (args.root / "images" / "test").exists():
        cfg["test"] = "images/test"

    n = 0
    with zipfile.ZipFile(args.out, "w", zipfile.ZIP_STORED) as z:  # images are already compressed
        z.writestr("data.yaml", yaml.safe_dump(cfg, sort_keys=False))
        for f in args.root.rglob("*"):
            if f.is_file() and f.parts[-3] in ("images", "labels"):
                z.write(f, f.relative_to(args.root))
                n += 1
    mb = args.out.stat().st_size / 1e6
    print(f"Wrote {args.out} ({n} files, {mb:.0f} MB). Upload it to Google Drive → MyDrive/shelflife/")


if __name__ == "__main__":
    main()
