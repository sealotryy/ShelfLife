# ShelfLife food detector

A YOLO object detector, fine-tuned on food images, that finds and counts groceries in a photo.

| Step | Status |
|---|---|
| 1. Choose classes (`data/food.yaml`) | ✅ draft |
| 2. Collect data | ✅ Roboflow merged |
| 3. Label your own photos | ⏸ later |
| 4. Train | ✅ v2 (test mAP50 0.634) |
| 5. Evaluate | ✅ |
| 6. Serve from FastAPI | ✅ `backend/yolo-detector` branch |

## Dataset layout

All sources are merged into one YOLO-format dataset (git-ignored, too big for GitHub):

```
ml/datasets/food/
  images/{train,val,test}/   *.jpg
  labels/{train,val,test}/   *.txt   (one "class_id cx cy w h" line per box, 0–1 coords)
```

## Step 2: collect data

Run all commands from the repo root.

**A. Roboflow Universe** (best match for fridge/grocery photos)
1. Search [universe.roboflow.com](https://universe.roboflow.com) for e.g. `fridge ingredients`, `grocery detection`, `food ingredients`.
2. Pick datasets whose photos look like real fridges/hauls and whose classes overlap ours.
3. Download → format **YOLOv8** (bounding boxes, not polygons) → unzip into `ml/raw/<name>/`.
4. Check the mapping, then merge:
   ```bash
   python ml/scripts/remap_yolo_dataset.py ml/raw/<name> --dry-run
   python ml/scripts/remap_yolo_dataset.py ml/raw/<name>
   ```
   If a food shows `(dropped)` but is really one of ours (e.g. "roma tomato"), add it to `ALIASES` in `scripts/classes.py`.

**B. Open Images V7** (lots of produce, run in Colab)
```bash
pip install fiftyone pyyaml
python ml/scripts/download_openimages.py --per-class 300
```
It prints which of our classes Open Images doesn't have; get those from A or C.

**C. Your own photos.** Take 100–300 photos of real fridges/groceries (step 3 covers labeling).

**Remove duplicate photos** (Roboflow projects are often copies of each other; a photo in
both train and test inflates the score). `remap_yolo_dataset.py` already skips duplicates
when merging; this cleans up what's already there:
```bash
python ml/scripts/dedupe_dataset.py --dry-run
python ml/scripts/dedupe_dataset.py
```

**Check balance** after each merge:
```bash
python ml/scripts/dataset_stats.py      # flags classes with < 100 train boxes
```

## Step 4: train on Kaggle (recommended: runs overnight with the tab closed)

`ml/notebooks/train_kaggle.ipynb`: setup steps are in its first cell. It stops itself after
11 hours (Kaggle's limit is 12) and can build on a previous `best.pt` instead of starting over.
Free tier: about 30 GPU hours per week.

## Step 4 (alternative): train on Google Colab

1. Check your data: `python ml/scripts/dataset_stats.py`
2. Package it: `python ml/scripts/package_dataset.py` → `ml/food_dataset.zip`
   (creates a validation split from 15% of train if you don't have one)
3. Upload the zip to Google Drive: `MyDrive/shelflife/food_dataset.zip`
4. Open `ml/train_colab.ipynb` in Colab (File → Upload notebook), set **Runtime → T4 GPU**, run all cells.
5. Download `MyDrive/shelflife/runs/food_v1/weights/best.pt` — your trained model.
