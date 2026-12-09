"""Ported from typescript/test/response-processing/item-types/graphic-gap-match-interaction.spec.ts."""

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
#   <value>GLA A</value>
#   <value>EDI B</value>
#   <value>MAN C</value>
# </correctResponse>
# <mapping lowerBound="0" defaultValue="-1">
#   <mapEntry mapKey="GLA A" mappedValue="1"/>
#   <mapEntry mapKey="EDI B" mappedValue="1"/>
#   <mapEntry mapKey="MAN C" mappedValue="1"/>
# </mapping>


def _score(path: str, values: list[str]) -> str | None:
    logger = spy_logger()
    assessment_item = AssessmentItem(logger, get_document(path), get_expression_factory())
    assessment_result = get_basic_assessment_result()
    add_candidate_responses(
        assessment_result, assessment_item.identifier, "RESPONSE", values, "directedPair", "multiple"
    )

    process_responses(assessment_item, assessment_result, logger)

    return get_score_for_item(assessment_result, assessment_item.identifier, "SCORE")


QTI2 = "2x/ResponseProcessing/IMS-examples/graphic_gap_match.xml"
QTI3 = "30/ResponseProcessing/IMS-examples/graphic-gap-match-qti3.xml"


def test_ims_example_graphic_gap_match_interaction_response_processing_correct() -> None:
    result = _score(QTI2, ["GLA A", "EDI B", "MAN C"])
    assert result == "3"


def test_ims_example_graphic_gap_match_interaction_response_processing_correct2() -> None:
    result = _score(QTI2, ["MAN C", "GLA A", "EDI B"])
    assert result == "3"


def test_ims_example_graphic_gap_match_interaction_response_processing_partly_correct() -> None:
    result = _score(QTI2, ["EBG C", "GLA A", "EDI B"])
    assert result == "1"


def test_ims_example_graphic_gap_match_interaction_response_processing_incorrect() -> None:
    result = _score(QTI2, ["EBG C", "GLA A", "MCH B"])
    assert result == "0"


def test_ims_example_graphic_gap_match_interaction_qti3_correct() -> None:
    result = _score(QTI3, ["DraggerD B", "DraggerC C", "DraggerA D", "DraggerB A"])
    assert result == "1"


def test_ims_example_graphic_gap_match_interaction_qti3_incorrect() -> None:
    result = _score(QTI3, ["DraggerD B", "DraggerC C", "DraggerA A", "DraggerB D"])
    assert result == "0"
