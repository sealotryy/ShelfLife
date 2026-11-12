"""Fine-tune a YOLO detector on the ShelfLife food dataset.

Run from the repo root:
    python ml/scripts/train.py                      # full run (yolo11s, 100 epochs)
    python ml/scripts/train.py --smoke              # ~2 min sanity check of the pipeline
    python ml/scripts/train.py --model yolo11n.pt --epochs 50 --batch 32
    python ml/scripts/train.py --resume runs/food/<name>/weights/last.pt

Outputs land in runs/food/<name>/ (weights/best.pt is the one to ship).
"""
import argparse
from pathlib import Path

import torch
from ultralytics import YOLO

REPO = Path(__file__).resolve().parents[2]
DATA = REPO / "ml" / "data" / "food.yaml"


def pick_device() -> str:
    if torch.cuda.is_available():
        return "0"
    if torch.backends.mps.is_available():
        return "mps"
    return "cpu"


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--model", default="yolo11s.pt", help="pretrained COCO weights to start from")
    p.add_argument("--epochs", type=int, default=100)
    p.add_argument("--imgsz", type=int, default=640)
    p.add_argument("--batch", type=int, default=16)
    p.add_argument("--name", default=None)
    p.add_argument("--device", default=None)
    p.add_argument("--workers", type=int, default=4)
    p.add_argument("--patience", type=int, default=20, help="early-stop after N epochs w/o val mAP gain")
    p.add_argument("--resume", type=Path, default=None, help="path to last.pt to continue a run")
    p.add_argument("--smoke", action="store_true", help="1 epoch on 2%% of data to check the pipeline")
    args = p.parse_args()

    device = args.device or pick_device()

    if args.resume:
        YOLO(str(args.resume)).train(resume=True, device=device)
        return

    model = YOLO(args.model)
    model.train(
        data=str(DATA),
        epochs=1 if args.smoke else args.epochs,
        fraction=0.02 if args.smoke else 1.0,
        imgsz=args.imgsz,
        batch=args.batch,
        device=device,
        workers=args.workers,
        patience=args.patience,
        project=str(REPO / "runs" / "food"),
        name=args.name or ("smoke" if args.smoke else Path(args.model).stem),
        exist_ok=args.smoke,
        cos_lr=True,
        close_mosaic=10,
        plots=True,
        seed=0,
    )

    # Final evaluation on the held-out test split with the best weights.
    best = Path(model.trainer.save_dir) / "weights" / "best.pt"
    YOLO(str(best)).val(data=str(DATA), split="test", imgsz=args.imgsz, device=device,
                        project=str(REPO / "runs" / "food"), name=f"{best.parents[1].name}_test")


if __name__ == "__main__":
    main()
