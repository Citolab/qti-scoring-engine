"""Ported from typescript/test/expressions/condition/equal.spec.ts."""

from __future__ import annotations

from helpers import (
    get_default_response_processing_context,
    get_default_response_processing_context_and_logger,
    get_expression_factory,
    logged_times,
    parse_element,
)
from qti_scoring_engine.core.expressions.condition.equal import Equal


def string_value(value: str) -> str:
    """ "value".ToBaseValue().ToXElement()"""
    return f'<qti-base-value base-type="string">{value}</qti-base-value>'


def test_incorrect_answer() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    base1 = string_value("1")
    base2 = string_value("0")
    equal = Equal()
    equal_element = parse_element(f'<qti-equal tolerance-mode="exact">{base1}{base2}</qti-equal>')
    # act
    equal.init(equal_element, get_expression_factory())
    result = equal.execute(context)
    # assert
    assert result is False


def test_correct_answer() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    base1 = string_value("1.234")
    base2 = string_value("1.234")
    equal = Equal()
    equal_element = parse_element(f"<qti-equal>{base1}{base2}</qti-equal>")
    # act
    equal.init(equal_element, get_expression_factory())
    result = equal.execute(context)

    # assert
    assert result is True


def test_incorrect_answer_decimal_point() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    base1 = string_value("1.234")
    base2 = string_value("1,234")
    equal = Equal()
    equal_element = parse_element(f"<qti-equal>{base1}{base2}</qti-equal>")
    # act
    equal.init(equal_element, get_expression_factory())
    result = equal.execute(context)

    # assert
    assert result is False


def test_error_no_float() -> None:
    # arrange
    context_info = get_default_response_processing_context_and_logger(None)
    base1 = string_value("nofloat")
    base2 = string_value("1,234")
    equal = Equal()
    equal_element = parse_element(f"<qti-equal>{base1}{base2}</qti-equal>")
    # act
    equal.init(equal_element, get_expression_factory())
    equal.execute(context_info.context)

    # assert
    assert (
        logged_times(context_info.logger.error, " - 900001: couldn't convert nofloat and/or 1,234 to float.")
        == 1
    )


def test_error_unsupported_tolerance_mode() -> None:
    # arrange
    context_info = get_default_response_processing_context_and_logger(None)
    base1 = string_value("nofloat")
    base2 = string_value("1,234")
    equal = Equal()
    equal_element = parse_element(f'<qti-equal tolerance-mode="relative">{base1}{base2}</qti-equal>')
    # act
    equal.init(equal_element, get_expression_factory())
    equal.execute(context_info.context)

    # assert
    assert logged_times(context_info.logger.error, " - 900001: Unsupported tolerance-mode: relative") == 1
