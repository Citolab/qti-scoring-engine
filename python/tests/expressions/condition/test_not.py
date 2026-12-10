"""Ported from typescript/test/expressions/condition/not.spec.ts.

The results of qti-not are expression cases: conformance/cases/expressions-logic.json.
"""

from __future__ import annotations

import pytest

from helpers import (
    ReturnFalse,
    ReturnTrue,
    get_default_response_processing_context_and_logger,
    get_expression_factory,
    logged_times,
    parse_element,
)
from qti_scoring_engine.core.expressions.condition.not_ import Not


@pytest.fixture(autouse=True)
def _register_return_true_and_false() -> None:
    ReturnTrue.register()
    ReturnFalse.register()


def test_error_two_childs() -> None:
    context_info = get_default_response_processing_context_and_logger(None)

    # arrange
    not_ = Not()
    not_element = parse_element("<qti-not><returnTrue/><returnTrue/></qti-not>")

    # act
    not_.init(not_element, get_expression_factory())
    not_.execute(context_info.context)

    # assert
    assert logged_times(context_info.logger.error, "Not element should contain only one child") == 1
