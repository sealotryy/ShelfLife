"""Train on merged datasets whose photos only label some of our foods.

Most source datasets label only part of our 44 foods: smart_fridge tracks 10, the 40k ingredient
set 18, the ketchup set just ketchup. Ultralytics' class loss treats every spot without a box as
"no food of any kind", so a smart_fridge photo teaches the model that its lettuce and milk are
background. 54% of our training photos come from sources labeling fewer than 20 of the 44 foods,
which is why the models name a couple of foods in a packed fridge and ignore the rest.

PartialLabelTrainer (for YOLO11) and PartialLabelYOLOETrainer (for YOLOE) fix that:
  * per photo, the class loss ignores the foods its source dataset doesn't label, so the model is
    neither rewarded nor punished for spotting lettuce in a smart_fridge photo;
  * mosaic augmentation stitches 4 photos from the SAME source, so that rule holds for the whole
    stitched image.
Box loss, labeled foods and the saved model file are unchanged: the backend loads the result
like any other best.pt.

coverage.json maps a filename prefix (the source dataset) to the class IDs that source labels:
    python ml/scripts/partial_labels.py coverage              # writes ml/datasets/food/coverage.json
At training time it is found via $SHELFLIFE_COVERAGE, else next to the dataset (<path>/coverage.json).
"""
import json
import os
import random
from pathlib import Path

ML = Path(__file__).resolve().parents[1]
# filename prefix -> folder in ml/raw, where they differ
PREFIX_DIRS = {"fi120": "food_ingredients_120", "fv39k": "fruits_veg_39k"}


def source_of(path: str) -> str:
    """'.../smart_fridge_train_000123.jpg' -> 'smart_fridge'."""
    return Path(path).stem.rsplit("_", 2)[0]


def build_coverage() -> dict[str, list[int]]:
    """Source prefix -> IDs of our foods that source labels (from each ml/raw/*/data.yaml)."""
    import yaml
    from classes import load_classes, to_shelflife
    classes = load_classes()
    cov = {}
    for d in sorted((ML / "raw").iterdir()):
        y = d / "data.yaml"
        if y.exists():
            names = yaml.safe_load(y.read_text())["names"]
            names = names if isinstance(names, list) else list(names.values())
            cov[d.name] = sorted({classes[c] for c in (to_shelflife(n, classes) for n in names) if c})
    for prefix, folder in PREFIX_DIRS.items():
        cov[prefix] = cov[folder]
    return cov


# ---- training-time patches ------------------------------------------------------------------

import torch  # noqa: E402
from ultralytics.data.augment import Mosaic  # noqa: E402
from ultralytics.models.yolo.detect import DetectionTrainer  # noqa: E402
from ultralytics.models.yolo.yoloe import YOLOEPETrainer  # noqa: E402
from ultralytics.utils import DEFAULT_CFG, LOGGER  # noqa: E402
from ultralytics.utils.loss import v8DetectionLoss  # noqa: E402

_MASKS = None   # source prefix -> float tensor (nc,), 1 = this source labels the class
_orig_loss = v8DetectionLoss.get_assigned_targets_and_loss


def _load_masks(path, nc: int) -> dict:
    masks = {}
    for src, ids in json.loads(Path(path).read_text()).items():
        m = torch.zeros(nc)
        m[ids] = 1.0
        masks[src] = m
    return masks


def _masked_loss(self, preds, batch, **kwargs):
    """v8DetectionLoss step with the class loss switched off for foods the photo's source doesn't label."""
    files = batch.get("im_file") if isinstance(batch, dict) else None
    if not _MASKS or files is None:
        return _orig_loss(self, preds, batch, **kwargs)
    ones = torch.ones(self.nc)
    m = torch.stack([_MASKS.get(source_of(f), ones) for f in files]).to(self.device).unsqueeze(1)  # (bs,1,nc)
    base = self.class_weights
    self.class_weights = m if base is None else m * base   # the loss multiplies per-class BCE by this
    try:
        return _orig_loss(self, preds, batch, **kwargs)
    finally:
        self.class_weights = base


class SameSourceMosaic(Mosaic):
    """Mosaic whose extra photos come from the same source dataset as the first one."""

    def get_params(self, labels):
        self._first = labels.get("im_file", "")
        return super().get_params(labels)

    def get_indexes(self):
        groups = getattr(self.dataset, "_source_groups", None)
        if groups is None:
            groups = {}
            for i, f in enumerate(self.dataset.im_files):
                groups.setdefault(source_of(f), []).append(i)
            self.dataset._source_groups = groups
        pool = groups.get(source_of(getattr(self, "_first", ""))) or range(len(self.dataset))
        return random.choices(pool, k=self.n - 1)


def _swap_mosaic(transform) -> int:
    """Turn every Mosaic inside a (nested) Compose into a SameSourceMosaic; return how many."""
    n = 0
    if type(transform) is Mosaic:
        transform.__class__ = SameSourceMosaic
        n += 1
    for t in getattr(transform, "transforms", None) or []:
        n += _swap_mosaic(t)
    if getattr(transform, "pre_transform", None) is not None:
        n += _swap_mosaic(transform.pre_transform)
    return n


class _PartialLabels:
    """Mixin: mask the class loss per source and use same-source mosaic."""

    def __init__(self, cfg=DEFAULT_CFG, overrides=None, _callbacks=None):
        super().__init__(cfg, overrides, _callbacks)
        global _MASKS
        path = os.environ.get("SHELFLIFE_COVERAGE") or Path(self.data["path"]) / "coverage.json"
        _MASKS = _load_masks(path, self.data["nc"])
        # patch here, not at import: each two-GPU worker rebuilds the trainer and runs this too
        v8DetectionLoss.get_assigned_targets_and_loss = _masked_loss
        LOGGER.info(f"partial labels: class loss masked per source ({len(_MASKS)} sources, {path})")

    def build_dataset(self, img_path, mode="train", batch=None):
        dataset = super().build_dataset(img_path, mode, batch)
        if mode == "train":
            LOGGER.info(f"partial labels: same-source mosaic on {_swap_mosaic(dataset.transforms)} transform(s)")
        return dataset


class PartialLabelTrainer(_PartialLabels, DetectionTrainer):
    """DetectionTrainer (YOLO11 etc.) for merged datasets whose sources each label only some classes."""


class PartialLabelYOLOETrainer(_PartialLabels, YOLOEPETrainer):
    """Same, for fine-tuning YOLOE (text-prompt head; YOLOE uses the same detection loss)."""


if __name__ == "__main__":
    import argparse
    p = argparse.ArgumentParser()
    p.add_argument("command", choices=["coverage"])
    p.add_argument("--out", type=Path, default=ML / "datasets" / "food" / "coverage.json")
    a = p.parse_args()
    cov = build_coverage()
    a.out.write_text(json.dumps(cov, indent=1))
    print(f"wrote {a.out}: {len(cov)} sources")
    for src, ids in sorted(cov.items(), key=lambda kv: len(kv[1])):
        print(f"  {src:28} labels {len(ids):2} foods")
