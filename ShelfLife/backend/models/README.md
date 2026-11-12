`best.pt` is ShelfLife's trained food detector (YOLO11s, 32 classes, about 19 MB).
The backend loads it by default; set `YOLO_MODEL_PATH` in `backend/.env` to use a different file.

Current model (v2): trained on Kaggle with extra fridge datasets, test mAP50 0.634 / mAP50-95 0.469.
On the same test set the first model scored 0.443; biggest gains: fish, bread, eggs, yogurt, milk.
Still weak: grapes, lettuce, lemon, bacon, onion.
Training notebooks are in `ml/notebooks/` on the `ml-food-detector` branch.
To update it, replace this file with the new run's `best.pt` and commit.
