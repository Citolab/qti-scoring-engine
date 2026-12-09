"""Ported from typescript/test/expressions/condition/or.spec.ts."""

from __future__ import annotations

import pytest

from helpers import (
    ReturnFalse,
    ReturnTrue,
    get_default_response_processing_context,
    get_expression_factory,
    parse_element,
)
from qti_scoring_engine.core.expressions.condition.or_ import Or


@pytest.fixture(autouse=True)
def _register_return_true_and_false() -> None:
    ReturnTrue.register()
    ReturnFalse.register()


def test_check_two_true_values() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    or_ = Or()
    or_element = parse_element("<qti-or><returnTrue/><returnTrue/></qti-or>")
    # act
    or_.init(or_element, get_expression_factory())
    result = or_.execute(context)

    # assert
    assert result is True


def test_check_one_true_and_false_values() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    or_ = Or()
    or_element = parse_element("<qti-or><returnTrue/><returnFalse/></qti-or>")
    # act
    or_.init(or_element, get_expression_factory())
    result = or_.execute(context)
    # assert
    assert result is True


def test_check_false_values() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    or_ = Or()
    or_element = parse_element("<qti-or><returnFalse/><returnFalse/></qti-or>")
    # act
    or_.init(or_element, get_expression_factory())
    result = or_.execute(context)
    # assert
    assert result is False
