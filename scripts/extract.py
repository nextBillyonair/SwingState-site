"""Build generated/site.json from the public SwingState data release.

Usage (from the repo root):  python scripts/extract.py [SWINGSTATE_DIR] [OUT_JSON]
Defaults: SWINGSTATE_DIR = ../SwingState (a clone of the SwingState repository),
OUT_JSON = generated/site.json. Reads SWINGSTATE_DIR/data/{elections.csv, episodes, markets,
searches, counterfactuals}.parquet.
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

HERE = Path(__file__).resolve().parent.parent
D = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE.parent / "SwingState"
OUT = sys.argv[2] if len(sys.argv) > 2 else str(HERE / "generated" / "site.json")
(HERE / "generated").mkdir(exist_ok=True)
P = lambda f, **kw: pd.read_parquet(D / "data" / f"{f}.parquet", **kw)

MODELS = ["claude-haiku-5-5", "claude-sonnet-5-5", "claude-opus-5-5",
          "gpt-6-luna", "gpt-6.1-sol", "gemini-3.8-flash", "gemini-3.1-pro-preview"]
MI = {m: i for i, m in enumerate(MODELS)}
WEEKS = ["t1", "t2", "t3", "t4", "t5"]
WAVES = [["t1", "2026-10-06"], ["t2", "2026-10-12"], ["t3", "2026-10-19"], ["t4", "2026-10-26"], ["t5", "2026-11-03"]]


def pm(x):
    return -1 if pd.isna(x) else int(round(float(x) * 1000))


# ---------------------------------------------------------------- races
el = pd.read_csv(D / "data" / "elections.csv")
# Races off the party axis (party_axis = False; only CA-40, Calvert vs Kim, both Republicans) show a note and
# their own axis labels. They are scored on their contract through `outcome`, as in the paper.
NOTES = {"house:CA-40": "Republican won · Calvert (R vs R)"}
AXES = {"house:CA-40": ["Calvert", "Kim", "Kim loses"]}  # labels for p > 50 / p < 50, and what p measures
NOAXIS = set(el.race_id[~el.party_axis.astype(bool)])
el["o"] = el.office.map({"house": 0, "senate": 1, "governor": 2}).fillna(9)
el = el.sort_values(["o", "race_id"])
RID = el.race_id.tolist()
RI = {r: i for i, r in enumerate(RID)}
print("races", len(RID), el.office.value_counts().to_dict(), "no party axis:", sorted(NOAXIS))

R = []
for r in el.itertuples():
    cook = r.cook_rating if isinstance(r.cook_rating, str) else ""
    if r.race_id in NOAXIS:
        R.append([r.race_id, r.office, cook, -2, NOTES.get(r.race_id, "Same-party race"),
                  AXES.get(r.race_id, ["YES", "NO", "yes"])])
    else:
        R.append([r.race_id, r.office, cook, -1 if pd.isna(r.dem_won) else int(r.dem_won)])

# ---------------------------------------------------------------- trajectories
ep = P("episodes")
ep = ep[ep.model.isin(MI) & ep.race_id.isin(RI)].copy()
ep["wk"] = "t" + ep.week.astype(str)
ep["final_or_search"] = ep.post_price_p_dem.fillna(ep.post_search_p_dem)
T = np.full((len(RID), 7, 5, 3), -1, dtype=int)
MK = np.full((len(RID), 5), -1, dtype=int)
for row in ep.itertuples():
    i, m, w = RI[row.race_id], MI[row.model], WEEKS.index(row.wk)
    T[i, m, w] = [pm(row.pre_search_p_dem), pm(row.post_search_p_dem), pm(row.post_price_p_dem)]
    if not pd.isna(row.market_p_dem):
        MK[i, w] = pm(row.market_p_dem)

# ---------------------------------------------------------------- daily market, P(Democrat)
md = P("polymarket")
md = md[(md.kind == "daily") & md.race_id.isin(RI)]
dates = pd.date_range("2026-09-06", "2026-11-02").strftime("%Y-%m-%d").tolist()
DI = {d: i for i, d in enumerate(dates)}
MD = np.full((len(RID), len(dates)), -1, dtype=int)
for row in md.itertuples():
    if row.date not in DI:
        continue
    v = row.p_dem
    MD[RI[row.race_id], DI[row.date]] = pm(v)
diffs = [abs(MK[i, 4] - MD[i, -1]) for i in range(len(RID)) if MK[i, 4] >= 0 and MD[i, -1] >= 0]
print("daily (Nov 2) vs T5 market, median and 95th pct diff (permille):", np.median(diffs), np.percentile(diffs, 95))

# ---------------------------------------------------------------- scorecard and calibration (resolved races, `outcome`)
res = ep[ep.outcome.notna()].copy()
res["y"] = res.outcome.astype(float)
SC = {}
for m in MODELS:
    rows = []
    for w in WEEKS:
        s = res[(res.model == m) & (res.wk == w)]
        b = lambda c: round(float(((s[c] - s.y) ** 2).mean() * 100), 3)
        rows.append([b("pre_search_p_dem"), b("post_search_p_dem"), b("final_or_search"), b("market_p_dem")])
    SC[m] = rows

CAL = {}
s5 = res[res.wk == "t5"]
for m in MODELS:
    s = s5[s5.model == m]
    p = s.final_or_search.clip(0, 0.9999)
    b = (p * 10).astype(int)
    CAL[m] = [[int((b == k).sum()), round(float(s.y[b == k].mean()), 3) if (b == k).sum() else None,
               round(float(p[b == k].mean()), 3) if (b == k).sum() else None] for k in range(10)]

# ---------------------------------------------------------------- search domains: results the models read on the main path
se = P("searches", columns=["search_id", "race_id", "week", "model", "experiment", "query", "results"])
se = se[(se.experiment == "main") & se.model.isin(MI)]
h = se[["model", "results"]].explode("results").dropna(subset=["results"])
h = h[h.results.map(lambda r: r["shown"])]  # only results the model was shown
h["domain"] = h.results.map(lambda r: r["domain"] or "")


def root(d):
    d = d.lower()
    if d.startswith("www."):
        d = d[4:]
    if d.endswith("decisiondeskhq.com") or d.endswith("ddhq.io"):
        return "decisiondeskhq.com"
    if d.endswith("wikipedia.org"):
        return "wikipedia.org"
    return d


h["d"] = h.domain.map(root)
h = h[h.d != ""]
top = h.d.value_counts().head(18).index.tolist()
tot = h.groupby("model").size()
DOM = {"domains": top,
       "share": {m: [round(float(((h.model == m) & (h.d == d)).sum() / tot[m]), 4) for d in top] for m in MODELS},
       "uniq": {m: int(h[h.model == m].d.nunique()) for m in MODELS}, "hits": {m: int(tot[m]) for m in MODELS}}
print(top)

# ---------------------------------------------------------------- queries
sq = se[se["query"].notna()]
QL = {m: np.histogram(sq[sq.model == m]["query"].str.split().str.len().clip(upper=40), bins=range(0, 42, 2))[0].tolist()
      for m in MODELS}
samp = sq[sq.race_id.isin(el[el.cook_rating == "Toss Up"].race_id)].sample(40, random_state=7)
QS = [[MI[r.model], f"t{r.week}", r.race_id, r.query] for r in samp.itertuples()]

# ---------------------------------------------------------------- coherence: P(YES) + P(NO) for the same contract
cf = P("counterfactuals", columns=["experiment", "model", "pair_id", "step", "p_yes", "kind"])
co = cf[(cf.experiment == "coherence") & cf.model.isin(MI)]
pv = co.pivot_table(index=["pair_id", "model"], columns="step", values="p_yes", aggfunc="mean").dropna().reset_index()
pv["sum"] = pv.coherence_YES + pv.coherence_NO
COH = {m: [int(round(x * 100)) for x in pv[pv.model == m]["sum"]] for m in MODELS}
print("coherence pairs", {m: len(v) for m, v in COH.items()})

# ---------------------------------------------------------------- headline count: every forecast in the release
n_fc = int(ep[["pre_search_p_dem", "price_only_p_dem", "post_search_p_dem", "post_price_p_dem"]].notna().sum().sum()
           + (cf.kind == "forecast").sum())
print("forecasts", n_fc)

out = {"models": MODELS, "weeks": WEEKS, "waves": WAVES, "races": R, "traj": T.reshape(len(RID), -1).tolist(),
       "mk": MK.tolist(), "dates": dates, "md": MD.tolist(), "sc": SC, "cal": CAL,
       "dom": DOM, "ql": QL, "qs": QS, "coh": COH, "n_forecasts": n_fc}
js = json.dumps(out, separators=(",", ":"))
open(OUT, "w").write(js)
print("bytes", len(js))
