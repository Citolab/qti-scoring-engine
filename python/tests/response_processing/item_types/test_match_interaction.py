"""Ported from typescript/test/response-processing/item-types/match-interaction.spec.ts."""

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

# <correctResponse>
#   <value>C R</value>
#   <value>D M</value>
#   <value>L M</value>
#   <value>P T</value>
# </correctResponse>
# <mapping defaultValue="0">
#   <mapEntry mapKey="C R" mappedValue="1"/>
#   <mapEntry mapKey="D M" mappedValue="0.5"/>
#   <mapEntry mapKey="L M" mappedValue="0.5"/>
#   <mapEntry mapKey="P T" mappedValue="1"/>
# </mapping>


def _score(values: list[str]) -> str | None:
    logger = spy_logger()
    assessment_item = AssessmentItem(
        logger,
        get_document("2x/ResponseProcessing/IMS-examples/match.xml"),
        get_expression_factory(),
    )
    assessment_result = get_basic_assessment_result()
    add_candidate_responses(
        assessment_result, assessment_item.identifier, "RESPONSE", values, "directedPair", "multiple"
    )

    process_responses(assessment_item, assessment_result, logger)

    return get_score_for_item(assessment_result, assessment_item.identifier, "SCORE")


def test_ims_example_match_interaction_response_processing_correct() -> None:
    result = _score(["C R", "D M", "L M", "P T"])
    assert result == "3"


def test_ims_example_match_interaction_response_processing_incorrect() -> None:
    result = _score(["P R", "D M", "L M", "P T"])
    assert result == "2"


def test_ims_example_match_interaction_response_processing_incorrect2() -> None:
    result = _score(["D M", "L M", "P T"])
    assert result == "2"
