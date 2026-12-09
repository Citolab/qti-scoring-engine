"""Ported from typescript/test/expressions/condition/lt.spec.ts."""

from __future__ import annotations

from helpers import get_default_response_processing_context, get_expression_factory, parse_element
from qti_scoring_engine.core.expressions.condition.lt import Lt
from qti_scoring_engine.core.numbers import float32_to_string


def float_base_value(value: float) -> str:
    """float.ToBaseValue().ToXElement()"""
    return f'<qti-base-value base-type="float">{float32_to_string(value)}</qti-base-value>'


def test_one_greater_than_zero() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    lt = Lt()
    lt_element = parse_element(f"<qti-lt>{float_base_value(1.0)}{float_base_value(0.0)}</qti-lt>")
    # act
    lt.init(lt_element, get_expression_factory())
    result = lt.execute(context)

    # assert
    assert result is False


def test_zero_smaller_than_one() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    lt = Lt()
    lt_element = parse_element(f"<qti-lt>{float_base_value(0.0)}{float_base_value(1.0)}</qti-lt>")
    # act
    lt.init(lt_element, get_expression_factory())
    result = lt.execute(context)

    # assert
    assert result is True


def test_equal_returns_false() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    lt = Lt()
    lt_element = parse_element(f"<qti-lt>{float_base_value(1.0)}{float_base_value(1.0)}</qti-lt>")
    # act
    lt.init(lt_element, get_expression_factory())
    result = lt.execute(context)

    # assert
    assert result is False
