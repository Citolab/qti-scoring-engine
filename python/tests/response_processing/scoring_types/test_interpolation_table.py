"""Ported from typescript/test/response-processing/scoring-types/interpolation-table.spec.ts
(InterpolationTableTests)."""

from __future__ import annotations

from helpers import get_document, get_expression_factory, get_score_for_item, spy_logger
from qti_scoring_engine.core.model.assessment_item import AssessmentItem
from qti_scoring_engine.core.model.assessment_result import AssessmentResult
from qti_scoring_engine.core.processing.response_processor import process_responses


def test_response_processing_interpolation_correct_score_and_raw_score() -> None:
    """Verify that interpolation is applied and results in the correct raw_score and score"""
    logger = spy_logger()

    assessment_result = AssessmentResult(
        logger,
        get_document("2x/ResponseProcessing/AssessmentResult_Interpolation.xml"),
    )
    assessment_item = AssessmentItem(
        logger,
        get_document("2x/ResponseProcessing/083-Verklanking-Speciale-Tekens.xml"),
        get_expression_factory(),
    )

    process_responses(assessment_item, assessment_result, logger)

    score_value = get_score_for_item(assessment_result, "ITM-083-Verklanking-Speciale-Tekens", "SCORE")
    raw_score_value = get_score_for_item(
        assessment_result, "ITM-083-Verklanking-Speciale-Tekens", "RAW_SCORE"
    )

    assert score_value == "8"
    assert raw_score_value == "1"
