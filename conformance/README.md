# Conformance cases

Every package of this repository must score these cases the same. The C# engine is the
reference: it writes the expected values, and the test suite of every package runs every case
and compares.

## A case

One JSON file per case in [`cases/`](cases). Paths are relative to [`fixtures/`](../fixtures).

```json
{
  "description": "QTI 3 hotspot.",
  "processing": "responses",
  "items": ["30/ResponseProcessing/hs.xml"],
  "results": ["30/ResponseProcessing/hs-result-correct-1.xml"],
  "options": { "stripAlphanumericsFromNumericResponses": true },
  "expected": { "...": "written by the generator" }
}
```

| Field | |
| --- | --- |
| `description` | What the case covers. |
| `processing` | `responses` (the items), `outcomes` (the test) or `both`. |
| `items` | The assessment items. Needed for `responses` and `both`. |
| `test` | The assessment test. Needed for `outcomes` and `both`. |
| `addTotalAndCategoryScores` | Optional: `true` adds `SCORE_TOTAL`, `SCORE_TOTAL_WEIGHTED` and the same per category to the test first, as `AddTotalAndCategoryScores` does. |
| `results` | The assessment results to score, in order. |
| `options` | Optional: `stripAlphanumericsFromNumericResponses` and `qtiContextFields`, as the engines take them. |
| `expected` | Written by the generator; do not edit it by hand. |

`expected` holds, for every result, the outcome variables of each item result and test result
after scoring, by identifier:

```json
"30/ResponseProcessing/hs-result-correct-1.xml": {
  "itemResults": { "_111": { "SCORE": "1", "completionStatus": "completed" } },
  "testResults": { "TST-1": { "SCORE": "1" } }
}
```

A single value is a string, exactly as it is written in the result; `multiple` and `ordered`
values are arrays, a `record` is an object by field identifier, and an outcome without a value
is `null`. `testResults` is left out when a result has none.

## Candidates: responses in the case

Instead of `results`, a case can list `candidates`: each one's responses, by item and response
identifier, and the outcome values they score. Every candidate is scored on its own, with the
items of the case; the runner builds the assessment result from the responses (an `itemResult`
per item, a `responseVariable` per response). Name an item with no responses to score an
attempt without any.

```json
{
  "description": "Text entry with a string response: 2x/ResponseProcessing/1004.xml.",
  "processing": "responses",
  "items": ["2x/ResponseProcessing/1004.xml"],
  "candidates": [
    {
      "description": "Correct: RESPONSE rek",
      "responses": {
        "ITM-1004": { "RESPONSE": { "baseType": "string", "cardinality": "single", "value": "rek" } }
      },
      "expected": { "itemResults": { "ITM-1004": { "SCORE": "1" } } }
    }
  ]
}
```

A single response has a `value`; a `multiple` or `ordered` one has `values`, which may be
empty. `expected` is written by the generator, in the form described above for one result. Keep
the items of a case apart when they share an identifier: put them in separate cases.

## An expression case

An expression case checks QTI expressions on their own, without files to score. Each
expression is evaluated in the response processing of an item without declarations; write
attributes in single quotes, so the XML needs no escaping in JSON.

```json
{
  "description": "Math operators on their own.",
  "processing": "expressions",
  "expressions": [
    {
      "description": "qti-product multiplies its children",
      "expression": "<qti-product><qti-base-value base-type='integer'>3</qti-base-value><qti-base-value base-type='integer'>50</qti-base-value></qti-product>",
      "expected": { "baseType": "float", "value": "150" }
    }
  ]
}
```

`expected` is written by the generator, as for the other cases:

- a condition (`qti-match`, `qti-gt`, `qti-and`, ...) gives `true` or `false`;
- any other expression gives `null` for NULL, or an object with the `baseType`, the
  `cardinality` when the value has one, and then `value` for a single value, `values` for the
  members of a container, or `fields` for a record.

A value is compared as text, the way the engine writes it: `"150"` is not `"150.0"`.

Keep a test in the package itself when it checks what no case can: what is logged, a random
value, or the API of the package.

## The public API

The APIs differ per language, so their tests cannot be cases. `public-api.json` lists what the
public API of every package does instead: one behaviour per entry, with an `id` and a
`description`, and under `notIn` the packages it cannot apply to, and why.

Each package runs one test per behaviour that applies to it, named by its `id`, and fails when it
has no test for one, or has a test for a behaviour that is not listed. To add a behaviour, add it
to the list and write its test in every package:

- C#: `dotnet/Scoring.Tests/PublicApiTests.cs`
- TypeScript: `typescript/test/public-api.spec.ts`, for each entry of the package
- Python: `python/tests/test_public_api.py`

## Adding or changing a case

1. Put any new XML in `fixtures/` and write the case file, with `"expected": {}`. In an
   expression case, leave `expected` out of a new expression.
2. Write the expected values with the C# engine, from the repository root:

   ```bash
   dotnet run --project dotnet/Conformance
   ```

3. Check the expected values: they are what the C# engine does, which is not always what the
   QTI specification asks. Commit the case.
4. Run the tests of every package. A package that fails the case has a bug to fix, or a
   deliberate difference to document (in `typescript/PORTING.md` or `python/PORTING.md`).

When the C# engine changes behaviour on purpose, the C# conformance test fails until the
generator is run again; the changed `expected` values then show the other packages what to
change.

## Runners

- C#: `dotnet/Scoring.Tests/ConformanceTests.cs`, with the case code shared with the
  generator in `dotnet/Conformance/ConformanceCase.cs`.
- TypeScript: `typescript/test/conformance.spec.ts`, in Node and in Chromium, Firefox and
  WebKit.
- Python: `python/tests/test_conformance.py`.
