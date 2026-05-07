import { parsePoints, renderGrid } from "./index.js";

/**
 * Lightweight self-test. Runs offline; verifies:
 *   1. parsePoints handles the table form Google Docs publishes.
 *   2. parsePoints handles the flat-paragraph fallback form.
 *   3. renderGrid flips the y-axis so (0,0) is the bottom-left corner.
 */

const cases: Array<{ name: string; run: () => void }> = [];

function test(name: string, run: () => void): void {
  cases.push({ name, run });
}

function assertEqual<T>(actual: T, expected: T, label: string): void {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) {
    throw new Error(`${label}\n  expected: ${e}\n  actual:   ${a}`);
  }
}

test("renderGrid: y=0 is bottom row, y increases upward", () => {
  // 'T' on a 3x3 grid:
  //   y=2: # # #   (top)
  //   y=1: . # .
  //   y=0: . # .   (bottom)
  const points = [
    { char: "#", x: 0, y: 2 },
    { char: "#", x: 1, y: 2 },
    { char: "#", x: 2, y: 2 },
    { char: "#", x: 1, y: 1 },
    { char: "#", x: 1, y: 0 },
  ];

  const expected = ["###", " #", " #"].join("\n");
  assertEqual(renderGrid(points), expected, "T glyph");
});

test("renderGrid: empty cells become spaces", () => {
  const points = [
    { char: "X", x: 0, y: 0 },
    { char: "X", x: 2, y: 1 },
  ];

  const expected = ["  X", "X"].join("\n");
  assertEqual(renderGrid(points), expected, "sparse grid");
});

test("parsePoints: parses a Google-Docs-style <table>", () => {
  const html = `
    <html><body>
      <table>
        <tr><td><p>x-coordinate</p></td><td><p>Character</p></td><td><p>y-coordinate</p></td></tr>
        <tr><td><p>0</p></td><td><p>█</p></td><td><p>0</p></td></tr>
        <tr><td><p>1</p></td><td><p>▀</p></td><td><p>2</p></td></tr>
      </table>
    </body></html>`;

  const points = parsePoints(html);
  assertEqual(
    points,
    [
      { char: "█", x: 0, y: 0 },
      { char: "▀", x: 1, y: 2 },
    ],
    "table-form parsing",
  );
});

test("parsePoints: falls back to flat <p> tokens when there is no table", () => {
  const html = `
    <html><body>
      <p>x-coordinate</p><p>Character</p><p>y-coordinate</p>
      <p>0</p><p>A</p><p>0</p>
      <p>1</p><p>B</p><p>1</p>
    </body></html>`;

  const points = parsePoints(html);
  assertEqual(
    points,
    [
      { char: "A", x: 0, y: 0 },
      { char: "B", x: 1, y: 1 },
    ],
    "flat-token fallback",
  );
});

test("end-to-end: 'F' glyph round-trips correctly", () => {
  // Hand-rolled 'F' shape (width 4, height 5) using █ and ▀.
  // y-axis grows upward, so the top bar of F is at the largest y.
  const html = `
    <html><body><table>
      <tr><td>x-coordinate</td><td>Character</td><td>y-coordinate</td></tr>
      ${[
        // top bar (y=4)
        ["0", "█", "4"],
        ["1", "▀", "4"],
        ["2", "▀", "4"],
        ["3", "▀", "4"],
        // left column
        ["0", "█", "3"],
        ["0", "█", "2"],
        ["0", "█", "1"],
        ["0", "█", "0"],
        // middle bar (y=2)
        ["1", "▀", "2"],
        ["2", "▀", "2"],
      ]
        .map(
          ([x, c, y]) =>
            `<tr><td>${x}</td><td>${c}</td><td>${y}</td></tr>`,
        )
        .join("")}
    </table></body></html>`;

  const points = parsePoints(html);
  const grid = renderGrid(points);

  const expected = [
    "█▀▀▀",
    "█",
    "█▀▀",
    "█",
    "█",
  ].join("\n");

  assertEqual(grid, expected, "F glyph");
});

let failures = 0;
for (const c of cases) {
  try {
    c.run();
    console.log(`  ok  ${c.name}`);
  } catch (err) {
    failures++;
    const msg = err instanceof Error ? err.message : String(err);
    console.log(`  FAIL ${c.name}\n     ${msg}`);
  }
}

if (failures > 0) {
  console.error(`\n${failures} test(s) failed.`);
  process.exit(1);
} else {
  console.log(`\nAll ${cases.length} tests passed.`);
}
