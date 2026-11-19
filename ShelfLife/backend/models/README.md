`best.pt` is ShelfLife's trained food detector (YOLO11s, 44 classes, about 19 MB).
The backend loads it by default; set `YOLO_MODEL_PATH` in `backend/.env` to use a different file.

Current model (v5): 44 foods, trained on Kaggle (2x T4) at 960 px starting from v4, with ~3,800 extra
real-fridge photos and ~6,500 photos removed that labeled a whole pile as one box. Runs at 960 px
(`YOLO_IMGSZ`, about 0.15 s per photo on a Mac). Test mAP50 0.719 / mAP50-95 0.528.
On the same test photos v4 scores 0.707. Biggest gains: bacon 0.36 -> 0.55, avocado 0.51 -> 0.61,
mayonnaise, cheese, strawberry, apple, carrot, banana (+0.03 to +0.06). Worse: sausage 0.18 -> 0.11,
pickles 0.45 -> 0.39, tofu 0.79 -> 0.74.
Counting (conf 0.35, crowded test photos with 10+ items): v4 misses 39% of items, v5 37%.
Still weak: sausage, pickles, lettuce, grapes, mushroom, lime.
(v4 was 0.712 vs v3's 0.692; v3 was 0.701 vs v2's 0.415 on the 32 foods both know.)
Training notebooks are in `ml/notebooks/` on the `ml-food-detector` branch.
To update it, replace this file with the new run's `best.pt` and commit.
