"""Ported from typescript/test/outcome-processing/added-variables.spec.ts."""

from __future__ import annotations

from helpers import add_variables_and_start_outcome_processing, get_score_for_test, logged_times, spy_logger
from qti_scoring_engine.core.xml import (
    find_element_by_name,
    find_elements_by_element_and_attribute_value,
    get_attribute_value,
)


def test_outcome_processing_category_scoring_multiple_categories() -> None:
    """Verify that SCORE_TOTAL, SCORE_TOTAL_WEIGHTED and all category scores are correct"""
    assessment_result = add_variables_and_start_outcome_processing(
        "Test_Toets", "AssessmentResult_Add_OutcomeVariable"
    )

    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE_TOTAL") == "2"
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE_TOTAL_WEIGHTED") == "6"
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE_TOTAL__1F") == "2"
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE_TOTAL_WEIGHTED__1F") == "6"
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE_TOTAL_ACET") == "2"
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE_TOTAL_WEIGHTED_ACET") == "6"


def test_outcome_processing_without_weights() -> None:
    """Verify that the SCORE_TOTAL_WEIGHTED and SCORE_TOTAL nodes are correct when WEIGHT hasn't been set"""
    mock_logger = spy_logger()
    assessment_result = add_variables_and_start_outcome_processing(
        "Test_Toets_Without_Weights",
        "AssessmentResult_Add_OutcomeVariable",
        mock_logger,
    )

    # missing weight identifier must be logged as a warning
    assert (
        logged_times(
            mock_logger.error, "TST-Test_toets - 900001: Cannot find weight: WEIGHT for item: ITM-SN02945"
        )
        == 4
    )

    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE_TOTAL") == "2"
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE_TOTAL_WEIGHTED") == "2"


def test_outcome_processing_update_outcome_variables() -> None:
    """Verify that the nodes SCORE_TOTAL and SCORE_TOTAL_WEIGHTED are updated in the assessmentresult"""
    assessment_result = add_variables_and_start_outcome_processing(
        "Test_Toets", "AssessmentResult_Update_OutcomeVariable"
    )

    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE_TOTAL") == "2"
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE_TOTAL_WEIGHTED") == "6"


def test_outcome_processing_should_apply_category_scoring_0_for_unused_categories() -> None:
    """Verify that when a category isn't used, it will be added with a score of 0"""
    # arrange
    name_of_unused_category = "_8072"
    assessment_result = add_variables_and_start_outcome_processing(
        "Test_Toets_With_Unused_Category",
        "AssessmentResult_Add_OutcomeVariable",
    )

    category_score_value = get_score_for_test(
        assessment_result, "TST-Test_toets", f"SCORE_TOTAL_{name_of_unused_category}"
    )
    category_weighted_score_value = get_score_for_test(
        assessment_result,
        "TST-Test_toets",
        f"SCORE_TOTAL_WEIGHTED_{name_of_unused_category}",
    )

    # assert
    assert category_score_value == "0"
    assert category_weighted_score_value == "0"


def test_outcome_processing_multiple_sub_sections() -> None:
    """
    Verify that all assessmentItemRef's and Categories can be found, even in a nested structure
    Verify that all scores are correct including the categorie scores
    """
    mock_logger = spy_logger()
    assessment_result = add_variables_and_start_outcome_processing(
        "Test_Toets_Multiple_Subsections",
        "AssessmentResult_Add_OutcomeVariable",
        mock_logger,
    )

    test_id = "TST-P-Reken-MiniToets-001"
    assert get_score_for_test(assessment_result, test_id, "SCORE_TOTAL") == "2"
    assert get_score_for_test(assessment_result, test_id, "SCORE_TOTAL_WEIGHTED") == "9"
    assert get_score_for_test(assessment_result, test_id, "SCORE_TOTAL_ACET") == "2"
    assert get_score_for_test(assessment_result, test_id, "SCORE_TOTAL_WEIGHTED_ACET") == "9"
    assert get_score_for_test(assessment_result, test_id, "SCORE_TOTAL__8001") == "2"
    assert get_score_for_test(assessment_result, test_id, "SCORE_TOTAL_WEIGHTED__8001") == "9"
    assert get_score_for_test(assessment_result, test_id, "SCORE_TOTAL__8060") == "2"
    assert get_score_for_test(assessment_result, test_id, "SCORE_TOTAL_WEIGHTED__8060") == "9"
    assert get_score_for_test(assessment_result, test_id, "SCORE_TOTAL__8063") == "1"
    assert get_score_for_test(assessment_result, test_id, "SCORE_TOTAL_WEIGHTED__8063") == "8"


def test_outcome_processing_in_correct_answers() -> None:
    """Verify that the testresult scores are zero when all answers are incorrect"""
    assessment_result = add_variables_and_start_outcome_processing("Test_Toets", "AssessmentResult_Incorrect")

    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE_TOTAL") == "0"
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE_TOTAL_WEIGHTED") == "0"


def test_outcome_processing_replaces_score() -> None:
    """BUG: https://github.com/Citolab/qti-scoring-engine/issues/1"""
    assessment_result = add_variables_and_start_outcome_processing(
        "Test_Toets", "AssessmentResult_Update_OutcomeVariable_With_Score"
    )
    number_of_outcome_score_total_elements = len(
        find_elements_by_element_and_attribute_value(
            assessment_result.document,
            "outcomeVariable",
            "identifier",
            "SCORE_TOTAL",
        )
    )
    test_result = find_element_by_name(assessment_result.document, "testResult")
    assert test_result is not None
    number_of_outcome_score_elements = len(
        find_elements_by_element_and_attribute_value(
            test_result,
            "outcomeVariable",
            "identifier",
            "SCORE",
        )
    )

    assert number_of_outcome_score_total_elements == 1
    assert number_of_outcome_score_elements == 1


def test_outcome_processing_correct_base_type() -> None:
    assessment_result_float = add_variables_and_start_outcome_processing(
        "Test_Toets_Float", "AssessmentResult_BaseType_Check"
    )
    assessment_result_integer = add_variables_and_start_outcome_processing(
        "Test_Toets", "AssessmentResult_BaseType_Check"
    )

    test_result_float = find_element_by_name(assessment_result_float.document, "testResult")
    test_result_integer = find_element_by_name(assessment_result_integer.document, "testResult")
    assert test_result_float is not None
    assert test_result_integer is not None
    base_type_float = get_attribute_value(
        find_elements_by_element_and_attribute_value(
            test_result_float,
            "outcomeVariable",
            "identifier",
            "SCORE",
        )[0],
        "baseType",
    )
    base_type_integer = get_attribute_value(
        find_elements_by_element_and_attribute_value(
            test_result_integer,
            "outcomeVariable",
            "identifier",
            "SCORE",
        )[0],
        "baseType",
    )

    assert base_type_float == "float"
    assert base_type_integer == "integer"


def test_apply_outcome_processing_should_include_items_with_empty_categories_in_total() -> None:
    """Verify that items with empty category are added to the total score of the session"""
    # arrange - act
    assessment_result = add_variables_and_start_outcome_processing(
        "Test_Toets", "AssessmentResult_Add_OutcomeVariable"
    )

    # assert
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE_TOTAL") == "2"
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE_TOTAL_WEIGHTED") == "6"
