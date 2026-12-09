# citolab-qti-scoring-engine

Scores QTI assessment results: it runs the response processing of your items and the outcome
processing of your test, and writes the outcome variables into the assessment results it
returns.

This is the Python port of the C# [Citolab QTI Scoring Engine](https://github.com/Citolab/qti-scoring-engine/tree/main/dotnet)
(NuGet `Citolab.QTI.ScoringEngine`, version 1.6.0), by way of its
[TypeScript port](https://github.com/Citolab/qti-scoring-engine/tree/main/typescript). All three
live in one [repository](https://github.com/Citolab/qti-scoring-engine), run the same test
suite on the same fixtures, and are checked against the same conformance cases, whose expected
scores come from the C# engine.

- Reads QTI **2.x and 3.0** items and tests, and **QTI Results Reporting 2.x** assessment results.
- Works on XML text or [lxml](https://lxml.de) trees. The documents you pass in are never changed.
- Python 3.11 or later; one dependency, `lxml`.

## Installation

```bash
pip install citolab-qti-scoring-engine
```

## Quick start

```python
from qti_scoring_engine import process_responses_and_outcomes, serialize

scored = process_responses_and_outcomes(
    [item1_xml, item2_xml],  # the assessment items
    test_xml,  # the assessment test
    [result_xml],  # the assessment results to score
)
print(serialize(scored[0]))
```

Every function returns a list of scored results, as `lxml.etree._ElementTree`s, in the order of
the results passed in.

## Usage

| Function | Runs |
| --- | --- |
| `process_responses(items, results, ...)` | the response processing of every item |
| `process_outcomes(test, results, ...)` | the outcome processing of the test |
| `process_responses_and_outcomes(items, test, results, ...)` | both, responses first |

Items, tests and results may be `str`, `bytes`, `lxml.etree._ElementTree` or `lxml.etree._Element`.
The keyword arguments:

| Argument | |
| --- | --- |
| `logger` | Where processing steps and the errors that do not stop scoring are logged. A `logging.Logger` will do; anything with `info`, `warning` (or `warn`) and `error` does too. Nothing is logged by default. |
| `custom_operators` | Operators for `qti-custom-operator`, by the value of its `definition` attribute. |
| `options` | A `ResponseProcessingOptions` (not for `process_outcomes`). |

`ResponseProcessingOptions`:

| Field | |
| --- | --- |
| `strip_alphanumerics_from_numeric_responses` | A best effort to compare a response like `"12 euro"` as the number 12. Default `False`. |
| `qti_context_fields` | Fields for the `QTI_CONTEXT` record, by field identifier, such as `environmentIdentifier`. |

Invalid XML raises `ScoringEngineError`. Problems inside an item or test, such as an unknown
variable, are logged and scored as the C# engine scores them.

`parse(xml)` and `serialize(document)` read and write XML the way the engine does.

## Custom operators

A custom operator gets the values of the child expressions and returns the result, a
`BaseValue` or `None`:

```python
from dataclasses import replace


def trim(values):
    value = values[0] if values else None
    return replace(value, value=value.value.strip()) if value and value.value else value


process_responses(items, results, custom_operators={"my:Trim": trim})
```

The built-in `ParseCommaDecimal`, `ToAscii` and `Trim` operators of the C# engine are there
too, under the `depcp:`, `questify:` and `qade:` prefixes.

## Adding total scores to a test

`add_total_and_category_scores(test)` returns a copy of a test with `SCORE_TOTAL`,
`SCORE_TOTAL_WEIGHTED`, and the same per category (`SCORE_TOTAL_{category}`,
`SCORE_TOTAL_WEIGHTED_{category}`) added to its outcome processing. A 2.x test comes back as
QTI 3.

## Scoring a QTI package

The port of the C# `Console.ScoringEngine`. It scores every assessment result (`*.xml`) in a
folder with the items and the test of a QTI package, and writes the scored results to
`<results-folder>/processed`:

```bash
qti-score mypackage.zip ./assessmentResults
```

The package can be a zip file or the folder it was unzipped to; items and the test are found
through its `imsmanifest.xml`. Options: `--out <folder>`, `--responses-only`,
`--outcomes-only`, `--strip-alphanumerics`, `--verbose`, `--quiet`; `--help` lists them. The
same from code:

```python
from qti_scoring_engine import score_package

result = score_package("mypackage.zip", "./assessmentResults")
print(result.output_folder, result.files)
```

`open_package(path)` and `open_package_zip(data)` read a package without scoring anything.

## What is supported

The same as the C# engine: see the
[C# README](https://github.com/Citolab/qti-scoring-engine/tree/main/dotnet#what-is-supported)
for the supported expressions and how each operator behaves.

## Differences from the C# engine

See [PORTING.md](https://github.com/Citolab/qti-scoring-engine/blob/main/python/PORTING.md).

## Development

The package lives in the `python/` folder of the repository. Its tests read the XML fixtures in
`fixtures/` and the conformance cases in `conformance/` at the root of the repository.

```bash
cd python
uv sync
uv run pytest
uv run ruff check && uv run ruff format --check && uv run mypy
```

Releases are published from CI, together with the NuGet and the other package, when a version
tag such as `v1.7.0` is pushed; see
[Releases](https://github.com/Citolab/qti-scoring-engine#releases).

## License

MIT
