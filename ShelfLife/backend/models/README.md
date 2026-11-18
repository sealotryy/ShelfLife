`best.pt` is ShelfLife's trained food detector (YOLO11s, 44 classes, about 19 MB).
The backend loads it by default; set `YOLO_MODEL_PATH` in `backend/.env` to use a different file.

Current model (v4): 44 foods, trained on Kaggle (2x T4) starting from v3 with more sausage, bacon,
grapes and spinach photos. Test mAP50 0.712 / mAP50-95 0.530.
On the same test photos v3 scores 0.692. Biggest gains: sausage 0.06 -> 0.29, grapes 0.28 -> 0.42,
spinach 0.73 -> 0.87, bacon 0.31 -> 0.38, tofu 0.73 -> 0.79. Slightly worse: pickles 0.51 -> 0.45.
Still weak: sausage, bacon, lettuce (0.39), grapes, avocado (0.42), mushroom (0.48), lime (0.49).
(v3 was 0.701 vs v2's 0.415 on the 32 foods both know.)
Training notebooks are in `ml/notebooks/` on the `ml-food-detector` branch.
To update it, replace this file with the new run's `best.pt` and commit.
