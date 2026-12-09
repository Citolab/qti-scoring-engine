"""Ported from typescript/test/response-processing/item-types/order-interaction.spec.ts."""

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


def _score(path: str, values: list[str]) -> str | None:
    logger = spy_logger()
    assessment_item = AssessmentItem(logger, get_document(path), get_expression_factory())
    assessment_result = get_basic_assessment_result()
    add_candidate_responses(
        assessment_result, assessment_item.identifier, "RESPONSE", values, "identifier", "ordered"
    )

    process_responses(assessment_item, assessment_result, logger)

    return get_score_for_item(assessment_result, assessment_item.identifier, "SCORE")


ORDER = "2x/ResponseProcessing/IMS-examples/order.xml"
ORDER_PARTIAL_SCORING = "2x/ResponseProcessing/IMS-examples/order_partial_scoring.xml"


def test_ims_example_order_interaction_response_processing_correct() -> None:
    result = _score(ORDER, ["DriverC", "DriverA", "DriverB"])
    assert result == "1"


def test_ims_example_order_interaction_response_processing_incorrect() -> None:
    result = _score(ORDER, ["DriverA", "DriverC", "DriverB"])
    assert result == "0"


def test_ims_example_order_interaction_response_processing_incorrect2() -> None:
    result = _score(ORDER, ["DriverA", "DriverB"])
    assert result == "0"


def test_ims_example_order_interaction_response_processing_incorrect3() -> None:
    result = _score(ORDER, ["DriverA", "DriverA", "DriverA"])
    assert result == "0"


def test_ims_example_order_interaction_response_processing_correct_partial_scoring() -> None:
    result = _score(ORDER_PARTIAL_SCORING, ["DriverC", "DriverB", "DriverA"])
    assert result == "1"


def test_ims_example_order_interaction_response_processing_correct_partial_scoring_incorrect() -> None:
    result = _score(ORDER_PARTIAL_SCORING, ["DriverA", "DriverB", "DriverC"])
    assert result == "0"
