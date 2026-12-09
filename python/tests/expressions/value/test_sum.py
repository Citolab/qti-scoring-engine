"""Ported from typescript/test/expressions/value/sum.spec.ts."""

from __future__ import annotations

import re

from helpers import (
    create_assessment_item,
    get_default_response_processing_context,
    get_expression_factory,
    parse_element,
)
from qti_scoring_engine.core.expressions.value.sum import Sum
from qti_scoring_engine.core.model.variables import OutcomeDeclaration
from qti_scoring_engine.core.numbers import float32_to_string


def float_base_value(value: float) -> str:
    """float.ToBaseValue().ToXElement()"""
    return f'<qti-base-value base-type="float">{float32_to_string(value)}</qti-base-value>'


def to_outcome_declaration(value: float, identifier: str = "SCORE") -> OutcomeDeclaration:
    """float.ToOutcomeDeclaration()"""
    return OutcomeDeclaration(
        identifier=identifier, base_type="float", cardinality="single", default_value=value
    )


def to_variable_element(outcome_declaration: OutcomeDeclaration) -> str:
    """OutcomeDeclaration.ToVariableElement()"""
    return f'<qti-variable identifier="{outcome_declaration.identifier}"/>'


def int_parse(value: str | None) -> int:
    """int.Parse: only an integer is accepted."""
    if value is None or not re.fullmatch(r"\s*[+-]?[0-9]+\s*", value):
        raise ValueError(f"Not an integer: {value}")
    return int(value)


def apply_sum(outcomes: list[OutcomeDeclaration], children: list[str]) -> str | None:
    assessment_item = create_assessment_item(outcomes)
    context = get_default_response_processing_context(assessment_item)
    sum_element = parse_element(f"<qti-sum>{''.join(children)}</qti-sum>")
    sum_ = Sum()
    sum_.init(sum_element, get_expression_factory())
    # act
    result = sum_.apply(context)
    assert result is not None
    return result.value


def test_sum_base_plus_variable_is_zero() -> None:
    outcome_declaration = to_outcome_declaration(0.0)
    base_value = float_base_value(0.0)
    score = apply_sum([outcome_declaration], [base_value, to_variable_element(outcome_declaration)])
    assert int_parse(score) == 0


def test_sum_base_plus_variable_is_one() -> None:
    outcome_declaration = to_outcome_declaration(1.0)
    base_value = float_base_value(0.0)
    score = apply_sum([outcome_declaration], [base_value, to_variable_element(outcome_declaration)])
    assert int_parse(score) == 1


def test_sum_base_plus_variable_is_two() -> None:
    outcome_declaration = to_outcome_declaration(2.0)
    base_value = float_base_value(0.0)
    score = apply_sum([outcome_declaration], [base_value, to_variable_element(outcome_declaration)])
    assert int_parse(score) == 2


def test_sum_base_plus_variable_is_three() -> None:
    outcome_declaration = to_outcome_declaration(2.0)
    base_value = float_base_value(1.0)
    score = apply_sum([outcome_declaration], [base_value, to_variable_element(outcome_declaration)])
    assert int_parse(score) == 3


def test_sum_base_is_three() -> None:
    base_value1 = float_base_value(1.0)
    base_value2 = float_base_value(2.0)
    score = apply_sum([], [base_value1, base_value2])
    assert int_parse(score) == 3


def test_sum_outcomes_is_three() -> None:
    outcome1 = to_outcome_declaration(1.0)
    outcome2 = to_outcome_declaration(2.0, "SCORE2")
    score = apply_sum([outcome1, outcome2], [to_variable_element(outcome1), to_variable_element(outcome2)])
    assert int_parse(score) == 3
