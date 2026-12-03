"""Build generated/reasoning.json.gz: every model's written reason at each stage, plus the query it typed.

Usage (from the repo root):  python scripts/extract_reasoning.py [SWINGSTATE_DIR]
Default SWINGSTATE_DIR = ../SwingState (a clone of the SwingState repository). Race order is read from generated/site.json, so run this after
extract.py. It does not touch site.json.

Output fields: `r` flattened race × model × week × [before search, after search, after price],
same layout as `traj` in site.json ("" where there is no forecast); `q` race × model × week, the search query.
"""
import gzip
import json
import sys
from pathlib import Path

import pandas as pd

HERE = Path(__file__).resolve().parent.parent
D = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE.parent / "SwingState"
site = json.loads((HERE / "generated" / "site.json").read_text())
MODELS, WEEKS = site["models"], site["weeks"]
RI = {r[0]: i for i, r in enumerate(site["races"])}
MI = {m: i for i, m in enumerate(MODELS)}
NM, NW = len(MODELS), len(WEEKS)
STAGES = [("pre_search_p_dem", "pre_search_rationale"), ("post_search_p_dem", "post_search_rationale"),
          ("post_price_p_dem", "post_price_rationale")]

ep = pd.read_parquet(D / "data" / "episodes.parquet")
ep = ep[ep.race_id.isin(RI) & ep.model.isin(MI)]

R = [""] * (len(RI) * NM * NW * 3)
Q = [""] * (len(RI) * NM * NW)
for row in ep.itertuples():
    b = (RI[row.race_id] * NM + MI[row.model]) * NW + (row.week - 1)
    for k, (p, why) in enumerate(STAGES):
        if not pd.isna(getattr(row, p)):
            R[b * 3 + k] = (getattr(row, why) or "").strip()
    if isinstance(row.search_query, str):
        Q[b] = row.search_query.strip()

print("reasons", sum(1 for x in R if x), "queries", sum(1 for x in Q if x))
js = json.dumps({"r": R, "q": Q}, separators=(",", ":"), ensure_ascii=False).encode()
out = HERE / "generated" / "reasoning.json.gz"
out.write_bytes(gzip.compress(js, 9, mtime=0))
print(f"wrote {out.name} ({out.stat().st_size / 1e6:.1f} MB, {len(js) / 1e6:.1f} MB raw)")
