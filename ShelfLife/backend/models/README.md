`best.pt` is ShelfLife's trained food detector (YOLO11s, 32 classes, about 19 MB).
The backend loads it by default; set `YOLO_MODEL_PATH` in `backend/.env` to use a different file.

Current model: trained on Kaggle, test mAP50 0.609 / mAP50-95 0.437.
Training notebooks are in `ml/notebooks/` on the `ml-food-detector` branch.
To update it, replace this file with the new run's `best.pt` and commit.
