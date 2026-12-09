"""Ported from typescript/test/response-processing/item-types/order-interaction-index.spec.ts."""

from __future__ import annotations

from helpers import (
    add_candidate_responses,
    get_basic_assessment_result,
    get_document,
    get_expression_factory,
    get_score_for_item,
    spy_logger,
)
from qti_scoring_engine.core.model.assessment_item import AssessmentItem
from qti_scoring_engine.core.processing.response_processor import process_responses

ITEM_PATH = "30/ResponseProcessing/order-interaction-index.xml"


def _score(response: list[str]) -> str | None:
    logger = spy_logger()
    assessment_item = AssessmentItem(logger, get_document(ITEM_PATH), get_expression_factory())
    assessment_result = get_basic_assessment_result()
    add_candidate_responses(
        assessment_result, assessment_item.identifier, "RESPONSE", response, "identifier", "ordered"
    )

    process_responses(assessment_item, assessment_result, logger)

    return get_score_for_item(assessment_result, assessment_item.identifier, "SCORE")


def test_all_five_positions_correct_scores_two() -> None:
    assert _score(["D", "A", "B", "C", "E"]) == "2"


def test_three_positions_correct_scores_one() -> None:
    # D, A, B correct; C and E swapped.
    assert _score(["D", "A", "B", "E", "C"]) == "1"


def test_two_positions_correct_scores_zero() -> None:
    # only D (pos 1) and B (pos 3) are in the right place
    assert _score(["D", "C", "B", "E", "A"]) == "0"
