"""How spread out is the difficulty of open maths problems, on the ECI scale, next to the maths benchmarks?
Writes data/math_open.json for the dashboard's maths tab.

ECI gives each benchmark a curve  score = sigmoid(slope * (ECI - difficulty)).  Read as a distribution of item
difficulty (an item is solved once a model's ECI passes it), that curve is the cumulative distribution of a logistic
with mean `difficulty` and standard deviation pi / (sqrt(3) * slope).

For a list of open problems there are no scores, only the date an AI resolved each one. The same curve is fitted to
those dates: on each day the capability at work is taken to be the public frontier's ECI (the highest published ECI
among models released by then), a problem resolved while the frontier stood at g_k has difficulty in (g_{k-1}, g_k],
and a problem still open has difficulty above the frontier at the end of the data. The two parameters are fitted by
maximum likelihood (interval-censored). Inputs: data/open_problems.json (scripts/open_problems_data.py) and
data/eci_data.json.

    python3 scripts/math_open.py [--boot 400]
"""
import json, math, sys, datetime
from pathlib import Path
import numpy as np
from scipy.optimize import minimize
from scipy.special import expit, ndtr

ROOT = Path(__file__).resolve().parents[1]
RAW = json.loads((ROOT / "data" / "eci_data.json").read_text())
CF = json.loads((ROOT / "data" / "curve_fits.json").read_text())["published"]
OP = json.loads((ROOT / "data" / "open_problems.json").read_text())
NBOOT = int(sys.argv[sys.argv.index("--boot") + 1]) if "--boot" in sys.argv else 400
SD = math.pi / math.sqrt(3)            # sd of a standard logistic
Q90 = 2 * math.log(9)                  # width, in logits, from 10% to 90%
day = lambda s: datetime.date.fromisoformat(s).toordinal()
EULER = 0.5772156649

# curve families: F(z) with z = slope * (capability - location); sd and mean of the difficulty distribution in units of 1/slope
FAM = {"logistic": (expit, SD, 0.0),
       "normal": (ndtr, 1.0, 0.0),
       "loglog": (lambda z: np.exp(-np.exp(-z)), math.pi / math.sqrt(6), EULER)}   # long upper tail (Gumbel)

# ---------- the public frontier ----------
MODELS = [m for m in RAW["models"] if m[3] is not None]
def frontier(draw=None):
    """[(day, ECI)] each time the highest published ECI rises. draw: optional {name: ECI} replacing the published values."""
    best, out = -1e9, []
    for m in sorted(MODELS, key=lambda m: (m[2], m[3])):
        v = draw[m[0]] if draw else m[3]
        if v > best:
            best = v
            if out and out[-1][0] == day(m[2]):
                out[-1] = (day(m[2]), v)
            else:
                out.append((day(m[2]), v))
    return out
FR = frontier()
SNAP = day(RAW["snapshot"])
# pace used to carry the frontier past the snapshot: a straight line through the daily frontier over the two years before it
_d = np.arange(SNAP - 730, SNAP + 1)
def at(fr, t, extend=False):
    """Frontier ECI on day t (step function). extend: past the snapshot, the last value plus PACE points a year
    (used only when the capability at work is assumed to lead the public frontier); otherwise it stays flat."""
    v = fr[0][1]
    for d0, e in fr:
        if d0 <= t:
            v = e
    return v + (PACE * (t - SNAP) / 365.25 if extend and t > SNAP else 0.0)
PACE = 0.0
PACE = float(np.polyfit(_d / 365.25, [at(FR, int(t)) for t in _d], 1)[0])
def when(fr, e):
    """First day the frontier is at or above ECI e (extrapolated past the snapshot); for the time axis."""
    for d0, v in fr:
        if v >= e:
            return d0
    return SNAP + (e - fr[-1][1]) / PACE * 365.25


# ---------- interval-censored fit of a difficulty distribution ----------
def fit(levels, counts, n_open, g_end, fam="logistic"):
    """levels: frontier ECI when problems were resolved (ascending, distinct); counts: problems resolved at each;
    n_open: problems still open when the frontier stood at g_end. Returns (location, slope)."""
    F = FAM[fam][0]
    g = np.asarray(levels, float); c = np.asarray(counts, float)
    def nll(p):
        d, a = p[0], math.exp(p[1])
        cdf = F(a * (np.append(g, g_end) - d))
        pr = np.diff(np.concatenate([[0.0], cdf[:-1]]))
        return -(c @ np.log(np.maximum(pr, 1e-300)) + n_open * math.log(max(1 - cdf[-1], 1e-300)))
    best = None
    for d0 in (g_end + 3, g_end + 10, g_end + 25):
        for a0 in (0.05, 0.15, 0.4):
            r = minimize(nll, [d0, math.log(a0)], method="Nelder-Mead", options={"xatol": 1e-6, "fatol": 1e-9, "maxiter": 4000})
            if best is None or r.fun < best.fun:
                best = r
    return best.x[0], math.exp(best.x[1]), best.fun


