"""Ported from typescript/test/response-processing/item-types/select-point.spec.ts."""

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

# <correctResponse>
#   <value>102 113</value>
# </correctResponse>
# <areaMapping defaultValue="0">
#   <areaMapEntry shape="circle" coords="102,113,16" mappedValue="1"/>
# </areaMapping>
#
# The points below are written out rather than derived from the areaMapping, so that a
# shape that parses its coords wrongly fails here instead of agreeing with itself.


def _score(response: str) -> str | None:
    logger = spy_logger()

    assessment_item = AssessmentItem(
        logger,
        get_document("2x/ResponseProcessing/IMS-examples/select_point.xml"),
        get_expression_factory(),
    )
    assessment_result = get_basic_assessment_result()

    add_candidate_response(
        assessment_result, assessment_item.identifier, "RESPONSE", response, "point", "single"
    )

    process_responses(assessment_item, assessment_result, logger)

    return get_score_for_item(assessment_result, assessment_item.identifier, "SCORE")


def test_ims_example_select_point_response_processing_correct() -> None:
    assert _score("102 113") == "1"


def test_ims_example_select_point_response_processing_near_the_centre_correct() -> None:
    # 8 pixels right of the centre, comfortably inside the radius of 16.
    assert _score("110 113") == "1"


def test_ims_example_select_point_response_processing_on_the_edge_correct() -> None:
    # exactly on the circle's edge: a click on the hotspot boundary counts.
    assert _score("118 113") == "1"


def test_ims_example_select_point_response_processing_just_outside_the_radius_in_correct() -> None:
    # one pixel further out than the previous case.
    assert _score("119 113") == "0"


def test_ims_example_select_point_response_processing_in_correct() -> None:
    assert _score("0 0") == "0"
