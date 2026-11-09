"""Count images and boxes per class in ShelfLife's dataset, flagging classes that need more data.

Usage: python ml/scripts/dataset_stats.py [--min 100]
"""
import argparse
from collections import Counter
from pathlib import Path

from classes import load_classes


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--root", type=Path, default=Path("ml/datasets/food"))
    p.add_argument("--min", type=int, default=100, help="target boxes per class in train")
    args = p.parse_args()

    inv = {v: k for k, v in load_classes().items()}
    for split in ("train", "val", "test"):
        lbl_dir = args.root / "labels" / split
        files = list(lbl_dir.glob("*.txt")) if lbl_dir.exists() else []
        boxes = Counter()
        for f in files:
            for line in f.read_text().splitlines():
                if line.strip():
                    boxes[int(line.split()[0])] += 1
        print(f"\n[{split}] {len(files)} images, {sum(boxes.values())} boxes")
        if split == "train":
            for cid, name in sorted(inv.items()):
                n = boxes[cid]
                flag = "  <-- needs more" if n < args.min else ""
                print(f"  {cid:>2} {name:12} {n:>5}{flag}")


if __name__ == "__main__":
    main()