def place(levels, counts, n_open, g_end, a):
    """Mean difficulty of a short list when the slope is borrowed from a larger collection (one parameter). With nothing
    resolved the mean has no upper limit; returns instead the mean below which so few resolutions would have had a
    5% chance, as a lower bound."""
    g = np.asarray(levels, float); c = np.asarray(counts, float)
    if not len(g):
        z = math.log(0.05) / n_open                       # (1 - F)^n = 0.05
        F = 1 - math.exp(z)
        return g_end - math.log(F / (1 - F)) / a, True
    def nll(d):
        cdf = expit(a * (np.append(g, g_end) - d))
        pr = np.diff(np.concatenate([[0.0], cdf[:-1]]))
        return -(c @ np.log(np.maximum(pr, 1e-300)) + n_open * math.log(max(1 - cdf[-1], 1e-300)))
    r = minimize(lambda p: nll(p[0]), [g_end + 5], method="Nelder-Mead", options={"xatol": 1e-6, "fatol": 1e-10})
    return float(r.x[0]), False


def tabulate(dates, end, fr, lead=0):
    """Group resolution dates by the frontier level in force (lead: days by which the capability at work runs ahead of the public frontier)."""
    lv = {}
    for s in dates:
        e = round(at(fr, day(s) + lead, lead > 0), 6)
        lv[e] = lv.get(e, 0) + 1
    ks = sorted(lv)
    return ks, [lv[k] for k in ks], max(at(fr, day(end) + lead, lead > 0), ks[-1] if ks else -1e9)


def describe(d, a, fam="logistic"):
    _, sdu, mu = FAM[fam]
    return {"d": round(d, 2), "a": round(a, 4), "mean": round(d + mu / a, 2), "sd": round(sdu / a, 2)}


def collection(key, name, rows, end, note, lead_days=(0, 91, 182)):
    """rows: [(who, date or None)] for every problem at risk; resolutions after `end` count as still open."""
    n = len(rows)
    res = sorted(dt for _, dt in rows if dt and dt <= end)
    ks, cs, gend = tabulate(res, end, FR)
    d, a, _ = fit(ks, cs, n - len(res), gend)
    out = {"key": key, "name": name, "n": n, "solved": len(res), "end": end, "note": note, "g_end": round(gend, 2), **describe(d, a)}
    # the cumulative share resolved at each frontier level, for the chart
    cum, pts = 0, []
    for k, c in zip(ks, cs):
        cum += c
        last = max(s for s in res if abs(at(FR, day(s)) - k) < 1e-5)     # the last resolution while the frontier stood at k
        pts.append([k, round(cum / n, 5), last, c])
    out["pts"] = pts
    # the cumulative number resolved on each date, for the calendar-time view
    byday = {}
    for i, s in enumerate(res):
        byday[s] = i + 1
    out["byday"] = [[k, v] for k, v in sorted(byday.items())]
    # other curve families (same data): how much the answer depends on the assumed shape of the upper tail
    out["fam"] = {}
    for f in ("normal", "loglog"):
        d2, a2, _ = fit(ks, cs, n - len(res), gend, f)
        out["fam"][f] = describe(d2, a2, f)
    # capability at work ahead of the public frontier by a lead (unreleased models)
    out["lead"] = {}
    for L in lead_days[1:]:
        k2, c2, g2 = tabulate(res, end, FR, L)
        d2, a2, _ = fit(k2, c2, n - len(res), g2)
        out["lead"][str(round(L / 30.4))] = describe(d2, a2)
    # bootstrap: resample problems, and redraw each model's ECI from its published 90% interval (independently; the frontier is rebuilt)
    rng = np.random.default_rng(7)
    se = {m[0]: ((m[5] - m[4]) / 3.29 if m[4] is not None and m[5] is not None else 0.0) for m in MODELS}
    idx_dates = [dt if (dt and dt <= end) else None for _, dt in rows]
    bs = []
    for _ in range(NBOOT):
        fr = frontier({m[0]: m[3] + se[m[0]] * rng.standard_normal() for m in MODELS})
        pick = rng.integers(0, n, n)
        rr = sorted(idx_dates[i] for i in pick if idx_dates[i])
        if len(rr) < 3:
            continue
        k2, c2, g2 = tabulate(rr, end, fr)
        if len(k2) < 2:
            continue
        d2, a2, _ = fit(k2, c2, n - len(rr), g2)
        bs.append((d2, SD / a2))
    bs = np.array(bs)
    q = lambda v: [round(float(x), 2) for x in np.quantile(v, [0.05, 0.95])]
    out["mean_ci"], out["sd_ci"], out["boot"] = q(bs[:, 0]), q(bs[:, 1]), len(bs)
    return out


