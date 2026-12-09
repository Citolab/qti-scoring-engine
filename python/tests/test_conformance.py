"""The conformance cases at the root of the repository, shared with the C# and TypeScript
packages. The C# engine wrote their expected values (dotnet/Conformance); this engine must
score every case the same. See conformance/README.md."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest
from lxml import etree

from qti_scoring_engine import (
    ResponseProcessingOptions,
    process_outcomes,
    process_responses,
    process_responses_and_outcomes,
)

REPOSITORY = Path(__file__).resolve().parents[2]
FIXTURES = REPOSITORY / "fixtures"
CASES = sorted((REPOSITORY / "conformance" / "cases").glob("*.json"))


def _local_name(element: etree._Element) -> str:
    return etree.QName(element).localname


def _children(element: etree._Element, name: str) -> list[etree._Element]:
    return [child for child in element if isinstance(child.tag, str) and _local_name(child) == name]


def _text(element: etree._Element) -> str:
    return "".join(element.itertext())


def _outcome_value(outcome_variable: etree._Element) -> Any:
    """The value of an outcome variable, as the C# generator writes it."""
    values = _children(outcome_variable, "value")
    cardinality = outcome_variable.get("cardinality")
    if cardinality == "record":
        return {value.get("fieldIdentifier", ""): _text(value) for value in values}
    if cardinality in ("multiple", "ordered"):
        return [_text(value) for value in values]
    if not values:
        return None
    return _text(values[0]) if len(values) == 1 else [_text(value) for value in values]


def _outcomes(assessment_result: etree._ElementTree) -> dict[str, Any]:
    """The outcome variables of every item and test result, by identifier."""
    root = assessment_result.getroot()

    def collect(name: str) -> dict[str, dict[str, Any]]:
        return {
            result.get("identifier", ""): {
                outcome.get("identifier", ""): _outcome_value(outcome)
                for outcome in _children(result, "outcomeVariable")
            }
            for result in _children(root, name)
        }

    outcomes: dict[str, Any] = {"itemResults": collect("itemResult")}
    test_results = collect("testResult")
    if test_results:
        outcomes["testResults"] = test_results
    return outcomes


def _read(path: str) -> str:
    # the fixtures as text, the way most callers pass them
    return (FIXTURES / path).read_text(encoding="utf-8-sig")


def _options(case: dict[str, Any]) -> ResponseProcessingOptions | None:
    options = case.get("options")
    if options is None:
        return None
    return ResponseProcessingOptions(
        strip_alphanumerics_from_numeric_responses=options.get(
            "stripAlphanumericsFromNumericResponses", False
        ),
        qti_context_fields=options.get("qtiContextFields"),
    )


def _run(case: dict[str, Any]) -> list[etree._ElementTree]:
    results = [_read(path) for path in case["results"]]
    items = [_read(path) for path in case.get("items", [])]
    test = _read(case["test"]) if "test" in case else None
    processing = case.get("processing", "both")
    if processing == "responses":
        return process_responses(items, results, options=_options(case))
    if processing == "outcomes":
        assert test is not None
        return process_outcomes(test, results)
    assert test is not None
    return process_responses_and_outcomes(items, test, results, options=_options(case))


def test_finds_the_cases() -> None:
    assert CASES


@pytest.mark.parametrize("case_file", CASES, ids=[case.stem for case in CASES])
def test_conformance(case_file: Path) -> None:
    case = json.loads(case_file.read_text(encoding="utf-8"))
    scored = _run(case)
    actual = {path: _outcomes(doc) for path, doc in zip(case["results"], scored, strict=True)}
    assert actual == case["expected"]
