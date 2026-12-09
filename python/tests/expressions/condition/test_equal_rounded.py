"""Ported from typescript/test/expressions/condition/equal-rounded.spec.ts."""

from __future__ import annotations

from helpers import get_default_response_processing_context, get_expression_factory, parse_element
from qti_scoring_engine.core.expressions.condition.equal_rounded import EqualRounded
from qti_scoring_engine.core.numbers import float32_to_string


def float_base_value(value: float) -> str:
    """float.ToBaseValue().ToXElement()"""
    return f'<qti-base-value base-type="float">{float32_to_string(value)}</qti-base-value>'


# In the QTI docs: For example, if significantFigures mode is used with figures=3
# and the values are 3.175 and 3.183, the result is true.
# I assumed it's an error in the documentation and figures=2 is meant
def test_equal_rounded_true() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    equal_rounded = EqualRounded()
    equal_rounded_element = parse_element(
        f'<qti-equal-rounded rounding-mode="significantFigures" figures="2" >'
        f"{float_base_value(3.175)}{float_base_value(3.183)}</qti-equal-rounded>"
    )
    # act
    equal_rounded.init(equal_rounded_element, get_expression_factory())
    result = equal_rounded.execute(context)

    # assert
    assert result is True


def test_equal_rounded_true_default() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    equal_rounded = EqualRounded()
    equal_rounded_element = parse_element(
        f'<qti-equal-rounded figures="2" >{float_base_value(3.175)}{float_base_value(3.183)}'
        "</qti-equal-rounded>"
    )
    # act
    equal_rounded.init(equal_rounded_element, get_expression_factory())
    result = equal_rounded.execute(context)

    # assert
    assert result is True


def test_equal_rounded_false() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    equal_rounded = EqualRounded()
    equal_rounded_element = parse_element(
        f'<qti-equal-rounded rounding-mode="significantFigures" figures="3" >'
        f"{float_base_value(3.175)}{float_base_value(3.1749)}</qti-equal-rounded>"
    )
    # act
    equal_rounded.init(equal_rounded_element, get_expression_factory())
    result = equal_rounded.execute(context)

    # assert
    assert result is True


def test_equal_rounded_decimal_places_true() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    equal_rounded = EqualRounded()
    equal_rounded_element = parse_element(
        f'<qti-equal-rounded rounding-mode="decimalPlaces" figures="2" >'
        f"{float_base_value(1.68572)}{float_base_value(1.69)}</qti-equal-rounded>"
    )
    # act
    equal_rounded.init(equal_rounded_element, get_expression_factory())
    result = equal_rounded.execute(context)

    # assert
    assert result is True


def test_equal_rounded_decimal_places_false() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    equal_rounded = EqualRounded()
    equal_rounded_element = parse_element(
        f'<qti-equal-rounded rounding-mode="decimalPlaces" figures="2" >'
        f"{float_base_value(1.68572)}{float_base_value(1.68432)}</qti-equal-rounded>"
    )
    # act
    equal_rounded.init(equal_rounded_element, get_expression_factory())
    result = equal_rounded.execute(context)

    # assert
    assert result is False
