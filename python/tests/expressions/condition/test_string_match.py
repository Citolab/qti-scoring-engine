"""Ported from typescript/test/expressions/condition/string-match.spec.ts."""

from __future__ import annotations

from helpers import get_default_response_processing_context, get_expression_factory, parse_element
from qti_scoring_engine.core.expressions.condition.string_match import StringMatch
from qti_scoring_engine.core.model.types import BaseType
from qti_scoring_engine.core.numbers import float32_to_string


def base_value(base_type: BaseType, value: str) -> str:
    """value.ToBaseValue().ToXElement()"""
    return f'<qti-base-value base-type="{base_type}">{value}</qti-base-value>'


def string_value(value: str) -> str:
    return base_value("string", value)


def float_value(value: float) -> str:
    return base_value("float", float32_to_string(value))


def test_incorrect_answer() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    base1 = string_value("myanswer")
    base2 = string_value("correctAnswer")
    string_match = StringMatch()
    string_match_element = parse_element(f"<qti-string-match>{base1}{base2}</qti-string-match>")
    # act
    string_match.init(string_match_element, get_expression_factory())
    result = string_match.execute(context)

    # assert
    assert result is False


def test_correct_answer() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    base1 = string_value("correctAnswer")
    base2 = string_value("correctAnswer")
    string_match = StringMatch()
    string_match_element = parse_element(f"<qti-string-match>{base1}{base2}</qti-string-match>")
    # act
    string_match.init(string_match_element, get_expression_factory())
    result = string_match.execute(context)

    # assert
    assert result is True


def test_incorrect_answer_casing() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    base1 = string_value("correctAnswer")
    base2 = string_value("CorrectAnswer")
    string_match = StringMatch()
    string_match_element = parse_element(f"<qti-string-match>{base1}{base2}</qti-string-match>")
    # act
    string_match.init(string_match_element, get_expression_factory())
    result = string_match.execute(context)

    # assert
    assert result is False


def test_incorrect_answer_casing2() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    base1 = string_value("correctAnswer")
    base2 = string_value("CorrectAnswer")
    string_match = StringMatch()
    string_match_element = parse_element(
        f'<qti-string-match case-sensitive="true">{base1}{base2}</qti-string-match>'
    )
    # act
    string_match.init(string_match_element, get_expression_factory())
    result = string_match.execute(context)

    # assert
    assert result is False


def test_correct_answer_casing() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    base1 = string_value("correctAnswer")
    base2 = string_value("CorrectAnswer")
    string_match = StringMatch()
    string_match_element = parse_element(
        f'<qti-string-match case-sensitive="false">{base1}{base2}</qti-string-match>'
    )
    # act
    string_match.init(string_match_element, get_expression_factory())
    result = string_match.execute(context)

    # assert
    assert result is True


def test_incorrect_answer_float() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    base1 = float_value(1.0)
    base2 = string_value("1.0")
    string_match = StringMatch()
    string_match_element = parse_element(f'<stringMatch caseSensitive="false">{base1}{base2}</stringMatch>')
    # act
    string_match.init(string_match_element, get_expression_factory())
    result = string_match.execute(context)

    # assert
    assert result is False


def test_correct_answer_float() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    base1 = float_value(1.0)
    base2 = string_value("1")
    string_match = StringMatch()
    string_match_element = parse_element(
        f'<qti-string-match case-sensitive="false">{base1}{base2}</qti-string-match>'
    )
    # act
    string_match.init(string_match_element, get_expression_factory())
    result = string_match.execute(context)

    # assert
    assert result is True
