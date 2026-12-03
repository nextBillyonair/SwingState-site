"""Build generated/words.json: which words in the models' written reasons go with Democratic or Republican forecasts.

Usage (from the repo root):  python scripts/extract_words.py
Reads generated/site.json and generated/reasoning.json.gz, so run it after extract.py and extract_reasoning.py.

A reason counts as Democratic-leaning when the forecast it came with is above 50% for the Democrat and
Republican-leaning when it is below 50%. Every term is counted once per reason (document frequency).
CA-40 (two Republicans, no party axis) is left out.

Output fields:
  v    vocabulary, [term, kind]; kind w = plain word, p = party word, n = name or place; phrases contain a space
  sl   slice names, who (0 = all, 1..7 = model) x stage (0 = all, 1 = before search, 2 = after search, 3 = after price)
  N    per slice [Democratic-leaning reasons, Republican-leaning reasons]
  c    per slice, flat [dem count, rep count] for every term in v
  wk   all models, all stages, per term flat over 5 weeks [dem count, rep count]; wN the week totals
"""
import json, gzip, re
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
site = json.loads((HERE / "generated" / "site.json").read_text())
why = json.loads(gzip.decompress((HERE / "generated" / "reasoning.json.gz").read_bytes()))
R, T, RACES = why["r"], site["traj"], site["races"]
NM, NW = len(site["models"]), len(site["weeks"])

STOP = set("""a about above after again against all almost along also although am among an and any are around as at away
be because been before being below between both but by can could did do does doing down during each either else enough even
ever every few for from further had has have having he her here hers him his how however i if in into is it its itself just
least less like likely may me might more most much must my near nearly no nor not now of off on once one only or other our
out over own per perhaps quite rather really same she should since so some still such than that the their them then there
these they this those though through thus to too toward towards under until up upon us very via was we were what when where
whether which while who whom whose why will with within without would yet you your s t i.e e.g etc vs""".split())
PARTY = re.compile(r"democrat|republican|(^|-)(gop|dems?|d|r|blue|red|dccc|nrcc|dnc|rnc)$|liberal|conservative|progressive")
L = r"[^\W\d_]"  # any letter, accents included, so "Martínez" stays one word
TOK = re.compile(rf"(?<![\w'\-]){L}(?:(?:{L}|['\-])*{L})?")  # not the "th" of "7th"
SENT = re.compile(r"(?<=[.!?;:])\s+|\n+")

def words(text):
    """[(lower, original, sentence_initial)] per sentence."""
    out = []
    for sent in SENT.split(text.replace("’", "'").replace("‘", "'").replace("–", "-").replace("—", " ")):
        toks = []
        for k, m in enumerate(TOK.finditer(sent)):
            o = m.group(0)
            if o.endswith("'s"): o = o[:-2]
            o = o.strip("'-")
            if not o: continue
            toks.append((o.lower(), o, k == 0))
        out.append(toks)
    return out

docs = []       # (week, model, stage, side, set of terms)
caps = Counter(); seen = Counter()
for i, race in enumerate(RACES):
    if race[3] == -2: continue
    for m in range(NM):
        for w in range(NW):
            for s in range(3):
                k = (m * NW + w) * 3 + s
                p, text = T[i][k], R[i * NM * NW * 3 + k]
                if p < 0 or not text or p == 500: continue
                terms = set()
                for sent in words(text):
                    for lo, o, first in sent:
                        if not first:
                            seen[lo] += 1
                            if o[0].isupper(): caps[lo] += 1
                    lows = [t[0] for t in sent]
                    terms.update(x for x in lows if x not in STOP and len(x) > 1)
                    terms.update(f"{a} {b}" for a, b in zip(lows, lows[1:]) if a not in STOP and b not in STOP and len(a) > 1 and len(b) > 1)
                docs.append((w, m, s, 0 if p > 500 else 1, terms))
print("reasons", len(docs))

df = Counter()
for d in docs: df.update(d[4])
def kind(t):
    parts = t.split()
    if any(PARTY.search(x) for x in parts): return "p"
    if any(seen[x] >= 5 and caps[x] / seen[x] > .6 or x.upper() == x and len(x) == 2 for x in parts): return "n"
    return "w"
uni = [t for t, n in df.items() if " " not in t and n >= 60]
bi = [t for t, n in df.items() if " " in t and n >= 120]
V = sorted(uni, key=lambda t: (-df[t], t)) + sorted(bi, key=lambda t: (-df[t], t))  # ties by name, so runs match
VI = {t: j for j, t in enumerate(V)}
print("vocab", len(uni), "words,", len(bi), "phrases")

slices = [(who, st) for who in range(NM + 1) for st in range(4)]
SI = {x: j for j, x in enumerate(slices)}
C = [[0] * (2 * len(V)) for _ in slices]
N = [[0, 0] for _ in slices]
WK = [0] * (2 * NW * len(V)); WN = [[0, 0] for _ in range(NW)]
for w, m, s, side, terms in docs:
    ids = [VI[t] for t in terms if t in VI]
    for who in (0, m + 1):
        for st in (0, s + 1):
            j = SI[(who, st)]; N[j][side] += 1; row = C[j]
            for t in ids: row[2 * t + side] += 1
    WN[w][side] += 1
    for t in ids: WK[(t * NW + w) * 2 + side] += 1

out = {"v": [[t, kind(t)] for t in V], "sl": slices, "N": N, "c": C, "wk": WK, "wN": WN}
js = json.dumps(out, separators=(",", ":"))
(HERE / "generated" / "words.json").write_text(js)
print(f"wrote words.json ({len(js) / 1e3:.0f} KB)", Counter(k for _, k in out["v"]))
