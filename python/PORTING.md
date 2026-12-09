# Porting notes

This package is a port of the C# engine at version 1.6.0, made from its TypeScript port. The
source mirrors the TypeScript file by file (`typescript/src/core/...` is
`src/qti_scoring_engine/core/...` in snake_case), so a change can be carried across one file at a
time. The C# test suite, as ported to TypeScript, runs here too, together with the shared
conformance cases.

Where the TypeScript port differs from C# on purpose, this port does the same: see
[typescript/PORTING.md](../typescript/PORTING.md). It covers the API (a function per kind of
processing, returning new documents; no `ProcessParallel`), the numbers (C# `float` arithmetic
and formatting are reproduced exactly), the errors that are logged instead of thrown, and the
C# behaviour that is kept as it is. This file lists only what is different in Python.

## API

- snake_case names; items, test and results are positional, the rest keyword-only.
- One XML library, lxml, so there is no `createScoringEngine(platform)`: the functions are
  module-level.
- Input may also be `bytes` or an `lxml.etree._Element`; trees and elements are deep-copied.
- The logger may be a `logging.Logger`: `warning` is used, or `warn` when there is no `warning`.

## XML

- Upgrading a 2.x item or test to QTI 3 builds a new root element, because lxml cannot rebind a
  namespace prefix in place. The scores are the same; the serialized namespace declarations can
  differ from the TypeScript output.
- External entities and network access are off in the parser.

## Regular expressions (`qti-pattern-match`)

Python's `re` has no `\p{...}` classes. General categories (`\p{L}`, `\p{Nd}`, ...) are
translated to character ranges. Scripts (`\p{Script=Latin}`) and binary properties
(`\p{Alphabetic}`) are not supported: such a pattern is logged as invalid and does not match,
where JavaScript and .NET would match. Variable-width lookbehind, which JavaScript and .NET
accept, is an error in Python; possessive quantifiers, which JavaScript rejects, are accepted.

## Numbers

JavaScript and Python numbers are the same IEEE doubles, and the TypeScript number code is
ported exactly (checked on 20,000 values against the TypeScript). Sums add up one value at a
time, in order: Python's `sum()` corrects rounding since 3.12, and C# and JavaScript do not.

## Command line

`qti-score` takes the same arguments and exits with the same codes (0, 1, 2) as the TypeScript
one. Messages for wrong arguments come from `argparse`.
