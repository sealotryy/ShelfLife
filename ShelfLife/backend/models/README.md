`best.pt` is ShelfLife's trained food detector (YOLO11s, 44 classes, about 19 MB).
The backend loads it by default; set `YOLO_MODEL_PATH` in `backend/.env` to use a different file.

Current model (v3): 44 foods, trained on Kaggle (2x T4) starting from v2, test mAP50 0.700 / mAP50-95 0.518.
On the same test photos, over the 32 foods both know, v2 scored 0.415 and v3 scores 0.701; no food got worse.
Biggest gains: ketchup, lemon, onion, spinach, mayonnaise, ham, cheese, potato.
New in v3: mushroom, garlic, corn, cabbage, cauliflower, sausage, shrimp, ginger, lime, eggplant, green beans, pork.
Still weak: sausage (0.06, very little training data), grapes (0.22), bacon (0.36), lettuce (0.40).
Training notebooks are in `ml/notebooks/` on the `ml-food-detector` branch.
To update it, replace this file with the new run's `best.pt` and commit.
