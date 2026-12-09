"""Ported from typescript/test/response-processing/item-types/slider-interaction.spec.ts."""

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
#   <value>16</value>
# </correctResponse>
# <mapping defaultValue="0">
#   <mapEntry mapKey="12" mappedValue="0.5"/>
#   <mapEntry mapKey="13" mappedValue="0.5"/>
#   <mapEntry mapKey="14" mappedValue="1.0"/>
#   <mapEntry mapKey="15" mappedValue="1.0"/>
#   <mapEntry mapKey="16" mappedValue="1.0"/>
#   <mapEntry mapKey="17" mappedValue="1.0"/>
#   <mapEntry mapKey="18" mappedValue="1.0"/>
#   <mapEntry mapKey="19" mappedValue="0.5"/>
#   <mapEntry mapKey="20" mappedValue="0.5"/>
# </mapping>


def _score(value: str) -> str | None:
    logger = spy_logger()
    assessment_item = AssessmentItem(
        logger,
        get_document("2x/ResponseProcessing/IMS-examples/slider.xml"),
        get_expression_factory(),
    )
    assessment_result = get_basic_assessment_result()
    add_candidate_response(
        assessment_result, assessment_item.identifier, "RESPONSE", value, "integer", "single"
    )

    process_responses(assessment_item, assessment_result, logger)

    return get_score_for_item(assessment_result, assessment_item.identifier, "SCORE")


def test_ims_example_slider_response_processing_correct() -> None:
    result = _score("16")
    assert result == "1"


def test_ims_example_slider_response_processing_partly_correct() -> None:
    result = _score("20")
    assert result == "0.5"


def test_ims_example_slider_response_processing_partly_incorrect() -> None:
    result = _score("21")
    assert result == "0"
