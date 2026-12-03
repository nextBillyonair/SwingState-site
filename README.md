# SwingState explorer

The interactive site for **SwingState: Benchmarking How AI Forecasters Search, Revise and Commit to Decisions**. Seven language models forecast 506 races in the 2026 U.S. midterm elections over five weeks.

Live at **https://nextbillyonair.github.io/SwingState-site/**. The paper and dataset belong to the [SwingState](https://github.com/nextBillyonair/SwingState) repository.

```
SwingState-site/
├── index.html          built: the site in one file
├── titles.js           built: page titles, loaded when the title search is used
├── favicon.png, favicon.svg, apple-touch-icon.png
├── src/                page markup, styles and charts
├── scripts/            extract*.py read the dataset and write generated/; build.py writes the two built files
├── generated/          the site's data, made from the dataset
└── .github/workflows/pages.yml
```

## Build

After editing `src/`, rebuild from the repo root. This needs only Python and the committed `generated/`:

```bash
python scripts/build.py
```

When the dataset changes, regenerate everything. This needs a clone of SwingState with its `data/` folder at `../SwingState` (or pass its path to `extract.py`, `extract_reasoning.py` and `extract_titles.py`):

```bash
pip install pandas pyarrow
python scripts/extract.py
python scripts/extract_reasoning.py
python scripts/extract_words.py
python scripts/extract_titles.py
python scripts/build.py
```

Open `index.html` in a browser to check it, then commit the built files with the source.

## Host

`.github/workflows/pages.yml` publishes `index.html`, `titles.js` and the icons (`favicon.svg`, `favicon.png`, `apple-touch-icon.png`) to GitHub Pages on every push to `main` that changes them. It runs no build.

## Notes

- `reasoning.json.gz` is inlined into `index.html` as base64 (about 5 MB of the page) and unzipped in the browser the first time the explorer scrolls into view. Its `r` array uses the same race × model × week × stage layout as `traj`; `q` is race × model × week.
- Races off the party axis (`party_axis = false` in `elections.csv`; only CA-40, Calvert vs Kim, both Republicans) get `dem_won = -2` in `site.json`, a note in `races[i][4]` and axis labels in `races[i][5]` (`NOTES` / `AXES` in `extract.py`). The race page labels the series Calvert / Kim. The scorecard and calibration score it on its contract through `outcome`, as in the paper; the word map leaves it out because it has no party lean.
- Everything in `app.js` runs as one script. If you delete an element from `src/index.html`, delete the code that draws into it too, or every chart after it stops.
- `words.json` (Across the aisle): a reason counts as D-leaning when its forecast is above 50% for the Democrat, R-leaning below; each term once per reason. The field guide is at the top of `extract_words.py`. The grep panel searches `reasoning.json.gz` in the browser. Find accepts any text: a word-map term opens its word file, anything else is searched in every reason.
- What they read: `titles.js` lists the main-path results the models were shown, one entry per title and link. The search matches whole words in the title; a hyphen ends a word, and a plural or possessive ending is allowed. The Who filter applies; Stage does not.
- `site.json` field guide: `races` [id, office, cook rating, dem_won], `traj` per race flattened as model × week × [before search, after search, after price] in thousandths of P(Dem), `mk` weekly market, `md` daily market from Sep 6, `sc` Brier ×100 per model × week × [before, after search, after price, market] on resolved races, `cal` calibration bins, `dom` / `ql` / `qs` search logs (results shown to the models), `coh` yes + no sums, `n_forecasts` the headline count.
- Model icons load from Google's favicon service. Where outside images are blocked, a colored letter shows instead.
- Thanks to Shubhaankar Gupta, who helped build the first version of this site.

## Third-party content

Page titles and links come from their publishers, retrieved through [Exa](https://exa.ai). Market prices and resolutions come from [Polymarket](https://polymarket.com), and race ratings from [The Cook Political Report](https://www.cookpolitical.com). Model outputs are subject to the terms of Anthropic, OpenAI and Google. None of them reviewed or endorse this site.
