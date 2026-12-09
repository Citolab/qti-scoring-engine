"""Ported from typescript/test/response-processing/item-types/text-entry-float.spec.ts."""

from __future__ import annotations

from helpers import (
    add_candidate_response,
    get_basic_assessment_result,
    get_document,
    get_expression_factory,
    get_score_for_item,
    spy_logger,
)
from qti_scoring_engine.core.model.assessment_item import AssessmentItem
from qti_scoring_engine.core.processing.response_processor import process_responses


def _score(response: str, item_path: str) -> str | None:
    logger = spy_logger()

    assessment_result = get_basic_assessment_result()
    add_candidate_response(assessment_result, "ITM-210091", "RESPONSE", response, "float", "single")
    assessment_item = AssessmentItem(logger, get_document(item_path), get_expression_factory())

    process_responses(assessment_item, assessment_result, logger)

    return get_score_for_item(assessment_result, "ITM-210091", "SCORE")


ITEM = "2x/ResponseProcessing/210091.xml"
CUSTOM_OPERATOR_ITEM = "2x/ResponseProcessing/210091-CustomOperator.xml"


def test_text_entry_correct() -> None:
    score_value = _score("0.63", ITEM)
    assert score_value == "1"


def test_text_entry_incorrect() -> None:
    score_value = _score("0.65", ITEM)
    assert score_value == "0"


def test_text_entry_correct_custom_interaction_comma() -> None:
    score_value = _score("0,63", CUSTOM_OPERATOR_ITEM)
    assert score_value == "1"


def test_text_entry_correct_custom_interaction_point() -> None:
    score_value = _score("0.63", CUSTOM_OPERATOR_ITEM)
    assert score_value == "1"


def test_text_entry_correct_custom_interaction_comma2() -> None:
    score_value = _score("0,6300", CUSTOM_OPERATOR_ITEM)
    assert score_value == "1"


def test_text_entry_incorrect_custom_interaction_comma() -> None:
    score_value = _score("0,6301", CUSTOM_OPERATOR_ITEM)
    assert score_value == "0"
