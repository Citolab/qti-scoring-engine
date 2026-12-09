"""Ported from typescript/test/response-processing/item-types/graphic-associate-interaction.spec.ts."""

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
# 	<value>A</value>
# 	<value>D</value>
# 	<value>C</value>
# 	<value>B</value>
# </correctResponse>


def _score(values: list[str]) -> str | None:
    logger = spy_logger()
    assessment_item = AssessmentItem(
        logger,
        get_document("2x/ResponseProcessing/IMS-examples/graphic_associate.xml"),
        get_expression_factory(),
    )
    assessment_result = get_basic_assessment_result()
    add_candidate_responses(
        assessment_result, assessment_item.identifier, "RESPONSE", values, "identifier", "ordered"
    )

    process_responses(assessment_item, assessment_result, logger)

    return get_score_for_item(assessment_result, assessment_item.identifier, "SCORE")


def test_ims_example_graphic_order_interaction_response_processing_correct() -> None:
    result = _score(["C B", "C D"])
    assert result == "2"


def test_ims_example_graphic_order_interaction_response_processing_correct2() -> None:
    result = _score(["D C", "B C"])
    assert result == "2"


def test_ims_example_graphic_order_interaction_response_processing_partly_correct() -> None:
    result = _score(["D C"])
    assert result == "1"


def test_ims_example_graphic_order_interaction_response_processing_incorrect() -> None:
    result = _score(["D B", "B A"])
    assert result == "0"
