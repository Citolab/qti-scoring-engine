"""Ported from typescript/test/response-processing/item-types/text-entry-string.spec.ts."""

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


def _score_response_first(item_identifier: str, response: str, item_path: str) -> str | None:
    """The response is added before the item is loaded, as in the C# tests."""
    logger = spy_logger()

    assessment_result = get_basic_assessment_result()
    add_candidate_response(assessment_result, item_identifier, "RESPONSE", response, "string", "single")
    assessment_item = AssessmentItem(logger, get_document(item_path), get_expression_factory())

    process_responses(assessment_item, assessment_result, logger)

    return get_score_for_item(assessment_result, item_identifier, "SCORE")


def _score_item_first(item_identifier: str, response: str, item_path: str) -> str | None:
    """The item is loaded before the response is added, as in the C# tests."""
    logger = spy_logger()

    assessment_result = get_basic_assessment_result()
    assessment_item = AssessmentItem(logger, get_document(item_path), get_expression_factory())
    add_candidate_response(assessment_result, item_identifier, "RESPONSE", response, "string", "single")

    process_responses(assessment_item, assessment_result, logger)

    return get_score_for_item(assessment_result, item_identifier, "SCORE")


def _text_entry(response: str) -> str | None:
    logger = spy_logger()

    assessment_item = AssessmentItem(
        logger,
        get_document("2x/ResponseProcessing/IMS-examples/text_entry.xml"),
        get_expression_factory(),
    )
    assessment_result = get_basic_assessment_result()
    add_candidate_response(
        assessment_result, assessment_item.identifier, "RESPONSE", response, "string", "single"
    )
    process_responses(assessment_item, assessment_result, logger)

    return get_score_for_item(assessment_result, assessment_item.identifier, "SCORE")


def test_text_entry_correct() -> None:
    score_value = _score_response_first("ITM-1004", "rek", "2x/ResponseProcessing/1004.xml")
    assert score_value == "1"


def test_text_entry_incorrect() -> None:
    score_value = _score_response_first("ITM-1004", "fout", "2x/ResponseProcessing/1004.xml")
    assert score_value == "0"


def test_text_entry_incorrect_casing() -> None:
    score_value = _score_response_first("ITM-1004", "rEK", "2x/ResponseProcessing/1004.xml")
    assert score_value == "0"


def test_text_entry_correct_casing() -> None:
    score_value = _score_response_first("ITM-1004", "rEK", "2x/ResponseProcessing/1004-CaseInsensitive.xml")
    assert score_value == "1"


def test_ims_example_choice_inline_response_processing_correct() -> None:
    result = _text_entry("York")
    assert result == "1"


def test_ims_example_choice_inline_response_processing_partially_correct() -> None:
    result = _text_entry("york")
    assert result == "0.5"


def test_ims_example_choice_inline_response_processing_incorrect() -> None:
    result = _text_entry("newyork")
    assert result == "0"


# CustomOperators
def test_text_entry_custom_operator_ascii_correct() -> None:
    score_value = _score_item_first("ITM-1", "tést", "2x/ResponseProcessing/CustomOperators.xml")
    assert score_value == "1"


def test_text_entry_custom_operator_ascii_correct2() -> None:
    score_value = _score_item_first("ITM-1", "tḝst", "2x/ResponseProcessing/CustomOperators.xml")
    assert score_value == "1"


def test_text_entry_custom_operator_ascii_and_trim_correct() -> None:
    score_value = _score_item_first("ITM-1", " tḝst ", "2x/ResponseProcessing/CustomOperators.xml")
    assert score_value == "1"


def test_text_entry_custom_operator_ascii_and_trim_incorrect() -> None:
    score_value = _score_item_first("ITM-1", " fout ", "2x/ResponseProcessing/CustomOperators.xml")
    assert score_value == "0"
