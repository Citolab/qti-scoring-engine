"""Ported from typescript/test/response-processing/item-types/item7281-gap-match.spec.ts."""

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

ITEM_PATH = "30/ResponseProcessing/7281.xml"


def test_item7281_correct_response_ag7_scores_one() -> None:
    logger = spy_logger()
    assessment_item = AssessmentItem(logger, get_document(ITEM_PATH), get_expression_factory())
    assessment_result = get_basic_assessment_result()
    add_candidate_responses(
        assessment_result, assessment_item.identifier, "RESPONSE", ["A G7"], "directedPair", "multiple"
    )

    process_responses(assessment_item, assessment_result, logger)

    score = get_score_for_item(assessment_result, assessment_item.identifier, "SCORE")
    assert score == "1"


def test_item7281_incorrect_response_scores_zero() -> None:
    logger = spy_logger()
    assessment_item = AssessmentItem(logger, get_document(ITEM_PATH), get_expression_factory())
    assessment_result = get_basic_assessment_result()
    add_candidate_responses(
        assessment_result, assessment_item.identifier, "RESPONSE", ["A G6"], "directedPair", "multiple"
    )

    process_responses(assessment_item, assessment_result, logger)

    score = get_score_for_item(assessment_result, assessment_item.identifier, "SCORE")
    assert score == "0"
