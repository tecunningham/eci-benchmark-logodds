"""Collect two lists of open maths problems, with the date an AI resolved each, into data/open_problems.json.

    python3 scripts/open_problems_data.py BINDER_HTML ERDOS_REPO ERDOS_WIKI DISCOVERY_REPO

BINDER_HTML  the saved page https://defensesindepth.bio/quantifying-the-mathocalypse/interactive/
             (Damon Binder, "Quantifying the mathocalypse", 2 Dec 2026): 970 named problems, ranked by
             mentions in zbMATH, each with who resolved it (people, AI, people with AI) and when.
ERDOS_REPO   a clone of https://github.com/teorth/erdosproblems (data/problems.yaml: status of each
             Erdős problem and the date it last changed).
ERDOS_WIKI   a clone of https://github.com/teorth/erdosproblems.wiki.git (the page "AI contributions to
             Erdős problems": per-problem AI results with dates; frozen on 30 Jun 2026).
DISCOVERY_REPO a clone of https://github.com/tecunningham/ai-discovery-data (problems/math-*: Ben Green's 100
             problems, The Open Problems Project, Thurston's questions, Bloom's top 10 Erdős problems, and Epoch's
             FrontierMath Open Problems, each with statuses read in Aug-Sep 2026). The Millennium, Smale, Hilbert
             and Landau lists are taken from Binder's page instead, which is more recent and dated to the day.

Only what the fit needs is kept: one row per problem, with a resolution date if an AI resolved it."""
import json, re, sys, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MON = {m: i + 1 for i, m in enumerate("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split())}


def binder(path):
    s = Path(path).read_text()
    i = s.index("window.RANKINGS = ") + len("window.RANKINGS = ")
    D, _ = json.JSONDecoder().raw_decode(s[i:])
    P = D["problems"]
    j = s.index("window.COLLECTIONS = ") + len("window.COLLECTIONS = ")
    sets = {}
    for c in json.JSONDecoder().raw_decode(s[j:])[0]:
        for pid in c["ids"]:
            sets.setdefault(pid, []).append(c["key"])
    rank = {e[0]: k + 1 for k, e in enumerate(D["top"]["2026"])}   # rank by mentions, among problems open at the start of 2026
    rows = []
    for k, p in enumerate(P):
        d = p.get("date") or ""
        if p["status"] != "O" and not d.startswith("2026"):
            continue                                   # resolved before 2026: not at risk in the AI period
        if p["by"] == "human":
            continue                                   # resolved by people alone in 2026 (12): left out of both counts
        if len(d) == 7:
            d += "-15"                                 # month-only dates (2)
        # [name, rank or null, who (AI / centaur / null), evidence (settled / lean / claim / null), date or null, lists it is on]
        rows.append([p["name"], rank.get(k), p["by"], p.get("level") if p["by"] else None, d or None, sets.get(p["id"], [])])
    return rows


def erdos(repo, wiki):
    import yaml
    P = yaml.safe_load((Path(repo) / "data" / "problems.yaml").read_text())
    w = (Path(wiki) / "AI-contributions-to-Erdős-problems.md").read_text()
    # wiki sections 1(a)-(d): rows whose outcome is a full solution of the problem as stated (not a variant, not a new
    # proof of something already solved, not a candidate). 2(a): solutions that turned out to be in the literature.
    full, lit = {}, set()
    for sec in re.split(r"\n### ", w):
        name = sec.split("\n", 1)[0]
        m = re.match(r"([12])\((\w)\)", name)
        if not m:
            continue
        key = m.group(1) + m.group(2)
        for line in sec.split("\n"):
            if not line.startswith("| [["):
                continue
            cells = [c.strip() for c in line.strip().strip("|").split("|")]
            num = re.match(r"\[\[(\d+)\]\]", cells[0]).group(1)
            if key == "2a":
                if any(c.startswith("🟢 Full solution") for c in cells):
                    lit.add(num)
                continue
            if key not in ("1a", "1b", "1c", "1d"):
                continue
            out = [c for c in cells if re.match("[🟢🟡🔴⚪]", c)]
            # 1(b) lists the AI outcome first and the literature second; 1(c) the literature first
            oc = out[0] if key == "1b" else out[-1]
            if not re.match(r"🟢 (Full solution|Solution to stronger problem)", oc) or "found" in oc:
                continue
            # a date, or a range of dates (the end is used)
            dm = [m for c in cells if re.search(r"\d \w{3}, \d{4}", c) and not c.startswith(("🟢", "🟡", "🔴", "⚪")) for m in re.finditer(r"(\d+) (\w{3}), (\d{4})", c)][-1]
            date = "%s-%02d-%02d" % (dm.group(3), MON[dm.group(2)], int(dm.group(1)))
            who = "centaur" if key == "1d" else "AI"
            if num not in full or date < full[num][1]:
                full[num] = [who, date, key]
    DONE = ("proved", "disproved", "solved")
    rows = []
    for p in P:
        n, st, fs = p["number"], p["informal_status"], p["formal_status"]
        prize = p["prize"] != "no"
        if n in full:                                  # resolved by AI or with AI, per the wiki (to 30 Jun 2026)
            rows.append([n, prize, full[n][0], "wiki " + full[n][2], full[n][1]])
        elif n in lit:
            continue                                   # was already solved in the literature: never at risk
        elif st["state"] in DONE:
            if st["last_update"] >= "2026-07-01":      # resolved after the wiki froze: no attribution in the data
                rows.append([n, prize, "unattributed", "status", st["last_update"]])
            # else: solved before the AI period, or by people (or by literature search) during it: left out
        elif fs["state"] == "Lean" and fs.get("last_update", "") >= "2026-07-01":
            rows.append([n, prize, "unattributed", "lean", fs["last_update"]])   # "open (Lean)": machine-checked, not yet read by a person
        else:
            rows.append([n, prize, None, None, None])  # open (including the few reduced to a finite computation)
    return rows


# lists in ai-discovery-data: (folder, file, name, date the statuses were read). Resolutions by AI are dated by hand
# (none of these lists records a date to the day).
LISTS = [("math-green", "green-problems.csv", "Ben Green's 100 open problems", "2025-12-31"),   # statuses are those of the list's December 2025 revision
         ("math-topp", "topp-problems.csv", "The Open Problems Project (computational geometry)", "2026-08-14"),
         ("math-thurston", "thurston-questions.csv", "Thurston's 24 questions", "2026-08-14"),
         ("math-erdos-top10", "erdos-top10-problems.csv", "Bloom's top 10 Erdős problems", "2026-12-02")]
# top 10 Erdős problems, brought up to date from the other two sources: 90 unit distances (OpenAI model); 571 (proved,
# Lean, in the Erdős database); 3 (Lean proof from OpenAI in the database, not yet read by a person); 20 sunflower (Binder)
AI_DATES = {("math-erdos-top10", "90"): "2026-05-20", ("math-erdos-top10", "571"): "2026-09-03",
            ("math-erdos-top10", "3"): "2026-10-16", ("math-erdos-top10", "20"): "2026-11-24"}


def discovery(repo):
    import csv
    out = []
    for folder, f, name, read in LISTS:
        rows = []
        for r in csv.DictReader((Path(repo) / "problems" / folder / f).open()):
            ai = AI_DATES.get((folder, r["problem_id"]))
            if r["status"] in ("open", "partial", "claimed") or ai:
                rows.append([r["short_name"], "AI" if ai else None, ai])
            else:
                assert r["status"] in ("resolved", "contested", "vague") and (r["resolved_year"] or "0") < "2026", r   # resolved by people before 2026, or not a well-posed problem
        out.append({"key": folder[5:], "name": name, "end": read, "cols": ["name", "who", "date"], "rows": rows})
    # FrontierMath Open Problems: two solves have no date on Epoch's pages
    d = Path(repo) / "problems" / "math-frontiermath-open"
    sol = {r["slug"]: r for r in csv.DictReader((d / "frontiermath-open-solutions.csv").open())}
    undated = {"explicit-deformations": "2026-03-12", "genus-2-rational-points": "2026-09-14"}   # solved by the page's removal note; by the day the pages were read
    rows = []
    for r in csv.DictReader((d / "frontiermath-open-problems.csv").open()):
        if r["status"] == "solved_human":
            continue
        dt = (sol[r["slug"]]["date"] or undated[r["slug"]]) if r["status"] == "solved_ai" else None
        rows.append([r["title"], "AI" if dt else None, dt, r["notability"]])
    out.append({"key": "frontiermath-open", "name": "FrontierMath Open Problems (Epoch)", "end": "2026-09-14", "cols": ["name", "who", "date", "notability"], "rows": rows})
    return out


if __name__ == "__main__":
    b, repo, wiki, disc = sys.argv[1:5]
    out = {"built": datetime.date.today().isoformat(),
           "binder": {"source": "https://defensesindepth.bio/quantifying-the-mathocalypse/", "end": "2026-12-02",
                      "cols": ["name", "rank", "who", "evidence", "date", "lists"], "rows": binder(b)},
           "erdos": {"source": "https://github.com/teorth/erdosproblems", "wiki_end": "2026-06-30", "end": "2026-12-05",
                     "cols": ["number", "prize", "who", "evidence", "date"], "rows": erdos(repo, wiki)},
           "lists": {"source": "https://github.com/tecunningham/ai-discovery-data", "lists": discovery(disc)}}
    (ROOT / "data" / "open_problems.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    for l in out["lists"]["lists"]:
        print(l["key"], len(l["rows"]), "at risk;", sum(1 for x in l["rows"] if x[2]), "resolved by AI")
    for k in ("binder", "erdos"):
        r = out[k]["rows"]
        print(k, len(r), "at risk;", sum(1 for x in r if x[4]), "resolved:", {w: sum(1 for x in r if x[2] == w) for w in ("AI", "centaur", "unattributed")})
