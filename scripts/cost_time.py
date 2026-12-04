"""Cost, tokens and steps of benchmark runs over model release date, for the dashboard's fifth tab.

Epoch's benchmark_data.zip has no price or token table, but 16 of its benchmark files report what each run
cost in dollars, how many tokens it used, or how many steps or hours it took (per task, per run or in
total: the column names say which, and are carried through verbatim as axis labels). This script collects
every such run with its model's release date and score, and refits the model-level cost index of
cost_index.py on the same download, for every model with a release date rather than only those in ECI:
    log10(cost) = model effect + benchmark effect
over (model, benchmark) pairs, taking a model's cost on a benchmark from its best-scoring version.

Caveats: a cost is what that benchmark's runner paid (list price x tokens used, with their harness and
reasoning setting, at prices on the day); token columns mix total and output-only counts; many of the most
recent rows have a score but no cost yet.

Run: python cost_time.py path/to/benchmark_data.zip [retrieved-date]   -> data/cost_time.json
"""
import io, json, sys, zipfile
from datetime import date
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
# file -> (display name, score column, {measure: column}); measures: cost ($), tok (tokens), steps (steps or time)
SRC = {
    "aider_polyglot_external.csv": ("Aider polyglot", "Percent correct", dict(cost="Cost", steps="Time per case (seconds)")),
    "ale_bench_external.csv": ("ALE-Bench", "Performance", dict(cost="Cost", tok="Total tokens (K)")),
    "arc_agi_external.csv": ("ARC-AGI", "Score", dict(cost="Cost per task")),
    "arc_agi_2_external.csv": ("ARC-AGI-2", "Score", dict(cost="Cost per task")),
    "critpt_external.csv": ("CritPt", "Accuracy", dict(cost="Cost")),
    "cursorbench_external.csv": ("CursorBench", "Score", dict(cost="Cost per task", tok="Tokens per task", steps="Steps per task")),
    "deepswe_external.csv": ("DeepSWE", "Pass@1", dict(cost="Mean cost (USD)", tok="Mean output tokens", steps="Mean agent steps")),
    "exploitbench_external.csv": ("ExploitBench", "Mean capability", dict(cost="Spend")),
    "frontierswe_external.csv": ("FrontierSWE", "Score", dict(cost="Average cost (USD)", steps="Average duration (hours)")),
    "gbaeval_external.csv": ("GBAEval", "Overall score", dict(tok="Tokens used")),
    "osworld_2_external.csv": ("OSWorld 2.0", "Binary accuracy", dict(cost="Estimated cost (USD)")),
    "proofbench_external.csv": ("ProofBench", "Accuracy", dict(cost="Cost per test (USD)")),
    "surface_evolver_bench_external.csv": ("Surface Evolver Bench", "Mean score", dict(cost="Total cost (USD)", tok="Total tokens")),
    "the_agent_company_external.csv": ("The Agent Company", "% Resolved", dict(cost="Average costs", steps="Average steps")),
    "weirdml_external.csv": ("WeirdML", "Accuracy", dict(cost="Cost per run")),
    "weirdml_v3_external.csv": ("WeirdML v3", "Max performance", dict(cost="Cost per run", tok="Mean output tokens")),
}
MEAS = ["cost", "tok", "steps"]
ALIAS = {"Google": "Google DeepMind", "Microsoft Research": "Microsoft"}


def num(s):
    return pd.to_numeric(s.astype(str).str.replace(r"[$,]", "", regex=True), errors="coerce")


def sig(v, n=4):
    return None if pd.isna(v) else float(f"{v:.{n}g}")