# ---------- the maths benchmarks, from Epoch's published fit ----------
names = [m[0] for m in RAW["models"]]
eci = {m[0]: m[3] for m in RAW["models"]}
rel = {m[0]: m[2] for m in RAW["models"]}
def logistic_fit(x, y):
    """Logistic curve through scores y at capabilities x, by the Bernoulli (cross-entropy) likelihood. Returns (difficulty, slope)."""
    x = np.asarray(x, float); y = np.clip(np.asarray(y, float), 0, 1)
    def nll(p):
        z = math.exp(p[1]) * (x - p[0])
        return float(np.sum(np.logaddexp(0, z) - y * z))
    best = None
    for d0 in (np.median(x), x.max(), x.max() + 10):
        for a0 in (0.05, 0.15, 0.4):
            r = minimize(nll, [d0, math.log(a0)], method="Nelder-Mead", options={"xatol": 1e-6, "fatol": 1e-10, "maxiter": 4000})
            if best is None or r.fun < best.fun:
                best = r
    return best.x[0], math.exp(best.x[1])

EARLY = 0.2    # back-test: refit each benchmark on the models released before its best score first passed this
bench = []
for j, b in enumerate(RAW["b"]):
    d, a = CF["edi"][j], CF["slope"][j]
    pts = [(names[i], s) for i, s in b["p"] if eci[names[i]] is not None]
    row = {"name": b["name"], "area": b["area"], "rel": b["rel"], "n": len(pts), "d": round(d, 2), "a": round(a, 4), "mean": round(d, 2), "sd": round(SD / a, 2),
           "best": round(max(s for _, s in pts), 4)}
    # the same curve refitted here with capability fixed at published ECI (all scores), and on the early models only
    x = [eci[m] for m, _ in pts]; y = [s for _, s in pts]
    d1, a1 = logistic_fit(x, y)
    row["refit"] = describe(d1, a1)
    order = sorted(pts, key=lambda p: rel[p[0]])
    run, cut = 0, None
    for m, s in order:
        run = max(run, s)
        if run >= EARLY:
            cut = rel[m]
            break
    if cut:
        ep = [(eci[m], s) for m, s in pts if rel[m] <= cut]
        if len(ep) >= 8 and sum(1 for _, s in ep if s > 0.02) >= 4 and max(s for _, s in pts) >= 0.6:
            d2, a2 = logistic_fit([e for e, _ in ep], [s for _, s in ep])
            row["early"] = {**describe(d2, a2), "n": len(ep), "cut": cut, "best": round(max(s for _, s in ep), 3)}
    bench.append(row)

# ---------- FrontierMath Erdős: Epoch's benchmark of 68 Erdős problems open in Aug 2026, not part of ECI ----------
# Scores from data/epoch/frontiermath_erdos.csv (Epoch's benchmark_data.zip, downloaded 8 Dec 2026). Epoch fits no curve for it,
# so the logistic is fitted here with capability fixed at published ECI (Bernoulli likelihood, as for the refits above), and the
# interval comes from a parametric bootstrap: each model's count of the 68 redrawn from the fitted curve, then refitted.
import csv
FME_N = 68
v2name = {r["model_version"]: r["Model"] for r in csv.DictReader(open(ROOT / "data" / "epoch" / "processed_data_for_eci.csv"))}
LATE = {"gemini-4-neon": ("Gemini 4 Neon", "2026-11-18", 171.58), "gemini-4-hydrogen": ("Gemini 4 Hydrogen", "2026-11-12", 166.29)}   # not in the 18 Nov snapshot; ECI from the 8 Dec download
fme_pts = []
for r in csv.DictReader(open(ROOT / "data" / "epoch" / "frontiermath_erdos.csv")):
    v = r["Model version"]; base = v.rsplit("_", 1)[0]; s = float(r["mean_score"])
    nm = v2name.get(v) or v2name.get(base)
    if nm and eci.get(nm) is not None:
        fme_pts.append([nm, rel[nm], eci[nm], round(s, 4), 0])
    elif base in LATE:
        nm, d0, e0 = LATE[base]
        fme_pts.append([nm, d0, e0, round(s, 4), 1])
    else:
        print("FrontierMath Erdos: no ECI for", v)
