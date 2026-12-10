"""The conformance cases at the root of the repository, shared with the C# and TypeScript
packages. The C# engine wrote their expected values (dotnet/Conformance); this engine must
score every case the same. See conformance/README.md."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any
from xml.sax.saxutils import escape as xml_escape

import pytest
from lxml import etree

from helpers import (
    create_assessment_item,
    get_default_response_processing_context,
    get_expression_factory,
    parse_element,
)
from qti_scoring_engine import (
    ResponseProcessingOptions,
    add_total_and_category_scores,
    process_outcomes,
    process_responses,
    process_responses_and_outcomes,
)

REPOSITORY = Path(__file__).resolve().parents[2]
FIXTURES = REPOSITORY / "fixtures"
CASES = sorted((REPOSITORY / "conformance" / "cases").glob("*.json"))
_LOADED = {path: json.loads(path.read_text(encoding="utf-8")) for path in CASES}
SCORING_CASES = [
    path for path, case in _LOADED.items() if case["processing"] != "expressions" and "candidates" not in case
]
CANDIDATES = [
    pytest.param(case, candidate, id=f"{path.stem}: {candidate['description']}")
    for path, case in _LOADED.items()
    for candidate in case.get("candidates", [])
]
EXPRESSIONS = [
    pytest.param(entry, id=f"{path.stem}: {entry['description']}")
    for path in CASES
    for case in [json.loads(path.read_text(encoding="utf-8"))]
    if case["processing"] == "expressions"
    for entry in case["expressions"]
]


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


def _value(value: Any) -> Any:
    """A value as the C# generator writes it: base type, cardinality, then value, values or fields."""
    if value is None:
        return None
    json_value: dict[str, Any] = {"baseType": value.base_type}
    if value.cardinality is not None:
        json_value["cardinality"] = value.cardinality
    if value.value is not None:
        json_value["value"] = value.value
    if value.values is not None:
        json_value["values"] = list(value.values)
    if value.fields is not None:
        json_value["fields"] = {key: _value(value.fields[key]) for key in sorted(value.fields)}
    return json_value


def _evaluate(expression_xml: str) -> Any:
    """An expression on its own, in the response processing of an item without declarations."""
    context = get_default_response_processing_context(create_assessment_item([], None, "ITM-EXPRESSION"))
    factory = get_expression_factory()
    element = parse_element(expression_xml)
    condition = factory.get_condition_expression(element, False)
    if condition is not None:
        return condition.execute(context)
    expression = factory.get_value_expression(element, False)
    assert expression is not None, f"Not an expression: {_local_name(element)}"
    return _value(expression.apply(context))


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


def _candidate_result(responses: dict[str, dict[str, dict[str, Any]]]) -> str:
    """The assessment result of a candidate, as the C# generator builds it (CandidateResult)."""
    item_results = []
    for item, variables in responses.items():
        response_variables = []
        for identifier, variable in variables.items():
            values = variable.get("values")
            if values is None:
                values = [] if variable.get("value") is None else [variable["value"]]
            value_elements = "".join(f"<value>{xml_escape(value)}</value>" for value in values)
            response_variables.append(
                f'<responseVariable identifier="{identifier}" cardinality="{variable["cardinality"]}" '
                f'baseType="{variable["baseType"]}"><candidateResponse>{value_elements}</candidateResponse>'
                "</responseVariable>"
            )
        item_results.append(
            f'<itemResult identifier="{item}" sessionStatus="final">'
            f"{''.join(response_variables)}</itemResult>"
        )
    return (
        '<assessmentResult xmlns="http://www.imsglobal.org/xsd/imsqti_result_v2p2">'
        f'<context sourcedId="900001"/>{"".join(item_results)}</assessmentResult>'
    )


def _run(case: dict[str, Any], results: list[str] | None = None) -> list[etree._ElementTree]:
    if results is None:
        results = [_read(path) for path in case.get("results", [])]
    items = [_read(path) for path in case.get("items", [])]
    test: str | etree._ElementTree | None = _read(case["test"]) if "test" in case else None
    if test is not None and case.get("addTotalAndCategoryScores"):
        test = add_total_and_category_scores(test)
    processing = case.get("processing", "both")
    if processing == "responses":
        return process_responses(items, results, options=_options(case))
    if processing == "outcomes":
        assert test is not None
        return process_outcomes(test, results)
    assert test is not None
    return process_responses_and_outcomes(items, test, results, options=_options(case))


def test_finds_the_cases() -> None:
    assert SCORING_CASES
    assert EXPRESSIONS
    assert CANDIDATES


@pytest.mark.parametrize(("case", "candidate"), CANDIDATES)
def test_candidate(case: dict[str, Any], candidate: dict[str, Any]) -> None:
    assert "expected" in candidate, "run the generator: dotnet run --project dotnet/Conformance"
    (scored,) = _run(case, [_candidate_result(candidate["responses"])])
    assert _outcomes(scored) == candidate["expected"]


@pytest.mark.parametrize("entry", EXPRESSIONS)
def test_expression(entry: dict[str, Any]) -> None:
    assert "expected" in entry, "run the generator: dotnet run --project dotnet/Conformance"
    assert _evaluate(entry["expression"]) == entry["expected"]


@pytest.mark.parametrize("case_file", SCORING_CASES, ids=[case.stem for case in SCORING_CASES])
def test_conformance(case_file: Path) -> None:
    case = json.loads(case_file.read_text(encoding="utf-8"))
    scored = _run(case)
    actual = {path: _outcomes(doc) for path, doc in zip(case["results"], scored, strict=True)}
    assert actual == case["expected"]
