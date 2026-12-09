"""Ported from typescript/test/outcome-processing/sum-test-variables.spec.ts."""

from __future__ import annotations

from typing import NamedTuple

from helpers import (
    SpyLogger,
    change_item_result,
    get_document,
    get_expression_factory,
    get_score_for_test,
    spy_logger,
    start_outcome_processing,
)
from qti_scoring_engine.core.model.assessment_result import AssessmentResult
from qti_scoring_engine.core.model.assessment_test import AssessmentTest
from qti_scoring_engine.core.processing.outcome_processor import process_outcomes


class _Loaded(NamedTuple):
    logger: SpyLogger
    assessment_test: AssessmentTest
    assessment_result: AssessmentResult


def _load(test_name: str, result_name: str) -> _Loaded:
    """Loads a test and a result of Resources/2x/OutcomeProcessing, as the C# tests do inline."""
    logger = spy_logger()
    assessment_test = AssessmentTest(
        logger, get_document(f"2x/OutcomeProcessing/{test_name}.xml"), get_expression_factory()
    )
    assessment_result = AssessmentResult(logger, get_document(f"2x/OutcomeProcessing/{result_name}.xml"))
    return _Loaded(logger, assessment_test, assessment_result)


def test_outcome_all_correct() -> None:
    # arrange - act
    assessment_result = start_outcome_processing("Test_Toets_TestVariables", "AssessmentResult_Correct")
    # assert
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE") == "2"
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE_CAT_1") == "1"
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE_CAT_2") == "1"


def test_outcome_all_correct_weight() -> None:
    # arrange - act
    assessment_result = start_outcome_processing(
        "Test_Toets_TestVariables_Weight", "AssessmentResult_Correct"
    )
    # assert
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE") == "1"
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE_CAT_1") == "1"
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE_CAT_2") == "0"


def test_outcome_all_incorrect_weight() -> None:
    # arrange
    logger, assessment_test, assessment_result = _load(
        "Test_Toets_TestVariables_Weight", "AssessmentResult_Correct"
    )
    change_item_result(assessment_result, "ITM-SN02945", "0")
    change_item_result(assessment_result, "ITM-SN02946", "0")
    # act
    process_outcomes(assessment_test, assessment_result, logger)
    # assert
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE") == "0"
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE_CAT_1") == "0"
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE_CAT_2") == "0"


def test_outcome_all_incorrect() -> None:
    # arrange
    logger, assessment_test, assessment_result = _load("Test_Toets_TestVariables", "AssessmentResult_Correct")
    change_item_result(assessment_result, "ITM-SN02945", "0")
    change_item_result(assessment_result, "ITM-SN02946", "0")
    # act
    process_outcomes(assessment_test, assessment_result, logger)
    # assert
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE") == "0"
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE_CAT_1") == "0"
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE_CAT_2") == "0"


def test_outcome_all_correct_and_in_correct() -> None:
    # arrange
    logger, assessment_test, assessment_result = _load("Test_Toets_TestVariables", "AssessmentResult_Correct")
    change_item_result(assessment_result, "ITM-SN02945", "0")
    change_item_result(assessment_result, "ITM-SN02946", "1")
    # act
    process_outcomes(assessment_test, assessment_result, logger)
    # assert
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE") == "1"
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE_CAT_1") == "0"
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE_CAT_2") == "1"


def test_outcome_all_correct_and_in_correct_weight() -> None:
    # arrange
    logger, assessment_test, assessment_result = _load(
        "Test_Toets_TestVariables_Weight", "AssessmentResult_Correct"
    )
    change_item_result(assessment_result, "ITM-SN02945", "0")
    change_item_result(assessment_result, "ITM-SN02946", "1")
    # act
    process_outcomes(assessment_test, assessment_result, logger)
    # assert
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE") == "0"
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE_CAT_1") == "0"
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE_CAT_2") == "0"
