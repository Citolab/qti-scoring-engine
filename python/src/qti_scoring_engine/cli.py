"""The qti-score command (node/cli.ts in the TypeScript)."""

from __future__ import annotations

import argparse
import sys
from collections.abc import Callable, Sequence
from pathlib import Path
from typing import NoReturn

from .core.options import ResponseProcessingOptions
from .package import Run, score_package

USAGE = """Usage: qti-score <package> <results-folder> [options]

Scores every assessment result (*.xml) in <results-folder> with the items and the test of a
QTI package, and writes the scored results to <results-folder>/processed.

  <package>             the QTI package: a .zip file, or the folder it was unzipped to

Options:
  -o, --out <folder>    write the scored results here instead
      --responses-only  run the response processing of the items only
      --outcomes-only   run the outcome processing of the test only
      --strip-alphanumerics
                        compare a numeric response like "12 euro" as 12
  -v, --verbose         log every processing step
  -q, --quiet           log nothing, not even errors
  -h, --help            show this help
"""


class _ArgumentError(Exception):
    pass


class _Parser(argparse.ArgumentParser):
    """An argument parser that reports a mistake instead of exiting."""

    def error(self, message: str) -> NoReturn:
        raise _ArgumentError(message)


def _parser() -> _Parser:
    parser = _Parser(prog="qti-score", add_help=False)
    parser.add_argument("positionals", nargs="*")
    parser.add_argument("-o", "--out")
    parser.add_argument("--responses-only", action="store_true")
    parser.add_argument("--outcomes-only", action="store_true")
    parser.add_argument("--strip-alphanumerics", action="store_true")
    parser.add_argument("-v", "--verbose", action="store_true")
    parser.add_argument("-q", "--quiet", action="store_true")
    parser.add_argument("-h", "--help", action="store_true")
    return parser


def _out(text: str) -> None:
    print(text, file=sys.stdout)


def _err(text: str) -> None:
    print(text, file=sys.stderr)


class _CliLogger:
    def __init__(self, verbose: bool) -> None:
        self.errors = 0
        self.info: Callable[[str], None] | None = (
            (lambda message: _err(f"info: {message}")) if verbose else None
        )

    def warning(self, message: str) -> None:
        _err(f"warn: {message}")

    def error(self, message: str) -> None:
        self.errors += 1
        _err(f"error: {message}")


class _QuietLogger:
    errors = 0


def main(argv: Sequence[str] | None = None) -> int:
    """Runs the command line tool; returns the exit code: 0 done, 1 failed, 2 wrong arguments."""
    args_list = list(sys.argv[1:] if argv is None else argv)
    try:
        args = _parser().parse_intermixed_args(args_list)
    except _ArgumentError as error:
        _err(f"{error}\n\n{USAGE}")
        return 2
    if args.help:
        _out(USAGE)
        return 0
    positionals: list[str] = args.positionals
    if len(positionals) != 2:
        _err(USAGE)
        return 2
    if args.responses_only and args.outcomes_only:
        _err("--responses-only and --outcomes-only cannot be combined.")
        return 2
    package_path, results_folder = positionals

    logger: _CliLogger | _QuietLogger = _QuietLogger() if args.quiet else _CliLogger(args.verbose)
    run: Run = "responses" if args.responses_only else "outcomes" if args.outcomes_only else "both"
    try:
        result = score_package(
            Path(package_path).resolve(),
            Path(results_folder).resolve(),
            output_folder=Path(args.out).resolve() if args.out else None,
            run=run,
            logger=logger,
            options=ResponseProcessingOptions(
                strip_alphanumerics_from_numeric_responses=args.strip_alphanumerics
            ),
        )
    except Exception as error:  # noqa: BLE001 - every failure is reported and makes exit code 1
        _err(f"error: {error}")
        return 1
    if not args.quiet:
        test = f" and test {result.test}" if result.test else ""
        _out(
            f"Scored {len(result.files)} assessment result(s) with {result.items} item(s)"
            f"{test} in {result.milliseconds / 1000:.2f}s."
        )
        errors = f" ({logger.errors} error(s) logged)" if logger.errors else ""
        _out(f"Written to {result.output_folder}{errors}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
