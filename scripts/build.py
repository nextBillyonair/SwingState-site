"""Inline src/ and generated/ into index.html, and write titles.js, which the page loads only when the title search is used.

Usage (from the repo root):  python scripts/build.py
"""
from pathlib import Path
import base64, hashlib, json

ROOT = Path(__file__).resolve().parent.parent
src = ROOT / "src"

html = (src / "index.html").read_text()
css = (src / "styles.css").read_text()
js = (src / "app.js").read_text()
data = (ROOT / "generated" / "site.json").read_text()
words = (ROOT / "generated" / "words.json").read_text()  # from extract_words.py
json.loads(words)
why = base64.b64encode((ROOT / "generated" / "reasoning.json.gz").read_bytes()).decode()  # from extract_reasoning.py
titles = base64.b64encode((ROOT / "generated" / "titles.json.gz").read_bytes()).decode()  # from extract_titles.py
titles_src = "titles.js?v=" + hashlib.sha256(titles.encode()).hexdigest()[:10]  # a new build never meets an old cached copy
json.loads(data)  # fail early on a broken data file

for marker in ("/*@styles*/", "/*@data*/", "/*@words*/", "/*@why*/", "/*@titles*/", "/*@app*/"):
    assert html.count(marker) == 1, f"{marker} missing from src/index.html"

out = html.replace("/*@styles*/", css).replace("/*@data*/", data).replace("/*@words*/", words).replace("/*@why*/", why).replace("/*@titles*/", titles_src).replace("/*@app*/", js)
(ROOT / "index.html").write_text(out)
(ROOT / "titles.js").write_text(f'window.TITLES="{titles}";\n')
print(f"wrote index.html ({len(out) / 1024:.0f} KB) and titles.js ({len(titles) / 1024:.0f} KB)")
