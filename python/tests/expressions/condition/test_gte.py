"""Ported from typescript/test/expressions/condition/gte.spec.ts."""

from __future__ import annotations

from helpers import get_default_response_processing_context, get_expression_factory, parse_element
from qti_scoring_engine.core.expressions.condition.gte import Gte
from qti_scoring_engine.core.numbers import float32_to_string


def float_base_value(value: float) -> str:
    """float.ToBaseValue().ToXElement()"""
    return f'<qti-base-value base-type="float">{float32_to_string(value)}</qti-base-value>'


def test_one_greater_than_zero() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    gte = Gte()
    gte_element = parse_element(f"<qti-gte>{float_base_value(1.0)}{float_base_value(0.0)}</qti-gte>")
    # act
    gte.init(gte_element, get_expression_factory())
    result = gte.execute(context)

    # assert
    assert result is True


def test_zero_smaller_than_one() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    gte = Gte()
    gte_element = parse_element(f"<qti-gte>{float_base_value(0.0)}{float_base_value(1.0)}</qti-gte>")
    # act
    gte.init(gte_element, get_expression_factory())
    result = gte.execute(context)

    # assert
    assert result is False


def test_equal_returns_true() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    gte = Gte()
    gte_element = parse_element(f"<qti-gte>{float_base_value(1.0)}{float_base_value(1.0)}</qti-gte>")
    # act
    gte.init(gte_element, get_expression_factory())
    result = gte.execute(context)

    # assert
    assert result is True
