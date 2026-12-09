"""Ported from typescript/test/response-processing/item-types/choice-interaction-correct.spec.ts."""

from __future__ import annotations

from helpers import (
    add_candidate_response,
    change_response,
    get_basic_assessment_result,
    get_document,
    get_expression_factory,
    get_score_for_item,
    spy_logger,
)
from qti_scoring_engine.core.model.assessment_item import AssessmentItem
from qti_scoring_engine.core.processing.response_processor import process_responses

ITEM_PATH = "30/ResponseProcessing/choice-interaction-correct.xml"
ITEM_ID = "CHOICE-INTERACTION-CORRECT"
CORRECT_CHOICE = "CHOICE_4"
INCORRECT_CHOICE = "CHOICE_1"


def test_correct_choice_scores_one() -> None:
    logger = spy_logger()
    assessment_item = AssessmentItem(logger, get_document(ITEM_PATH), get_expression_factory())
    assessment_result = get_basic_assessment_result()
    add_candidate_response(
        assessment_result, assessment_item.identifier, "RESPONSE1", CORRECT_CHOICE, "identifier", "single"
    )

    process_responses(assessment_item, assessment_result, logger)

    score = get_score_for_item(assessment_result, ITEM_ID, "SCORE")
    assert score == "1"


def test_incorrect_choice_scores_zero() -> None:
    logger = spy_logger()
    assessment_item = AssessmentItem(logger, get_document(ITEM_PATH), get_expression_factory())
    assessment_result = get_basic_assessment_result()
    add_candidate_response(
        assessment_result, assessment_item.identifier, "RESPONSE1", INCORRECT_CHOICE, "identifier", "single"
    )

    process_responses(assessment_item, assessment_result, logger)

    score = get_score_for_item(assessment_result, ITEM_ID, "SCORE")
    assert score == "0"


def test_all_choices_scored_correctly() -> None:
    logger = spy_logger()
    assessment_item = AssessmentItem(logger, get_document(ITEM_PATH), get_expression_factory())
    assessment_result = get_basic_assessment_result()
    add_candidate_response(
        assessment_result, assessment_item.identifier, "RESPONSE1", "CHOICE_1", "identifier", "single"
    )
    process_responses(assessment_item, assessment_result, logger)
    choice1 = get_score_for_item(assessment_result, ITEM_ID, "SCORE")

    change_response(assessment_result, ITEM_ID, "RESPONSE1", "CHOICE_2")
    process_responses(assessment_item, assessment_result, logger)
    choice2 = get_score_for_item(assessment_result, ITEM_ID, "SCORE")

    change_response(assessment_result, ITEM_ID, "RESPONSE1", "CHOICE_3")
    process_responses(assessment_item, assessment_result, logger)
    choice3 = get_score_for_item(assessment_result, ITEM_ID, "SCORE")

    change_response(assessment_result, ITEM_ID, "RESPONSE1", CORRECT_CHOICE)
    process_responses(assessment_item, assessment_result, logger)
    choice4 = get_score_for_item(assessment_result, ITEM_ID, "SCORE")

    change_response(assessment_result, ITEM_ID, "RESPONSE1", "CHOICE_5")
    process_responses(assessment_item, assessment_result, logger)
    choice5 = get_score_for_item(assessment_result, ITEM_ID, "SCORE")

    assert choice1 == "0"
    assert choice2 == "0"
    assert choice3 == "0"
    assert choice4 == "1"
    assert choice5 == "0"
