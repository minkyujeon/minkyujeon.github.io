"""Run with Python 3 and NumPy: python ranking.py final_dataset.csv > ranking.csv
Input: https://doi.org/10.5281/zenodo.15722219
Outputs macro AP and paired differences, conditional on targets, rankings,
and the observed number of positives and negatives in each target.
"""
import csv
import hashlib
from pathlib import Path
import sys

import numpy as np

FIELDS = ["af3_ipSAE_min", "boltz1_ipSAE_min", "colab_ipSAE_min",
          "af2_pae_interaction", "af3_iptm_avg"]
NAMES = ["AF3 min ipSAE", "Boltz-1 min ipSAE", "ColabFold min ipSAE",
         "AF2-IG negative iPAE", "AF3 ipTM", "Four-score mean z"]
BOOT = 10000
SEED = 15012026


def number(value):
    try:
        return float(value)
    except ValueError:
        return np.nan


def grouped_ap(labels, score, weights):
    """Each weight row is one resample. Evaluate at the end of every tie."""
    order = np.argsort(-score)
    ends = np.r_[np.flatnonzero(np.diff(score[order])), len(score)-1]
    w = weights[:, order]
    n = w.cumsum(axis=1)[:, ends]
    tp = (w * labels[order]).cumsum(axis=1)[:, ends]
    new = np.diff(tp, axis=1, prepend=0)
    return ((tp / np.maximum(n, 1)) * new).sum(axis=1) / tp[:, -1]


def analyze(path):
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    if digest != "ced0e4cdc8b97989066eeb061dd8910cf9b8d919c6535ec6064a0681dc15bfba":
        raise ValueError("Use the archived final_dataset.csv linked in the article.")
    with path.open(encoding="utf-8") as stream:
        rows = [r for r in csv.DictReader(stream) if r["binder"] in ("True", "False")]
    rng = np.random.default_rng(SEED)
    totals = np.zeros((BOOT + 1, len(NAMES)))
    targets = eligible = kept = positives = 0
    for key in sorted({r["target_id"] for r in rows}):
        group = [r for r in rows if r["target_id"] == key]
        y = np.array([int(r["binder"] == "True") for r in group])
        if min(y.sum(), (1-y).sum()) < 3:
            continue
        eligible += len(y)
        x = np.array([[number(r[k]) for k in FIELDS] for r in group])
        keep = np.isfinite(x).all(axis=1)
        x, y = x[keep], y[keep]
        x[:, 3] *= -1
        four = x[:, :4]
        z = (four - four.mean(axis=0)) / four.std(axis=0)
        x = np.column_stack((x, z.mean(axis=1)))
        assert np.isfinite(x).all()
        targets += 1
        kept += len(y)
        positives += y.sum()
        # Row zero is the original panel. All scores share the same draws.
        for start in range(0, BOOT + 1, 200):
            size = min(200, BOOT + 1 - start)
            w = np.ones((size, len(y)), dtype=int)
            for label in (0, 1):
                n = int((y == label).sum())
                w[:, y == label] = rng.multinomial(n, np.full(n, 1/n), size=size)
            if start == 0:
                w[0] = 1
            for j, score in enumerate(x.T):
                totals[start:start+size, j] += grouped_ap(y, score, w)
    assert (len(rows), targets, eligible, kept, positives) == (3669, 12, 3510, 3488, 388)
    totals /= targets
    writer = csv.writer(sys.stdout, lineterminator="\n")
    writer.writerow(["score", "macro_ap", "low", "high", "delta_vs_af3_min",
                     "delta_low", "delta_high"])
    for name, v in zip(NAMES, totals.T):
        delta = v - totals[:, 0]
        row = [v[0], *np.quantile(v[1:], [.025,.975]), delta[0],
               *np.quantile(delta[1:], [.025,.975])]
        writer.writerow([name, *[f"{value:.8f}" for value in row]])


if __name__ == "__main__":
    analyze(Path(sys.argv[1]))

