"""Ported from typescript/test/expressions/condition/response-condition.spec.ts."""

from __future__ import annotations

from helpers import (
    get_default_response_processing_context,
    get_element_with_value,
    get_expression_factory,
    parse_element,
    parse_xml,
    serialize,
    spy_logger,
)
from qti_scoring_engine.core.expressions.condition.response_condition import ResponseCondition
from qti_scoring_engine.core.model.assessment_item import AssessmentItem
from qti_scoring_engine.core.model.variables import OutcomeDeclaration
from qti_scoring_engine.core.xml import Element


def unit_test_result_declarations() -> dict[str, OutcomeDeclaration]:
    return {
        "UNITTEST_RESULT": OutcomeDeclaration(
            base_type="string",
            cardinality="single",
            identifier="UNITTEST_RESULT",
            default_value=0,
        )
    }


def response_condition_element(if_result: bool, else_if_result: bool, else_result: bool) -> Element:
    """
    <qti-response-condition> with the if, else-if and else of the C# test added. The C# helpers
    GetElementWithValue of ResponseIf, ResponseElseIf and ResponseElse all build a qti-response-if.
    """
    return parse_element(
        f"<qti-response-condition>{serialize(get_element_with_value(if_result, 'qti-if', 'UNITTEST_RESULT'))}"
        f"{serialize(get_element_with_value(else_if_result, 'qti-else-if', 'UNITTEST_RESULT'))}"
        f"{serialize(get_element_with_value(else_result, 'qti-else', 'UNITTEST_RESULT'))}"
        "</qti-response-condition>"
    )


def test_execute_if() -> None:
    # arrange
    logger = spy_logger()
    context = get_default_response_processing_context(
        AssessmentItem(logger, parse_xml("<qti-asssessment-item/>"), get_expression_factory())
    )

    assert context.assessment_item is not None
    context.assessment_item.outcome_declarations = unit_test_result_declarations()
    context.outcome_declarations = context.assessment_item.outcome_declarations

    element = response_condition_element(True, True, True)
    # act
    response_condition = ResponseCondition()
    response_condition.init(element, get_expression_factory())
    response_condition.execute(context)

    # assert
    assert context.item_result is not None
    assert context.item_result.outcome_variables["UNITTEST_RESULT"].value == "qti-if"


def test_execute_else_if() -> None:
    # arrange
    logger = spy_logger()
    context = get_default_response_processing_context(
        AssessmentItem(logger, parse_xml("<qti-asssessment-item/>"), get_expression_factory())
    )

    assert context.assessment_item is not None
    context.assessment_item.outcome_declarations = unit_test_result_declarations()
    context.outcome_declarations = context.assessment_item.outcome_declarations

    element = response_condition_element(False, True, True)
    # act
    response_condition = ResponseCondition()
    response_condition.init(element, get_expression_factory())
    response_condition.execute(context)

    # assert
    assert context.item_result is not None
    assert context.item_result.outcome_variables["UNITTEST_RESULT"].value == "qti-else-if"


def test_execute_else() -> None:
    # arrange
    logger = spy_logger()
    context = get_default_response_processing_context(
        AssessmentItem(logger, parse_xml("<asssessmentItem/>"), get_expression_factory())
    )

    assert context.assessment_item is not None
    context.assessment_item.outcome_declarations = unit_test_result_declarations()
    context.outcome_declarations = context.assessment_item.outcome_declarations

    element = response_condition_element(False, False, True)
    # act
    response_condition = ResponseCondition()
    response_condition.init(element, get_expression_factory())
    response_condition.execute(context)

    # assert
    assert context.item_result is not None
    assert context.item_result.outcome_variables["UNITTEST_RESULT"].value == "qti-else"