fx = np.array([p[2] for p in fme_pts]); fy = np.array([p[3] for p in fme_pts])
d1, a1 = logistic_fit(fx, fy)
rng = np.random.default_rng(7); bd, bs = [], []
for _ in range(NBOOT):
    yb = rng.binomial(FME_N, expit(a1 * (fx - d1))) / FME_N
    if yb.max() == 0:
        continue
    db, ab = logistic_fit(fx, yb); bd.append(db); bs.append(SD / ab)
q = lambda v: [round(float(np.quantile(v, .05)), 1), round(float(np.quantile(v, .95)), 1)]
bench.append({"name": "FrontierMath-Erdos", "area": "Math", "rel": "2026-09-03", "n": len(fme_pts), "d": round(d1, 2), "a": round(a1, 4), "mean": round(d1, 2),
              "sd": round(SD / a1, 2), "best": round(float(fy.max()), 4), "items": FME_N, "extra": True, "mean_ci": q(bd), "sd_ci": q(bs), "boot": len(bd),
              "p": sorted(fme_pts, key=lambda p: p[1])})

# ---------- the open-problem collections ----------
B, E = OP["binder"], OP["erdos"]
bend, wend = B["end"], E["wiki_end"]
br, er = B["rows"], E["rows"]
C = [
    collection("binder", "Named open problems (Binder), all 634", [(r[2], r[4]) for r in br], bend,
               "Every named problem in Binder's list that was open at the start of 2026, less 12 resolved by people alone. Resolved = by AI or by people with AI, including unverified claims."),
    collection("binder_top300", "Named open problems (Binder), top 300 by mentions", [(r[2], r[4]) for r in br if r[1] and r[1] <= 300], bend,
               "The 300 most-mentioned in zbMATH (Binder's ranking for 2026)."),
    collection("binder_top100", "Named open problems (Binder), top 100 by mentions", [(r[2], r[4]) for r in br if r[1] and r[1] <= 100], bend,
               "The 100 most-mentioned in zbMATH."),
    collection("binder_checked", "Named open problems (Binder), all 634, checked results only", [(r[2], r[4] if r[3] in ("settled", "lean") else None) for r in br], bend,
               "As the first row, but a problem counts as resolved only if the result is accepted or machine-checked in Lean (claims count as open)."),
    collection("binder_ai", "Named open problems (Binder), all 634, AI alone", [(r[2], r[4] if r[2] == "AI" else None) for r in br if r[2] != "centaur"], bend,
               "As the first row, but only resolutions credited to an AI; those by people with AI are left out."),
    collection("erdos", "Erdős problems, to 30 Jun 2026", [(r[2], r[4] if r[2] in ("AI", "centaur") else None) for r in er], wend,
               "Problems in the erdosproblems.com database not solved before the AI period and not found already solved in the literature. Resolved = a full solution by AI, or by people with AI, on the wiki of AI contributions, which was frozen on 30 Jun 2026."),
    collection("erdos_ai", "Erdős problems, to 30 Jun 2026, AI alone", [(r[2], r[4] if r[2] == "AI" else None) for r in er if r[2] != "centaur"], wend,
               "As the row above, but only the wiki's sections for AI working without significant human involvement."),
    collection("erdos_dec", "Erdős problems, to 5 Dec 2026 (undercounted)", [(r[2], r[4]) for r in er], E["end"],
               "Adds status changes in the database after the wiki froze (not attributed, assumed to involve AI). The site stopped tracking solved problems in October 2026, so later resolutions are undercounted."),
]

LL = {l["key"]: l for l in OP["lists"]["lists"]}
fm = LL["frontiermath-open"]
C.insert(5, collection("fm_open", "FrontierMath Open Problems (Epoch), to 14 Sep 2026", [(r[1], r[2]) for r in fm["rows"]], fm["end"],
                       "Epoch's pool of unsolved research problems whose solutions can be checked by computer, less one solved by people. Two of the eight AI solves have no date on Epoch's pages and are placed at the latest date they could have happened."))

