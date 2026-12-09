"""Ported from typescript/test/response-processing/scoring-types/map-entry.spec.ts (MapEntryTests)."""

from __future__ import annotations

from helpers import change_response, get_document, get_expression_factory, get_score_for_item, spy_logger
from qti_scoring_engine.core.model.assessment_item import AssessmentItem
from qti_scoring_engine.core.model.assessment_result import AssessmentResult
from qti_scoring_engine.core.processing.response_processor import process_responses


def test_choice_interaction_map_entry_from_template() -> None:
    """Verify that score 1 is equal to the first answer in the mapping"""
    logger = spy_logger()
    assessment_result_x_document = get_document("2x/ResponseProcessing/AssessmentResult_Mapping_A.xml")
    assessment_item_x_document = get_document("2x/ResponseProcessing/ITM-50069_Mapping.xml")
    assessment_result = AssessmentResult(logger, assessment_result_x_document)
    assessment_item = AssessmentItem(logger, assessment_item_x_document, get_expression_factory())

    process_responses(assessment_item, assessment_result, logger)
    score_value_a = get_score_for_item(assessment_result, assessment_item.identifier, "SCORE")

    # change the response
    change_response(assessment_result, assessment_item.identifier, "RESPONSE", "B")
    process_responses(assessment_item, assessment_result, logger)
    score_value_b = get_score_for_item(assessment_result, assessment_item.identifier, "SCORE")

    change_response(assessment_result, assessment_item.identifier, "RESPONSE", "C")
    process_responses(assessment_item, assessment_result, logger)
    score_value_c = get_score_for_item(assessment_result, assessment_item.identifier, "SCORE")

    assert score_value_a == "0"
    assert score_value_b == "1"
    assert score_value_c == "2"
