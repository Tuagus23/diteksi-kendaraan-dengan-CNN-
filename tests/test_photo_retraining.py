import hashlib
from types import SimpleNamespace

import numpy as np
from PIL import Image

from scripts.retrain_approved import add_contributions, added_value


def test_contributions_exclude_reencoded_test_photo(tmp_path):
    pixels = np.random.default_rng(13).integers(0, 256, (96, 96, 3), dtype=np.uint8)
    held_out = tmp_path / "test.png"
    Image.fromarray(pixels).save(held_out)
    test_row = {
        "path": held_out.name, "label": "bus", "split": "test",
        "sha256": hashlib.sha256(held_out.read_bytes()).hexdigest(),
    }
    data = SimpleNamespace(root=tmp_path, rows=[test_row])
    photos = [
        ("reencoded-test", pixels),
        ("new", np.random.default_rng(27).integers(0, 256, (96, 96, 3), dtype=np.uint8)),
    ]
    approved = []
    for key, image in photos:
        path = tmp_path / f"{key}.jpg"
        Image.fromarray(image).save(path, quality=90)
        approved.append({
            "id": key, "label": "bus", "sha256": hashlib.sha256(path.read_bytes()).hexdigest()
        })

    accepted, duplicates = add_contributions(data, approved, tmp_path)

    assert (accepted, duplicates) == ({"bus": 1, "car": 0, "motorbike": 0}, 1)
    assert data.rows[0] is test_row
    assert data.rows[1]["split"] == "train"
    assert data.rows[1]["path"].endswith("new.jpg")


def test_macro_improvement_cannot_hide_a_class_regression():
    def scores(bus, car, motorbike):
        return {
            "macro_f1": (bus + car + motorbike) / 3,
            "per_class": {
                "bus": {"f1": bus}, "car": {"f1": car}, "motorbike": {"f1": motorbike},
            },
        }

    baseline = scores(0.8, 0.7, 0.7)
    delta, passes = added_value(baseline, scores(0.79, 0.8, 0.8))
    assert delta["macro_f1"] > 0 and delta["bus"] < 0
    assert not passes
    assert added_value(baseline, scores(0.8, 0.8, 0.8))[1]
