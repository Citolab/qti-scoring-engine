# @citolab/qti-scoring-engine

Scores QTI assessment results: it runs the response processing of your items and the outcome
processing of your test, and writes the outcome variables into the assessment results it
returns. Runs in the browser and in Node (and Deno, Bun and workers).

This is the TypeScript port of the C# [Citolab QTI Scoring Engine](https://github.com/Citolab/qti-scoring-engine)
(NuGet `Citolab.QTI.ScoringEngine`). It is ported from version 1.6.0 and runs the same test suite.

- Reads QTI **2.x and 3.0** items and tests, and **QTI Results Reporting 2.x** assessment results.
- Works on XML strings or DOM `Document`s. Nothing is read from or written to disk, and the
  documents you pass in are never changed.
- One dependency, `@xmldom/xmldom`, and only outside the browser.

## Installation

```bash
npm install @citolab/qti-scoring-engine
```

ESM only. Node 20.19 or later.

## Quick start

```ts
import { processResponsesAndOutcomes, serialize } from '@citolab/qti-scoring-engine';

const scored = processResponsesAndOutcomes({
  assessmentItems: [itemXml1, itemXml2], // strings or Documents
  assessmentTest: testXml,
  assessmentResults: [resultXml],
  logger: console, // optional
});

const scoredXml = serialize(scored[0]);
```

## Usage

| function                       | runs                                                | needs             |
| ------------------------------ | --------------------------------------------------- | ----------------- |
| `processResponses`             | the response processing of every item               | `assessmentItems` |
| `processOutcomes`              | the outcome processing of the test                  | `assessmentTest`  |
| `processResponsesAndOutcomes`  | response processing first, then outcome processing  | both              |

Each returns the scored assessment results as `Document`s, in the order they were passed in.
`serialize(doc)` writes one back to XML and `parse(xml)` reads XML into a `Document`.

### The context

| property            | used by   | description                                                                                         |
| ------------------- | --------- | --------------------------------------------------------------------------------------------------- |
| `assessmentResults` | both      | The assessment results to score. For response processing an `itemResult` holds the candidate's responses. |
| `assessmentItems`   | responses | The assessment items, QTI 2.x or 3.0.                                                               |
| `assessmentTest`    | outcomes  | The assessment test, QTI 2.x or 3.0.                                                                |
| `logger`            | both      | Optional. Anything with `info`, `warn` and `error` methods, such as `console`.                      |
| `customOperators`   | responses | Optional. See [Custom operators](#custom-operators).                                                |

### Options

The second argument of `processResponses` and `processResponsesAndOutcomes`:

```ts
processResponses(ctx, {
  stripAlphanumericsFromNumericResponses: true,
  qtiContextFields: { environmentIdentifier: 'ENV_1' },
});
```

| option                                   | description                                                                                       |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `stripAlphanumericsFromNumericResponses` | Compares a response like `"12 euro"` as the number `12`: everything but digits and the first dot is dropped before an integer or float is compared. |
| `qtiContextFields`                       | Fields for the `QTI_CONTEXT` record. The engine fills `candidateIdentifier` and `testIdentifier` itself. |

### What the engine changes

The same as the C# engine; its README describes it in full. In short, per item result:
outcomes that the response processing writes are reset to their default and recalculated
(except for adaptive items, which carry their state from attempt to attempt); other outcomes,
and outcomes marked `external-scored="human"`, are left alone. Per test result: a `testResult`
is added when there is none, and the outcomes the outcome processing writes are recalculated.

## Custom operators

A custom operator is a function that gets the values of the child expressions and returns the
result, registered under the `definition` attribute of `qti-custom-operator`:

```ts
processResponses({
  assessmentItems,
  assessmentResults,
  customOperators: {
    'my:Trim': ([value]) => (value ? { ...value, value: value.value?.trim() } : null),
  },
});
```

The built-in `ParseCommaDecimal`, `ToAscii` and `Trim` operators of the C# engine are there
too, under the `depcp:`, `questify:` and `qade:` prefixes.

## Adding total scores to a test

```ts
import { addTotalAndCategoryScores } from '@citolab/qti-scoring-engine';

const test = addTotalAndCategoryScores(testXml);
```

Adds `SCORE_TOTAL`, `SCORE_TOTAL_WEIGHTED` and the same per category to the outcome
processing of a copy of the test.

## Browser and Node

The package has two builds, picked by your bundler or runtime through the `exports` map:

- **browser**: XML goes through the browser's own `DOMParser` and `XMLSerializer`. Nothing
  else is bundled.
- **default** (Node, Deno, Bun, workers): XML goes through `@xmldom/xmldom`.

Both are tested on the same suite: in Node, and in Chromium, Firefox and WebKit.

## Differences from the C# engine

See [PORTING.md](PORTING.md).

## Development

```bash
npm install
npx playwright install chromium firefox webkit   # once, for the browser tests
npm test              # the suite in Node
npm run test:all      # in Node and in the three browsers
npm run check         # typecheck, all tests, build and package lint
```

Releases are published from CI when a `v*` tag is pushed (npm trusted publishing).
