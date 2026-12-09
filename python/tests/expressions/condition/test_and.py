"""Ported from typescript/test/expressions/condition/and.spec.ts."""

from __future__ import annotations

import pytest

from helpers import (
    ReturnFalse,
    ReturnTrue,
    get_default_response_processing_context,
    get_expression_factory,
    parse_element,
)
from qti_scoring_engine.core.expressions.condition.and_ import And


@pytest.fixture(autouse=True)
def _register_return_true_and_false() -> None:
    ReturnTrue.register()
    ReturnFalse.register()


def test_check_two_true_values() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    and_ = And()
    and_element = parse_element("<qti-and><returnTrue/><returnTrue/></qti-and>")

    # act
    and_.init(and_element, get_expression_factory())
    result = and_.execute(context)

    # assert
    assert result is True


def test_check_one_true_and_false_values() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    and_ = And()
    and_element = parse_element("<qti-and><returnTrue/><returnFalse/></qti-and>")

    and_.init(and_element, get_expression_factory())
    # act
    result = and_.execute(context)
    # assert
    assert result is False


def test_check_false_values() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    and_ = And()
    and_element = parse_element("<qti-and><returnFalse/><returnFalse/></qti-and>")
    # act
    and_.init(and_element, get_expression_factory())
    result = and_.execute(context)
    # assert
    assert result is False
