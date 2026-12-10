"""
The behaviours of the public API that every package has: conformance/public-api.json. One test
per behaviour that applies to Python; a behaviour without a test here fails.
"""

from __future__ import annotations

import json
import logging
from collections.abc import Callable
from pathlib import Path

import pytest

import qti_scoring_engine as api
from helpers import get_document, get_score_for_item, load_resource

LIST = json.loads(
    (Path(__file__).resolve().parents[2] / "conformance" / "public-api.json").read_text(encoding="utf-8")
)
APPLICABLE = [b["id"] for b in LIST["behaviours"] if "python" not in b.get("notIn", {})]

ITEM = "2x/ResponseProcessing/ITM-50066_Multiple_Keys.xml"
RESULT = "2x/ResponseProcessing/AssessmentResult_Multiple_Responses_01.xml"
TEST = "2x/OutcomeProcessing/Test_Toets.xml"


def _takes_parsed_documents() -> None:
    [scored] = api.process_responses([get_document(ITEM)], [get_document(RESULT)])
    assert get_score_for_item(scored, "ITM-50066", "SCORE") == "1"


def _takes_xml_as_text() -> None:
    [scored] = api.process_responses([load_resource(ITEM)], [load_resource(RESULT)])
    assert get_score_for_item(scored, "ITM-50066", "SCORE") == "1"


def _takes_bytes_and_elements() -> None:
    [scored] = api.process_responses(
        [load_resource(ITEM).encode("utf-8")], [load_resource(RESULT).encode("utf-8")]
    )
    assert get_score_for_item(scored, "ITM-50066", "SCORE") == "1"
    result = get_document(RESULT).getroot()
    before = api.serialize(result)
    [scored] = api.process_responses([get_document(ITEM).getroot()], [result])
    assert get_score_for_item(scored, "ITM-50066", "SCORE") == "1"
    assert api.serialize(result) == before


def _leaves_the_documents_handed_in_alone() -> None:
    item, test, result = get_document(ITEM), get_document(TEST), get_document(RESULT)
    before = [api.serialize(doc) for doc in (item, test, result)]
    [scored] = api.process_responses_and_outcomes([item], test, [result])
    assert get_score_for_item(scored, "ITM-50066", "SCORE") == "1"
    assert scored is not result
    assert [api.serialize(doc) for doc in (item, test, result)] == before


def _writes_the_scored_result_back_to_xml() -> None:
    [scored] = api.process_responses([load_resource(ITEM)], [load_resource(RESULT)])
    assert get_score_for_item(api.parse(api.serialize(scored)), "ITM-50066", "SCORE") == "1"


def _logs_to_the_logger_handed_in() -> None:
    records: list[str] = []

    class Collect(logging.Handler):
        def emit(self, record: logging.LogRecord) -> None:
            records.append(record.getMessage())

    logger = logging.getLogger("qti-test")
    logger.setLevel(logging.INFO)
    logger.addHandler(Collect())
    [scored] = api.process_responses([load_resource(ITEM)], [load_resource(RESULT)], logger=logger)
    assert get_score_for_item(scored, "ITM-50066", "SCORE") == "1"
    assert any(message.startswith("Setting up") for message in records)


def _throws_when_the_items_are_missing() -> None:
    with pytest.raises(api.ScoringEngineError):
        api.process_responses(None, [])  # type: ignore[arg-type]


def _throws_when_the_test_is_missing() -> None:
    with pytest.raises(api.ScoringEngineError):
        api.process_outcomes(None, [])  # type: ignore[arg-type]


def _adds_total_and_category_scores_as_a_new_document() -> None:
    original = api.parse(
        '<assessmentTest xmlns="http://www.imsglobal.org/xsd/imsqti_v2p1" identifier="T"><testPart>'
        '<assessmentSection><assessmentItemRef identifier="I1" category="a b"/></assessmentSection>'
        "</testPart></assessmentTest>"
    )
    before = api.serialize(original)
    added = api.add_total_and_category_scores(original)
    assert api.serialize(original) == before
    assert added.getroot().tag == "{http://www.imsglobal.org/xsd/imsqtiasi_v3p0}qti-assessment-test"
    identifiers = [element.get("identifier") for element in added.iter("{*}qti-set-outcome-value")]
    for identifier in ("SCORE_TOTAL", "SCORE_TOTAL_WEIGHTED", "SCORE_TOTAL_a", "SCORE_TOTAL_WEIGHTED_b"):
        assert identifier in identifiers


def _parses_xml_with_a_bom_and_a_declaration() -> None:
    doc = api.parse('﻿<?xml version="1.0" encoding="utf-8"?><assessmentResult/>')
    assert doc.getroot().tag == "assessmentResult"


def _throws_on_xml_that_does_not_parse() -> None:
    with pytest.raises(api.ScoringEngineError):
        api.parse("<assessmentResult><itemResult></assessmentResult>")


TESTS: dict[str, Callable[[], None]] = {
    "takes-parsed-documents": _takes_parsed_documents,
    "takes-xml-as-text": _takes_xml_as_text,
    "takes-bytes-and-elements": _takes_bytes_and_elements,
    "leaves-the-documents-handed-in-alone": _leaves_the_documents_handed_in_alone,
    "writes-the-scored-result-back-to-xml": _writes_the_scored_result_back_to_xml,
    "logs-to-the-logger-handed-in": _logs_to_the_logger_handed_in,
    "throws-when-the-items-are-missing": _throws_when_the_items_are_missing,
    "throws-when-the-test-is-missing": _throws_when_the_test_is_missing,
    "adds-total-and-category-scores-as-a-new-document": _adds_total_and_category_scores_as_a_new_document,
    "parses-xml-with-a-byte-order-mark-and-a-declaration": _parses_xml_with_a_bom_and_a_declaration,
    "throws-on-xml-that-does-not-parse": _throws_on_xml_that_does_not_parse,
}


@pytest.mark.parametrize("behaviour", APPLICABLE)
def test_behaves(behaviour: str) -> None:
    assert behaviour in TESTS, f"no test for '{behaviour}' of conformance/public-api.json"
    TESTS[behaviour]()


def test_tests_only_behaviours_that_are_listed() -> None:
    assert [behaviour for behaviour in TESTS if behaviour not in APPLICABLE] == []
