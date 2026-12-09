"""Ported from typescript/test/response-processing/item-types/hotspot-interaction.spec.ts."""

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


def _score(value: str) -> str | None:
    logger = spy_logger()
    assessment_item = AssessmentItem(
        logger,
        get_document("2x/ResponseProcessing/IMS-examples/hotspot.xml"),
        get_expression_factory(),
    )
    assessment_result = get_basic_assessment_result()
    add_candidate_response(
        assessment_result, assessment_item.identifier, "RESPONSE", value, "identifier", "single"
    )

    process_responses(assessment_item, assessment_result, logger)

    return get_score_for_item(assessment_result, assessment_item.identifier, "SCORE")


def test_ims_example_hotspot_response_processing_correct() -> None:
    result = _score("A")
    assert result == "1"


def test_ims_example_hotspot_response_processing_inorrect() -> None:
    result = _score("B")
    assert result == "0"
