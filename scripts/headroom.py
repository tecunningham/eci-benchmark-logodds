"""How much more capability can ECI still resolve, with no new benchmarks?

Every benchmark in ECI is a logistic in capability, score_b(x) = sigmoid(s_b (x - d_b)), so each one
stops carrying information once it saturates. With the benchmark set frozen, ECI's resolution decays
and eventually dies. This script measures when, three ways, from Epoch's published curve parameters
(data/epoch/edi_scores.csv: edi = the ECI where a benchmark hits 50%, estimated_slope_scaled = s_b).

1. Precision. Least squares places a model where its misses balance, so the curvature of the loss is
   I(x) = sum_b (dscore_b/dx)^2 = sum_b (s_b p_b (1 - p_b))^2 and the standard error of a model's ECI
   goes as 1/sqrt(I(x)). We report the ECI at which that SE is 1.5x, 2x, 3x, 5x, 10x today's.
2. Epoch's own rule. Since Nov 2026 Epoch drops a model with fewer than four scores between 10% and
   90%. A benchmark leaves that band at x = d_b + logit(0.9)/s_b, so the ECI above which fewer than
   four benchmarks are left in the band is the point where Epoch's own criterion fails.
3. The last benchmark. The largest band-exit ECI: above it every benchmark reads over 90%.

Each is computed over two sets: all 57 benchmarks in the fit, and the ones actually run on current
frontier models (scored for at least MIN_TOP of the top TOPN models by ECI) -- the honest set, since
nobody reports LAMBADA or MMLU for a frontier model any more.

Writes data/headroom.json (per-benchmark rows plus the precision and band-count curves) and prints
the summary table in the README.
"""
import json
from pathlib import Path

import numpy as np
import pandas as pd

from areas import area

ROOT = Path(__file__).resolve().parents[1]
EP = ROOT / "data" / "epoch"
TOPN = 10        # "current frontier" = the TOPN highest-ECI models
MIN_TOP = 3      # a benchmark is still run if at least this many of them have a score on it
BAND = (0.10, 0.90)   # Epoch's discriminating band
MIN_IN_BAND = 4       # Epoch drops a model with fewer than this many scores inside it
GRID = np.arange(140, 320.25, 0.25)
# frontier growth rates, ECI points per year, from README (published / refits / trend)
RATES = [(13.3, "previous 12 months (logistic refit)"), (16.9, "straight-line trend since Oct 2024"),
         (21.1, "last 12 months (published ECI)"), (27.2, "last 12 months (piecewise-linear curve)")]


def logit(q):
    return float(np.log(q / (1 - q)))


def main():
    B = pd.read_csv(EP / "edi_scores.csv")
    E = pd.read_csv(EP / "eci_scores.csv", parse_dates=["date"])
    P = pd.read_csv(EP / "processed_data_for_eci.csv")
    s, d, nm = B.estimated_slope_scaled.values, B.edi.values, B.benchmark_name.values
    front = float(E.eci.max())
    front_model = str(E.loc[E.eci.idxmax(), "Model"])

    top = E.nlargest(TOPN, "eci").Model
    runs = P[P.Model.isin(top)].benchmark.value_counts()
    nrun = np.array([int(runs.get(b, 0)) for b in nm])
    cur = nrun >= MIN_TOP

    def p(x):
        return 1 / (1 + np.exp(-s * (np.atleast_1d(np.asarray(x, float))[:, None] - d)))

    def se(x, m):
        q = p(x)[:, m]
        return ((s[m] * q * (1 - q)) ** 2).sum(1) ** -0.5

    exit90 = d + logit(BAND[1]) / s          # ECI where each benchmark leaves the band at the top
    now = p([front])[0]
    sets = {"all": np.ones(len(s), bool), "current": cur}
    summary = {}
    for key, m in sets.items():
        rel = se(GRID, m) / se([front], m)[0]
        def at(k):      # first ECI above the frontier where the SE is k times today's
            j = np.argmax((GRID > front) & (rel >= k))
            return float(GRID[j]) if j else float("nan")
        u = np.sort(exit90[m])[::-1]
        summary[key] = dict(
            n=int(m.sum()), in_band_now=int(((now[m] >= BAND[0]) & (now[m] <= BAND[1])).sum()),
            peak=float(GRID[np.argmin(se(GRID, m))]), se_vs_peak=float(se([front], m)[0] / se(GRID, m).min()),
            se={str(k): round(at(k), 1) for k in (1.5, 2, 3, 5, 10)},
            band={str(n): round(float(u[n - 1]), 1) for n in (8, 4, 2, 1) if n <= m.sum()},
            rel=np.round(rel, 4).tolist(),
            nband=[int(v) for v in ((p(GRID)[:, m] >= BAND[0]) & (p(GRID)[:, m] <= BAND[1])).sum(1)],
        )

    rows = [dict(name=str(nm[i]), area=area(str(nm[i])), edi=round(float(d[i]), 1),
                 slope=round(float(s[i]), 4), runs=int(nrun[i]), cur=bool(cur[i]),
                 now=round(float(now[i]), 4),
                 x10=round(float(d[i] + logit(BAND[0]) / s[i]), 1), x50=round(float(d[i]), 1),
                 x90=round(float(exit90[i]), 1), x99=round(float(d[i] + logit(0.99) / s[i]), 1))
            for i in range(len(s))]
    rows.sort(key=lambda r: -r["x90"])

    out = dict(snapshot="2026-11-18", front=front, front_model=front_model, topn=TOPN,
               min_top=MIN_TOP, band=list(BAND), min_in_band=MIN_IN_BAND,
               grid=GRID.round(2).tolist(), rows=rows, summary=summary, rates=RATES)
    json.dump(out, open(ROOT / "data" / "headroom.json", "w"), separators=(",", ":"))

    print(f"frontier {front:.2f} ({front_model}), {int(cur.sum())} of {len(s)} benchmarks still run on it\n")
    for key, v in summary.items():
        print(f"--- {key} ({v['n']} benchmarks; {v['in_band_now']} inside {BAND[0]:.0%}-{BAND[1]:.0%} today) ---")
        print(f"    precision peaked at ECI {v['peak']:.0f}; today's SE is {v['se_vs_peak']:.2f}x that best")
        for k, x in v["se"].items():
            print(f"    SE {k}x today's at ECI {x:.0f}  (headroom {x - front:+.0f})")
        for n, x in v["band"].items():
            print(f"    fewer than {n} left in band above ECI {x:.0f}  (headroom {x - front:+.0f})")
        print()
    print("headroom in years of frontier growth:")
    hs = [summary["current"]["se"]["2"] - front, summary["current"]["band"]["4"] - front,
          summary["current"]["band"]["1"] - front]
    print("  rate (pts/yr)            " + "".join(f"{h:+8.0f}" for h in hs))
    for g, lab in RATES:
        print(f"  {g:5.1f}  {lab:32s}" + "".join(f"{h / g:7.1f}y" for h in hs))
    print("\nwrote data/headroom.json")


if __name__ == "__main__":
    main()
