"""Ported from typescript/test/response-processing/item-types/associate-interaction.spec.ts."""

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
# 	<value>A P</value>
# 	<value>C M</value>
# 	<value>D L</value>
# </correctResponse>
# <mapping defaultValue="0">
# 	<mapEntry mapKey="A P" mappedValue="2"/>
# 	<mapEntry mapKey="C M" mappedValue="1"/>
# 	<mapEntry mapKey="D L" mappedValue="1"/>
# </mapping>


def _score(values: list[str]) -> str | None:
    logger = spy_logger()
    assessment_item = AssessmentItem(
        logger,
        get_document("2x/ResponseProcessing/IMS-examples/associate.xml"),
        get_expression_factory(),
    )
    assessment_result = get_basic_assessment_result()
    add_candidate_responses(
        assessment_result, assessment_item.identifier, "RESPONSE", values, "pair", "ordered"
    )

    process_responses(assessment_item, assessment_result, logger)

    return get_score_for_item(assessment_result, assessment_item.identifier, "SCORE")


def test_ims_example_associate_interaction_response_processing_correct() -> None:
    result = _score(["A P", "C M", "D L"])
    assert result == "4"


def test_ims_example_associate_interaction_response_processing_correct2() -> None:
    result = _score(["P A", "C M", "D L"])
    assert result == "4"


def test_ims_example_associate_interaction_response_processing_partly_correct() -> None:
    result = _score(["P A", "D L"])
    assert result == "3"


def test_ims_example_associate_interaction_response_processing_incorrect() -> None:
    result = _score(["P C", "D M", "L A"])
    assert result == "0"
