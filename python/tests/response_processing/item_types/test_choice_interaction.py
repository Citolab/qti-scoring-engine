"""Ported from typescript/test/response-processing/item-types/choice-interaction.spec.ts."""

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
from qti_scoring_engine.core.model.assessment_result import AssessmentResult
from qti_scoring_engine.core.processing.response_processor import process_responses


def test_choice_interaction_response_processing_dictotoom() -> None:
    logger = spy_logger()

    assessment_result = AssessmentResult(
        logger,
        get_document("2x/ResponseProcessing/AssessmentResult_Add_OutcomeVariable.xml"),
    )
    assessment_item = AssessmentItem(
        logger,
        get_document("2x/ResponseProcessing/ITM-50069.xml"),
        get_expression_factory(),
    )

    process_responses(assessment_item, assessment_result, logger)

    score_value = get_score_for_item(assessment_result, "ITM-50069", "SCORE")
    assert score_value == "0"


def test_choice_interaction_multiple_keys() -> None:
    """Verify that the score is correct when there are multiple correct answers"""
    logger = spy_logger()

    assessment_result = AssessmentResult(
        logger,
        get_document("2x/ResponseProcessing/AssessmentResult_Multiple_Responses_01.xml"),
    )
    assessment_item = AssessmentItem(
        logger,
        get_document("2x/ResponseProcessing/ITM-50066_Multiple_Keys.xml"),
        get_expression_factory(),
    )

    # A = correct
    process_responses(assessment_item, assessment_result, logger)
    score_a = get_score_for_item(assessment_result, "ITM-50066", "SCORE")
    # B = incorrect
    change_response(assessment_result, "ITM-50066", "RESPONSE", "B")
    process_responses(assessment_item, assessment_result, logger)
    score_b = get_score_for_item(assessment_result, "ITM-50066", "SCORE")

    # C = correct
    change_response(assessment_result, "ITM-50066", "RESPONSE", "C")
    process_responses(assessment_item, assessment_result, logger)
    score_c = get_score_for_item(assessment_result, "ITM-50066", "SCORE")

    assert score_a == "1"
    assert score_b == "0"
    assert score_c == "1"


def test_ims_example_choice_interaction_response_processing_dictotoom() -> None:
    logger = spy_logger()

    assessment_item = AssessmentItem(
        logger,
        get_document("2x/ResponseProcessing/IMS-examples/choice.xml"),
        get_expression_factory(),
    )
    assessment_result = get_basic_assessment_result()
    add_candidate_response(
        assessment_result, assessment_item.identifier, "RESPONSE", "ChoiceA", "identifier", "single"
    )

    process_responses(assessment_item, assessment_result, logger)

    score_value_a = get_score_for_item(assessment_result, assessment_item.identifier, "SCORE")

    change_response(assessment_result, assessment_item.identifier, "RESPONSE", "ChoiceB")
    process_responses(assessment_item, assessment_result, logger)
    score_value_b = get_score_for_item(assessment_result, assessment_item.identifier, "SCORE")

    change_response(assessment_result, assessment_item.identifier, "RESPONSE", "ChoiceC")
    process_responses(assessment_item, assessment_result, logger)
    score_value_c = get_score_for_item(assessment_result, assessment_item.identifier, "SCORE")

    assert score_value_a == "1"
    assert score_value_b == "0"
    assert score_value_c == "0"
