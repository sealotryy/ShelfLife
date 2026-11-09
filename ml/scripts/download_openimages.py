"""Download Open Images V7 boxes for ShelfLife's foods and add them to our dataset.

Run in Colab (needs internet):
    !pip install fiftyone pyyaml
    !python ml/scripts/download_openimages.py --per-class 300

Each of our classes is checked against Open Images' official boxable class list;
foods Open Images doesn't have (e.g. tofu) are reported and skipped — get those
from Roboflow or your own photos.
"""
import argparse
import random
from collections import Counter
from pathlib import Path

import fiftyone as fo
import fiftyone.utils.openimages as fouo
import fiftyone.zoo as foz

from classes import load_classes

# Our class -> Open Images class name(s). Names not in the official list are skipped.
# NOTE: Open Images "Chicken" and "Fish" are the live animals, so they're excluded.
OI_NAMES = {
    "apple": ["Apple"], "banana": ["Banana"], "orange": ["Orange"],
    "lemon": ["Lemon"], "tomato": ["Tomato"], "potato": ["Potato"],
    "onion": ["Onion"], "carrot": ["Carrot"], "broccoli": ["Broccoli"],
    "bell_pepper": ["Bell pepper"], "cucumber": ["Cucumber"],
    "lettuce": ["Lettuce"], "avocado": ["Avocado"], "strawberry": ["Strawberry"],
    "grapes": ["Grape"], "egg": ["Egg (Food)", "Egg"], "milk": ["Milk"],
    "cheese": ["Cheese"], "bread": ["Bread"],
    "spinach": ["Spinach"], "pickles": ["Pickle"], "ham": ["Ham"],
    "bacon": ["Bacon"], "ketchup": ["Ketchup"], "mustard": ["Mustard"],
    "mayonnaise": ["Mayonnaise"],
}


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--per-class", type=int, default=300, help="max images per class")
    p.add_argument("--out", type=Path, default=Path("ml/datasets/food"))
    p.add_argument("--val-frac", type=float, default=0.15)
    args = p.parse_args()

    classes = load_classes()
    official = set(fouo.get_classes(version="v7"))

    oi_to_ours = {}
    for ours, candidates in OI_NAMES.items():
        if ours not in classes:
            continue
        hit = next((c for c in candidates if c in official), None)
        if hit:
            oi_to_ours[hit] = ours
        else:
            print(f"  not in Open Images: {ours} (tried {candidates})")
    missing = [c for c in classes if c not in oi_to_ours.values()]
    print(f"Open Images covers {len(oi_to_ours)}/{len(classes)} classes.")
    print(f"Get these elsewhere (Roboflow / own photos): {missing}\n")

    random.seed(0)
    counts, n_imgs = Counter(), Counter()
    seen = set()
    for oi_name, ours in oi_to_ours.items():
        ds = foz.load_zoo_dataset(
            "open-images-v7", split="train", label_types=["detections"],
            classes=[oi_name], max_samples=args.per_class, only_matching=True,
            dataset_name=f"oi-{ours}", shuffle=True, seed=0,
        )
        field = "ground_truth" if ds.has_field("ground_truth") else "detections"
        for sample in ds:
            if sample.filepath in seen:
                continue
            seen.add(sample.filepath)
            dets = sample[field].detections if sample[field] else []
            lines = []
            for d in dets:
                tgt = oi_to_ours.get(d.label)
                if tgt is None:
                    continue
                x, y, w, h = d.bounding_box  # relative top-left x, y, w, h
                lines.append(f"{classes[tgt]} {x + w/2:.6f} {y + h/2:.6f} {w:.6f} {h:.6f}")
                counts[tgt] += 1
            if not lines:
                continue
            split = "val" if random.random() < args.val_frac else "train"
            img_dir = args.out / "images" / split
            lbl_dir = args.out / "labels" / split
            img_dir.mkdir(parents=True, exist_ok=True)
            lbl_dir.mkdir(parents=True, exist_ok=True)
            src = Path(sample.filepath)
            stem = f"oi_{src.stem}"
            (img_dir / f"{stem}{src.suffix}").write_bytes(src.read_bytes())
            (lbl_dir / f"{stem}.txt").write_text("\n".join(lines) + "\n")
            n_imgs[split] += 1
        ds.delete()

    print(f"\nImages added: {dict(n_imgs)}")
    for name, n in counts.most_common():
        print(f"  {name:12} {n} boxes")


if __name__ == "__main__":
    main()
