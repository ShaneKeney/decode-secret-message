# Decode Secret Message

A TypeScript solution to the "Decoding a Secret Message" coding exercise.

Given the URL of a published Google Doc containing a table of
`(x-coordinate, character, y-coordinate)` rows, this program fetches the doc,
rebuilds the 2D grid, and prints the hidden uppercase-letter message in
fixed-width font.

Single file, single exported function, no framework noise. Requires Node 18+.

## Spec

One function, `decodeSecretMessage(url)`, that:

1. Takes a string URL pointing at a published Google Doc, and
2. Prints the decoded grid of characters to stdout, displaying correctly
   oriented uppercase letters.

The coordinate system has its origin at the **bottom-left** corner — `y`
increases upward — so the renderer flips the grid vertically before printing.

## Install

```bash
npm install
```

## Run

Via CLI:

```bash
npm run decode -- "https://docs.google.com/document/d/e/<id>/pub"
```

Or call the function directly:

```ts
import { decodeSecretMessage } from "./src/index.js";

await decodeSecretMessage(
  "https://docs.google.com/document/d/e/<id>/pub",
);
```

Compiled output (after `npm run build`):

```bash
npm run build
node dist/index.js "<url>"
```

## Example

Running against the sample doc:

```bash
npm run decode -- "https://docs.google.com/document/d/e/2PACX-1vSvM5gDlNvt7npYHhp_XfsJvuntUhq184By5xO_pA4b_gCWeXb6dM6ZxwN8rE6S4ghUsCj2VKR21oEP/pub"
```

prints a 7-letter banner made of `█` and `░` characters.

## Tests

A small offline self-test covers the parser and the y-axis flip (no network
required):

```bash
npm test
```

## Project layout

```
src/
  index.ts     # everything: fetch, parse, render, decodeSecretMessage(), CLI
  selftest.ts  # offline tests for parser + renderer
```

## Notes on parsing

Google Docs published via "File > Share > Publish to web" render the data
table as an HTML `<table>` whose cells contain `<p>` tags. The parser:

1. Tries to read every row of every `<table>`, treating the first row as a
   header (`x-coordinate`, `Character`, `y-coordinate`) and each subsequent
   row as a data point.
2. Falls back to scanning a flat stream of `<p>` / `<span>` tokens for the
   same header triple followed by groups of three values.

Both strategies tolerate the zero-width characters and stray whitespace that
Google Docs occasionally emits.

## Tech

- TypeScript with strict mode + `noUncheckedIndexedAccess`
- Built-in `fetch` (Node 18+)
- [`cheerio`](https://cheerio.js.org/) for HTML parsing
- `ts-node` for development; `tsc` for production builds
