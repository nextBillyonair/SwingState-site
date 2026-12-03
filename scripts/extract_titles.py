"""Build generated/titles.json.gz: the pages the models were shown on the main path, by title and link.

Usage (from the repo root):  python scripts/extract_titles.py [SWINGSTATE_DIR]
Default SWINGSTATE_DIR = ../SwingState (a clone of the SwingState repository). Race order is read from generated/site.json, so run this after extract.py.

Output: a list of [title, url, reads], one entry per (title, url). `reads` is sorted and holds one code per result
shown to a model: race * 35 + model * 5 + week, stored as differences from the previous code.
Results without a title are left out.
"""
import gzip
import json
import sys
from pathlib import Path

import pandas as pd

HERE = Path(__file__).resolve().parent.parent
D = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE.parent / "SwingState"
site = json.loads((HERE / "generated" / "site.json").read_text())
RI = {r[0]: i for i, r in enumerate(site["races"])}
MI = {m: i for i, m in enumerate(site["models"])}

se = pd.read_parquet(D / "data" / "searches.parquet", columns=["race_id", "week", "model", "experiment", "results"])
se = se[(se.experiment == "main") & se.race_id.isin(RI) & se.model.isin(MI)]

pages = {}
for row in se.itertuples():
    code = RI[row.race_id] * 35 + MI[row.model] * 5 + (int(row.week) - 1)
    for r in row.results if row.results is not None else ():
        title = " ".join((r["title"] or "").split())
        url = r["url"] or ""
        if r["shown"] and title and url.startswith(("http://", "https://")):
            pages.setdefault((title, url), []).append(code)

out = []
for (title, url), codes in sorted(pages.items()):
    codes.sort()
    out.append([title, url, [codes[0]] + [b - a for a, b in zip(codes, codes[1:])]])

print("pages", len(out), "results shown", sum(len(x[2]) for x in out))
js = json.dumps(out, separators=(",", ":"), ensure_ascii=False).encode()
f = HERE / "generated" / "titles.json.gz"
f.write_bytes(gzip.compress(js, 9, mtime=0))
print(f"wrote {f.name} ({f.stat().st_size / 1e6:.1f} MB, {len(js) / 1e6:.1f} MB raw)")
