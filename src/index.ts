#!/usr/bin/env node
/**
 * Decode a secret message hidden in a published Google Doc.
 *
 * The doc contains a table of (x-coordinate, character, y-coordinate) rows.
 * Placing those characters on a 2D grid and printing the grid in a fixed-width
 * font reveals a sequence of uppercase letters — the secret message.
 *
 * Per the exercise: (0, 0) is the BOTTOM-LEFT corner of the grid, so y
 * increases upward. The renderer flips the grid vertically before printing.
 *
 * The single exported function required by the spec is `decodeSecretMessage`.
 *
 * Run as a CLI:
 *     node --loader ts-node/esm src/index.ts <url>
 *     node dist/index.js <url>            # after `npm run build`
 */

import * as cheerio from "cheerio";
import { fileURLToPath } from "node:url";

/**
 * One Unicode character placed at (x, y) on the grid.
 */
export interface GridPoint {
  char: string;
  x: number;
  y: number;
}

const HEADER_LABELS = new Set([
  "x-coordinate",
  "character",
  "y-coordinate",
]);

/**
 * Normalize any Google Doc URL to its "published to the web" form.
 *
 * Accepts:
 *   - https://docs.google.com/document/d/e/<id>/pub
 *   - https://docs.google.com/document/d/<id>/edit
 *   - https://docs.google.com/document/d/<id>/...
 */
export function toPublishedUrl(url: string): string {
  const trimmed = url.trim();

  if (trimmed.includes("/pub")) {
    return trimmed;
  }

  const match = trimmed.match(/\/document\/d\/(?:e\/)?([a-zA-Z0-9_-]+)/);
  if (!match) {
    throw new Error(`Unrecognized Google Doc URL: ${url}`);
  }

  const id = match[1];
  return `https://docs.google.com/document/d/e/${id}/pub`;
}

/**
 * Fetch the raw HTML of a published Google Doc.
 */
export async function fetchDocHtml(url: string): Promise<string> {
  const response = await fetch(toPublishedUrl(url), {
    redirect: "follow",
  });

  if (!response.ok) {
    throw new Error(
      `Failed to fetch Google Doc (${response.status} ${response.statusText}): ${url}`,
    );
  }

  return await response.text();
}

/**
 * Extract the table of (x, char, y) rows from the published HTML.
 *
 * Strategy:
 *   1. If the doc contains a real <table>, walk its rows and read the three
 *      cells from each data row (skipping the header row).
 *   2. Otherwise fall back to scanning the flattened text for the
 *      "x-coordinate / Character / y-coordinate" header triple, then read
 *      every subsequent triple.
 *
 * Both paths tolerate extra whitespace and zero-width characters that Google
 * Docs occasionally injects.
 */
export function parsePoints(html: string): GridPoint[] {
  const $ = cheerio.load(html);

  const tablePoints = parsePointsFromTable($);
  if (tablePoints.length > 0) {
    return tablePoints;
  }

  return parsePointsFromFlatText($);
}

function parsePointsFromTable($: cheerio.CheerioAPI): GridPoint[] {
  const points: GridPoint[] = [];

  $("table").each((_, table) => {
    const rows = $(table).find("tr");
    if (rows.length < 2) return;

    rows.each((rowIdx, row) => {
      const cells = $(row)
        .find("td, th")
        .map((_i, cell) => normalizeText($(cell).text()))
        .get();

      if (cells.length < 3) return;

      const [first, second, third] = cells;

      if (rowIdx === 0 && isHeaderRow(first, second, third)) {
        return;
      }

      const point = tryParseTriple(first, second, third);
      if (point) points.push(point);
    });
  });

  return points;
}

function parsePointsFromFlatText($: cheerio.CheerioAPI): GridPoint[] {
  const tokens = $("body")
    .find("p, span, td, th, li, div")
    .map((_i, el) => normalizeText($(el).text()))
    .get()
    .filter((t) => t.length > 0);

  let headerEnd = -1;
  for (let i = 0; i + 2 < tokens.length; i++) {
    const a = tokens[i];
    const b = tokens[i + 1];
    const c = tokens[i + 2];
    if (
      a !== undefined &&
      b !== undefined &&
      c !== undefined &&
      isHeaderLabel(a) &&
      isHeaderLabel(b) &&
      isHeaderLabel(c)
    ) {
      headerEnd = i + 3;
      break;
    }
  }

  if (headerEnd === -1) {
    return [];
  }

  const points: GridPoint[] = [];
  for (let i = headerEnd; i + 2 < tokens.length; i += 3) {
    const point = tryParseTriple(tokens[i], tokens[i + 1], tokens[i + 2]);
    if (point) {
      points.push(point);
    } else {
      break;
    }
  }

  return points;
}

function tryParseTriple(
  a: string | undefined,
  b: string | undefined,
  c: string | undefined,
): GridPoint | null {
  if (a === undefined || b === undefined || c === undefined) return null;

  const x = toInt(a);
  const y = toInt(c);

  if (x === null || y === null) return null;
  if (b.length === 0) return null;

  return { char: b, x, y };
}

function isHeaderRow(a?: string, b?: string, c?: string): boolean {
  return [a, b, c].every((cell) => cell !== undefined && isHeaderLabel(cell));
}

function isHeaderLabel(text: string): boolean {
  return HEADER_LABELS.has(text.trim().toLowerCase());
}

function normalizeText(raw: string): string {
  return raw.replace(/[\u200B-\u200D\uFEFF]/g, "").trim();
}

function toInt(raw: string): number | null {
  const cleaned = raw.replace(/[\u200B-\u200D\uFEFF]/g, "").trim();
  if (!/^-?\d+$/.test(cleaned)) return null;

  const n = Number.parseInt(cleaned, 10);
  if (!Number.isFinite(n) || n < 0) return null;

  return n;
}

/**
 * Render the points to a multi-line string.
 *
 * (0, 0) is the bottom-left corner of the grid, so the row with the largest y
 * is printed first. Missing positions are filled with a space.
 */
export function renderGrid(points: readonly GridPoint[]): string {
  if (points.length === 0) return "";

  let maxX = 0;
  let maxY = 0;
  for (const { x, y } of points) {
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }

  const width = maxX + 1;
  const height = maxY + 1;

  const grid: string[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => " "),
  );

  for (const { char, x, y } of points) {
    grid[y]![x] = char;
  }

  const lines: string[] = [];
  for (let row = height - 1; row >= 0; row--) {
    lines.push(grid[row]!.join("").trimEnd());
  }

  return lines.join("\n");
}

/**
 * The single function required by the exercise.
 *
 * Takes the URL for a published Google Doc, retrieves and parses the data,
 * and prints the decoded grid of characters to stdout.
 */
export async function decodeSecretMessage(url: string): Promise<void> {
  const html = await fetchDocHtml(url);
  const points = parsePoints(html);

  if (points.length === 0) {
    throw new Error(
      "No grid points were found in the document. " +
        "Make sure the URL points to a published Google Doc with the expected x/character/y table.",
    );
  }

  const output = renderGrid(points);
  console.log(output);
}

/**
 * CLI entrypoint. Only runs when this file is executed directly
 * (e.g. `node dist/index.js <url>`), not when imported as a module.
 */
async function main(): Promise<void> {
  const url = process.argv[2];

  if (!url) {
    console.error("Usage: decode-secret-message <google-doc-url>");
    process.exit(1);
  }

  try {
    await decodeSecretMessage(url);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Error: ${message}`);
    process.exit(1);
  }
}

const invokedFile = process.argv[1];
if (invokedFile && fileURLToPath(import.meta.url) === invokedFile) {
  void main();
}
