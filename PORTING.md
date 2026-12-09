# Porting notes

This package is a port of the C# engine at version 1.6.0. The C# test suite was ported along
with it and runs on both builds. This file lists where the port behaves differently on purpose.

## API

- camelCase names, and `assessmentResults` instead of `AssessmentmentResults`.
- Functions instead of an `IScoringEngine` class; `createScoringEngine(platform)` gives one
  bound to your own XML parser.
- The engine returns new documents and never touches the context. The C# engine replaced
  `ctx.AssessmentmentResults` with the scored list, and changed the item documents it was given
  (a response processing template was written into them).
- `ProcessParallel` is gone: JavaScript runs one thing at a time. Run several engines in
  workers if you need throughput.
- `ILogger` becomes any object with `info`, `warn` and `error`, such as `console`.
- A custom operator is a function rather than an `ICustomOperator` class.
- XML with a leading byte order mark is accepted, as `XDocument` does.

## Console.ScoringEngine

Ported as the `qti-score` command and `scorePackage()` in the `/node` entry, Node only.

- Arguments only: there is no `appsettings.json`.
- The zip is read in memory instead of being extracted to a temporary folder, and an unzipped
  package folder works too.
- A package without a test runs the response processing only, with a warning, where the C#
  tool threw a NullReferenceException. `--responses-only` and `--outcomes-only` are new.
- No "press any key" at the end; the exit code is 0 when the results were written, 1 when the
  package or results could not be read, and 2 on wrong arguments.

## Numbers

C# keeps `float` (32 bits) and `double` (64 bits) apart; JavaScript only has 64-bit numbers.
Where the C# engine computes in `float`, the port rounds through `Math.fround`, so values add
up and compare the same (`0.1 + 0.2` equals `0.3`). Outcomes are written as C# writes them:
at most 7 significant digits, no exponent, no trailing zeros.

- Integers may have a sign. The C# engine parsed integers with `NumberStyles.AllowDecimalPoint`
  in the current culture, so `-1` never compared equal to `-1`, and on a machine set to Dutch
  `2.0` was not an integer.
- `qti-pattern-match` has no time-out: JavaScript regular expressions cannot be interrupted.
  `$` does not match before a trailing newline, as it does in .NET.

## Errors that no longer throw

Where the C# engine threw a `NullReferenceException` or similar on input it did not expect, the
port logs an error and carries on with NULL (or false, or 0, as the operator prescribes). Each
place is marked `// Deviation from C#` in the source. They include: a NULL child of `qti-max`,
`qti-min`, `qti-equal-rounded`, `qti-substring` and `qti-string-match`; a non-numeric child of
`qti-subtract`; `qti-match` of two empty containers; a polygon with an odd number of coordinates;
a non-numeric item outcome summed by `qti-test-variables`; a `qti-custom-operator` whose
definition is not registered; two declarations or results with the same identifier (the first
is used).

## Kept as they are

Some behaviour of the C# engine looks wrong but is kept, so both engines score the same:

- `qti-number-selected` and `qti-test-variables` only look at the first category of
  `include-category`.
- The polygon test does not check the closing edge, so it is only right for convex polygons.
- `qti-response-if` runs at most 100 rules.
