`best.pt` is ShelfLife's trained food detector (YOLO11s, 44 classes, about 19 MB).
The backend loads it by default; set `YOLO_MODEL_PATH` in `backend/.env` to use a different file.

Current model (v8): 44 foods. YOLOE-11L (larger than v1-v5's YOLO11s, pretrained on more varied
images), fine-tuned on Kaggle with partial-label training: for each photo, foods its source dataset
doesn't label are left out of the class loss, so unlabeled food isn't learned as background
(ml/scripts/partial_labels.py). Runs at 640 px with confidence 0.25; about 0.3 s per photo on a Mac.

Judged on photos no model trained on, not the usual test set (whose missing labels count correct
finds as mistakes):
- 1,037 never-seen photos (6 fruits, ml/datasets/unseen_fruit), mAP50: v5 0.341, v7 0.404, v8 0.392.
- 400 crowded test photos (10+ items), share of items missed at conf 0.25 / 0.35, counting only foods
  each photo's source labels: v5 34% / 40%, v7 26% / 32%, v8 25% / 31% (extra items: v8 11% / 7%).
v7 and v8 are within about 1 point of each other: more training on the same data has stopped helping.
Usual test set: mAP50 0.706 / mAP50-95 0.532.
Still weak: sausage, pickles, lettuce, grapes; piles of the same food are undercounted.
Training notebooks are in `ml/notebooks/` on the `ml-food-detector` branch.
To update it, replace this file with the new run's `best.pt` and commit.
