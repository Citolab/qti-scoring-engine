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

## Adding or changing a case

1. Put any new XML in `fixtures/` and write the case file, with `"expected": {}`.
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