def main(zip_path, retrieved):
    zf = zipfile.ZipFile(zip_path)
    rd = lambda n: pd.read_csv(io.BytesIO(zf.read(n)), low_memory=False)
    mm = rd("model_metadata.csv").dropna(subset=["model_version"])
    group = mm.drop_duplicates("model_version").set_index("model_version").model_group
    in_eci = set(rd("benchmark_metadata.csv").query("in_eci").source_file.dropna())
    lab = lambda o: (lambda x: ALIAS.get(x, x))(o.split(",")[0].strip()) if isinstance(o, str) else "Other"

    benches, pairs = [], []
    for f, (name, sc, cols) in SRC.items():
        d = rd(f)
        t = pd.DataFrame(dict(
            v=d["Name"].where(d["Name"].notna(), d["Model version"]) if "Name" in d else d["Model version"],
            g=d["Model version"].map(group), lab=d["Organization"].map(lab),
            date=pd.to_datetime(d["Release date"], errors="coerce"), score=num(d[sc])))
        for m in MEAS:
            t[m] = num(d[cols[m]]).where(lambda x: x > 0) if m in cols else np.nan
        t = t[t.date.notna() & t[MEAS].notna().any(axis=1)].sort_values(["date", "score"])
        benches.append(dict(
            id=f.replace("_external.csv", ""), name=name, in_eci=f in in_eci, score=sc, cols=cols,
            runs=[[str(r.v), None if pd.isna(r.g) else str(r.g), r.lab, r.date.strftime("%Y-%m-%d"), sig(r.score),
                   sig(r.cost), sig(r.tok), sig(r.steps)] for r in t.itertuples()]))
        c = t[t.cost.notna() & t.g.notna()]
        for g, x in c.groupby("g"):   # the cost of the best-scoring version: that is the score a leaderboard shows
            pairs.append((g, name, x.loc[x.score.idxmax(), "cost"] if x.score.notna().any() else x.cost.median()))

    G = pd.DataFrame(pairs, columns=["model", "bench", "cost"])
    G["lc"] = np.log10(G.cost)
    ms, bs = sorted(G.model.unique()), sorted(G.bench.unique())
    X = np.zeros((len(G), len(ms) + len(bs)))
    X[np.arange(len(G)), [ms.index(m) for m in G.model]] = 1
    X[np.arange(len(G)), [len(ms) + bs.index(b) for b in G.bench]] = 1
    coef = np.linalg.lstsq(np.vstack([X, 1e-3 * np.eye(X.shape[1])]), np.r_[G.lc, np.zeros(X.shape[1])], rcond=None)[0]
    res = G.lc - X @ coef
    idx = pd.Series(coef[:len(ms)] + coef[len(ms):].mean(), index=ms)
    nb = G.groupby("model").bench.nunique()
    gdate = pd.to_datetime(mm.date, errors="coerce").groupby(mm.model_group).min()
    glab = mm.groupby("model_group").organization.first().map(lab)
    models = [[m, glab.get(m, "Other"), gdate[m].strftime("%Y-%m-%d"), sig(10 ** idx[m], 3), int(nb[m])]
              for m in ms if m in gdate.index and pd.notna(gdate[m])]
    models.sort(key=lambda r: r[2])
    out = dict(retrieved=retrieved, benches=benches,
               index=dict(models=models, pairs=len(G), benchmarks=bs, r2=round(float(1 - res.var() / G.lc.var()), 3),
                          resid_factor=round(float(10 ** res.std()), 2)))
    json.dump(out, open(ROOT / "data" / "cost_time.json", "w"), separators=(",", ":"), ensure_ascii=False)

    print(f"{sum(len(b['runs']) for b in benches)} runs on {len(benches)} benchmarks; cost index for {len(models)} models "
          f"from {len(G)} pairs, R2 {out['index']['r2']}, residual factor x{out['index']['resid_factor']}")
    for b in benches:
        n = [sum(r[5 + k] is not None for r in b["runs"]) for k in range(3)]
        print(f"  {b['name']:24s} cost {n[0]:4d}  tokens {n[1]:4d}  steps/time {n[2]:4d}   {b['runs'][0][3]} .. {b['runs'][-1][3]}")
    # trend of the cost index among models that set a new ECI record (ECI and dates from the repo's snapshot)
    E = pd.read_csv(ROOT / "data" / "epoch" / "eci_scores.csv", parse_dates=["date"]).sort_values(["date", "eci"])
    E = E[E.date >= "2023-03-14"]
    rec = E[E.eci > E.eci.cummax().shift(fill_value=-1e9)]
    ci = {m[0]: m[3] for m in models}
    r = rec[rec.Model.isin(ci)]
    yr = (r.date - r.date.min()).dt.days / 365.25
    for lab_, k in [("all ECI record-setters with a cost", np.ones(len(r), bool)), ("since 2025", (r.date >= "2025-01-01").values)]:
        s = np.polyfit(yr[k], np.log10([ci[m] for m in r.Model[k]]), 1)[0]
        print(f"cost index of ECI record-setters ({lab_}, n={k.sum()}): x{10 ** s:.2f} a year")
    print("wrote data/cost_time.json")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else date.today().isoformat())
