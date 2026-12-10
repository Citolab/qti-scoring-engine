"""
Ported from typescript/test/outcome-processing/added-variables.spec.ts.

The tests that only score fixtures are outcome cases: conformance/cases/outcomes-*.json.
"""

from __future__ import annotations

from helpers import add_variables_and_start_outcome_processing, get_score_for_test, logged_times, spy_logger
from qti_scoring_engine.core.xml import (
    find_element_by_name,
    find_elements_by_element_and_attribute_value,
    get_attribute_value,
)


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
