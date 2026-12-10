# Citolab QTI Scoring Engine

Scores QTI assessment results: it runs the response processing of QTI 2.x and 3.0 items and
the outcome processing of a test, and writes the outcome variables into the assessment results.

The engine is available for several platforms. They score the same input the same way: they
share their test fixtures, and every package is checked against the same conformance cases.

| Package | Folder | Install |
| --- | --- | --- |
| C# / .NET | [`dotnet/`](dotnet) | `dotnet add package Citolab.QTI.ScoringEngine` |
| TypeScript / JavaScript (browser and Node) | [`typescript/`](typescript) | `npm install @citolab/qti-scoring-engine` |
| Python | [`python/`](python) | `pip install citolab-qti-scoring-engine` |

Usage, options and what is supported: see the README of each package. The C# README
([dotnet/README.md](dotnet/README.md)) is the full reference of the scoring behaviour.

## Repository layout

```
dotnet/        the C# engine (NuGet), its tests, the console tool and the conformance generator
typescript/    the TypeScript port (npm)
python/        the Python port (PyPI)
fixtures/      QTI items, tests and assessment results used by the tests of every package
conformance/   cases every package must score the same; the C# engine writes the expected values
```

## Tests

Each package has its own unit tests, in its own language, on the XML files in `fixtures/`.

On top of that, [`conformance/`](conformance) holds cases: which fixtures to score, how, and the
outcome values that must come out. The C# engine is the reference: it writes the expected
values, and the C#, TypeScript and Python test suites all run every case. A change in scoring
behaviour therefore shows up in one place for all packages. See
[conformance/README.md](conformance/README.md).

```bash
cd dotnet && dotnet test
```
```bash
cd typescript && npm ci && npm run test:all
```
```bash
cd python && uv sync && uv run pytest
```

## Releases

The three packages are released together, under one version, so a version number means the
same scoring everywhere. To release:

1. Set the version of every package, and describe the release in [CHANGELOG.md](CHANGELOG.md):

   ```bash
   python3 scripts/version.py 1.8.0
   ```

2. Commit. Before the first release, or after changing the npm settings, check that npm still
   trusts the workflow to publish: Actions > TypeScript > Run workflow. It publishes nothing.

3. Push a tag with that version:

   ```bash
   git tag v1.8.0 && git push origin v1.8.0
   ```

The tag starts the workflow of each package: it runs the tests, checks that the tag matches the
version, and publishes to NuGet, npm and PyPI with trusted publishing. CI also fails when the
versions of the packages differ.

## License

[MIT](LICENSE)