# short lists: too few resolutions to fit a spread, so the slope is borrowed from the first row and only the mean is fitted
SETS = [("clay", "Millennium Prize problems"), ("smale", "Smale's problems"), ("hilbert", "Hilbert's problems"), ("landau", "Landau's problems")]
short = [(k, nm, [(r[2], r[4]) for r in br if k in r[5]], bend, "Binder") for k, nm in SETS]
short += [(l["key"], l["name"], [(r[1], r[2]) for r in l["rows"]], l["end"], "ai-discovery-data") for l in OP["lists"]["lists"] if l["key"] != "frontiermath-open"]
short.append(("erdos-prize", "Erdős problems with a cash prize", [(r[2], r[4] if r[2] in ("AI", "centaur") else None) for r in er if r[1]], wend, "erdosproblems"))
SH = []
for k, nm, rows, end, src in short:
    ref = next(c for c in C if c["key"] == ("erdos" if k == "erdos-prize" else "binder"))   # whose slope is borrowed
    A0 = ref["a"]
    res = sorted(dt for _, dt in rows if dt and dt <= end)
    ks, cs, gend = tabulate(res, end, FR)
    gend = at(FR, day(end)) if not res else gend
    m, bound = place(ks, cs, len(rows) - len(res), gend, A0)
    SH.append({"key": k, "name": nm, "n": len(rows), "solved": len(res), "end": end, "src": src, "g_end": round(gend, 2), "mean": round(m, 1), "bound": bound,
               "ref": ref["key"],
               "expected": round(float(expit(A0 * (gend - ref["d"]))) * len(rows), 1)})

math_b = [b for b in bench if b["area"] == "Math" and not b.get("extra")]
med = lambda v: float(np.median(v))
ratios = [b["early"]["sd"] / b["refit"]["sd"] for b in bench if "early" in b]
ratios_m = [b["early"]["sd"] / b["refit"]["sd"] for b in math_b if "early" in b]
out = {"snapshot": RAW["snapshot"], "pace": round(PACE, 2), "early_cut": EARLY,
       "frontier": [[datetime.date.fromordinal(d).isoformat(), round(e, 2)] for d, e in FR],
       "bench": bench, "open": C, "short": SH,
       "summary": {"sd_math_median": round(med([b["sd"] for b in math_b]), 2), "sd_all_median": round(med([b["sd"] for b in bench if not b.get("extra")]), 2),
                   "early_ratio_all": {"n": len(ratios), "median": round(med(ratios), 3), "q25": round(float(np.quantile(ratios, .25)), 3), "q75": round(float(np.quantile(ratios, .75)), 3)},
                   "early_ratio_math": {"n": len(ratios_m), "median": round(med(ratios_m), 3) if ratios_m else None}}}
(ROOT / "data" / "math_open.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))

print("frontier pace past the snapshot: %.1f points a year" % PACE)
print("\n%-44s %5s %6s %6s %6s  %s" % ("maths benchmark", "n", "diff", "slope", "sd", "early-data refit: sd (n, best score then) | all-data refit sd"))
for b in sorted(math_b, key=lambda b: b["d"]):
    e = b.get("early")
    print("%-44s %5d %6.1f %6.3f %6.1f  %s | %.1f" % (b["name"], b["n"], b["d"], b["a"], b["sd"], ("%.1f (%d, %.0f%%)" % (e["sd"], e["n"], 100 * e["best"])) if e else "-", b["refit"]["sd"]))
fe = bench[-1]
print("FrontierMath Erdos (not in ECI, fitted here): %d models, best %.1f%%, difficulty %.1f %s, sd %.1f %s" % (fe["n"], 100 * fe["best"], fe["d"], fe["mean_ci"], fe["sd"], fe["sd_ci"]))
print("median sd: maths %.1f, all benchmarks %.1f" % (out["summary"]["sd_math_median"], out["summary"]["sd_all_median"]))
print("early/all sd ratio:", out["summary"]["early_ratio_all"], "maths:", out["summary"]["early_ratio_math"])
print("\n%-62s %4s %4s %6s %14s %6s %12s  %s" % ("open problems", "n", "res", "mean", "90%", "sd", "90%", "sd: normal, loglog | lead 3m, 6m"))
for c in C:
    print("%-62s %4d %4d %6.1f %14s %6.1f %12s  %.1f, %.1f | %.1f, %.1f" % (c["name"][:62], c["n"], c["solved"], c["mean"], c["mean_ci"], c["sd"], c["sd_ci"],
          c["fam"]["normal"]["sd"], c["fam"]["loglog"]["sd"], c["lead"]["3"]["sd"], c["lead"]["6"]["sd"]))
    print("     ", [(p[0], round(100 * p[1], 1)) for p in c["pts"]])
print("\nshort lists, slope borrowed from a larger collection (Binder's %.3f): n at risk, resolved by AI (expected if as hard as that collection), mean difficulty" % C[0]["a"])
for h in SH:
    print("  %-52s %3d %3d (%4.1f)  %s%.1f   to %s" % (h["name"], h["n"], h["solved"], h["expected"], ">" if h["bound"] else " ", h["mean"], h["end"]))
