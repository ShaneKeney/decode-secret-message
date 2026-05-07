# Decode Secret Message

Decode a secret message hidden inside a published Google Doc. The doc contains
a table of `(x, character, y)` rows; when those characters are placed on a 2D
grid and printed in a fixed-width font, they spell out a sequence of uppercase
letters.

Written in TypeScript (Node 18+).

## Spec

A single function, `decodeSecretMessage(url)`, that:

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

Via CLI (preferred):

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

A compiled binary is also available after `npm run build`:

```bash
npm run build
node dist/index.js "<url>"
```

## Tests

A small offline self-test verifies the parser and the y-axis flip:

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
2. Falls back to scanning a flat stream of `<p>`/`<span>` tokens for the same
   header triple followed by groups of three values.

Both strategies tolerate the zero-width characters and stray whitespace that
Google Docs occasionally emits.
