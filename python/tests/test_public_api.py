"""Ported from typescript/test/public-api.spec.ts. Python has one entry (lxml), where the
TypeScript runs these for the browser and the universal entry; documents and elements are
accepted besides strings, so both are checked."""

from __future__ import annotations

import logging

import pytest

import qti_scoring_engine as api
from helpers import get_document, get_score_for_item, load_resource

ITEM = "2x/ResponseProcessing/ITM-50066_Multiple_Keys.xml"
RESULT = "2x/ResponseProcessing/AssessmentResult_Multiple_Responses_01.xml"


def test_scores_results_handed_in_as_strings() -> None:
    [scored] = api.process_responses([load_resource(ITEM)], [load_resource(RESULT)])
    assert get_score_for_item(scored, "ITM-50066", "SCORE") == "1"


def test_scores_results_handed_in_as_bytes() -> None:
    item = load_resource(ITEM).encode("utf-8")
    result = load_resource(RESULT).encode("utf-8")
    [scored] = api.process_responses([item], [result])
    assert get_score_for_item(scored, "ITM-50066", "SCORE") == "1"


def test_scores_results_handed_in_as_documents_and_leaves_those_alone() -> None:
    assessment_result = get_document(RESULT)
    item = get_document(ITEM)
    before = api.serialize(assessment_result)
    item_before = api.serialize(item)
    [scored] = api.process_responses([item], [assessment_result])
    assert get_score_for_item(scored, "ITM-50066", "SCORE") == "1"
    assert api.serialize(assessment_result) == before
    assert api.serialize(item) == item_before


def test_scores_results_handed_in_as_elements_and_leaves_those_alone() -> None:
    assessment_result = get_document(RESULT).getroot()
    before = api.serialize(assessment_result)
    [scored] = api.process_responses([get_document(ITEM).getroot()], [assessment_result])
    assert get_score_for_item(scored, "ITM-50066", "SCORE") == "1"
    assert api.serialize(assessment_result) == before


def test_writes_the_scored_result_back_to_xml() -> None:
    [scored] = api.process_responses([load_resource(ITEM)], [load_resource(RESULT)])
    xml = api.serialize(scored)
    reparsed = api.parse(xml)
    assert get_score_for_item(reparsed, "ITM-50066", "SCORE") == "1"


def test_parses_xml_with_a_byte_order_mark_and_a_declaration() -> None:
    doc = api.parse('﻿<?xml version="1.0" encoding="utf-8"?><assessmentResult/>')
    assert doc.getroot().tag == "assessmentResult"


def test_throws_a_scoring_engine_error_on_xml_that_does_not_parse() -> None:
    with pytest.raises(api.ScoringEngineError):
        api.parse("<assessmentResult><itemResult></assessmentResult>")


def test_throws_a_scoring_engine_error_when_the_items_are_missing() -> None:
    with pytest.raises(api.ScoringEngineError):
        api.process_responses(None, [])  # type: ignore[arg-type]


def test_add_total_and_category_scores_returns_a_new_document() -> None:
    source = (
        '<assessmentTest xmlns="http://www.imsglobal.org/xsd/imsqti_v2p1" identifier="T"><testPart>'
        '<assessmentSection><assessmentItemRef identifier="I1" category="a b"/></assessmentSection>'
        "</testPart></assessmentTest>"
    )
    original = api.parse(source)
    before = api.serialize(original)
    added = api.add_total_and_category_scores(original)
    assert api.serialize(original) == before
    xml = api.serialize(added)
    assert xml.startswith('<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"')
    for identifier in ("SCORE_TOTAL", "SCORE_TOTAL_WEIGHTED", "SCORE_TOTAL_a", "SCORE_TOTAL_WEIGHTED_b"):
        assert f'<qti-set-outcome-value identifier="{identifier}">' in xml


def test_takes_a_logging_logger() -> None:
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
