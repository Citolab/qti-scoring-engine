"""Ported from typescript/test/response-processing/item-types/inline-choice-interaction.spec.ts."""

from __future__ import annotations

from helpers import (
    SpyLogger,
    add_candidate_response,
    get_basic_assessment_result,
    get_document,
    get_expression_factory,
    get_score_for_item,
    spy_logger,
)
from qti_scoring_engine.core.model.assessment_item import AssessmentItem
from qti_scoring_engine.core.processing.response_processor import process_responses


def _load_item(logger: SpyLogger) -> AssessmentItem:
    return AssessmentItem(
        logger, get_document("2x/ResponseProcessing/IMS-examples/inline_choice.xml"), get_expression_factory()
    )


def test_ims_example_choice_inline_response_processing_correct() -> None:
    logger = spy_logger()
    assessment_item = _load_item(logger)
    assessment_result = get_basic_assessment_result()
    add_candidate_response(
        assessment_result, assessment_item.identifier, "RESPONSE", "Y", "identifier", "single"
    )

    process_responses(assessment_item, assessment_result, logger)

    result = get_score_for_item(assessment_result, assessment_item.identifier, "SCORE")
    assert result == "1"


def test_ims_example_choice_inline_response_processing_incorrect() -> None:
    logger = spy_logger()
    assessment_item = _load_item(logger)
    assessment_result = get_basic_assessment_result()
    add_candidate_response(
        assessment_result, assessment_item.identifier, "RESPONSE", "L", "identifier", "single"
    )

    process_responses(assessment_item, assessment_result, logger)

    result = get_score_for_item(assessment_result, assessment_item.identifier, "SCORE")
    assert result == "0"


def test_ims_example_choice_inline_response_processing_missing() -> None:
    logger = spy_logger()
    assessment_item = _load_item(logger)
    assessment_result = get_basic_assessment_result()
    assessment_result.add_item_result(assessment_item.identifier)
    process_responses(assessment_item, assessment_result, logger)

    result = get_score_for_item(assessment_result, assessment_item.identifier, "SCORE")
    assert result == "0"
