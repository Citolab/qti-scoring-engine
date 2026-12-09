"""Ported from typescript/test/response-processing/item-types/position-object-interaction.spec.ts."""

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
#   <value>118 184</value>
#   <value>150 235</value>
#   <value>96 114</value>
# </correctResponse>
# <areaMapping defaultValue="0">
#   <areaMapEntry shape="circle" coords="118,184,12" mappedValue="1"/>
#   <areaMapEntry shape="circle" coords="150,235,12" mappedValue="1"/>
#   <areaMapEntry shape="circle" coords="96,114,12" mappedValue="1"/>
# </areaMapping>
#
# The points below are written out rather than derived from the areaMapping, so that a
# shape that parses its coords wrongly fails here instead of agreeing with itself.


def _score(responses: list[str]) -> str | None:
    logger = spy_logger()

    assessment_item = AssessmentItem(
        logger,
        get_document("2x/ResponseProcessing/IMS-examples/position_object.xml"),
        get_expression_factory(),
    )
    assessment_result = get_basic_assessment_result()

    add_candidate_responses(
        assessment_result, assessment_item.identifier, "RESPONSE", responses, "point", "multiple"
    )

    process_responses(assessment_item, assessment_result, logger)

    return get_score_for_item(assessment_result, assessment_item.identifier, "SCORE")


def test_ims_example_position_object_response_processing_correct() -> None:
    assert _score(["118 184", "150 235", "96 114"]) == "3"


def test_ims_example_position_object_response_processing_off_centre_but_inside_correct() -> None:
    # each point is 8 pixels off its centre, inside the radius of 12.
    assert _score(["126 184", "158 235", "104 114"]) == "3"


def test_ims_example_position_object_processing_partly_correct() -> None:
    assert _score(["118 184", "150 235"]) == "2"


def test_ims_example_position_object_processing_one_just_outside_its_radius_partly_correct() -> None:
    # 13 pixels right of its centre, one past the radius of 12.
    assert _score(["118 184", "150 235", "109 114"]) == "2"


def test_ims_example_position_object_response_processing_incorrect() -> None:
    assert _score(["0 0", "0 0", "0 0"]) == "0"
