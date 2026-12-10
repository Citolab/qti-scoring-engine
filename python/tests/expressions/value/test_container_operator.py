"""Ported from typescript/test/expressions/value/container-operator.spec.ts.

The results of the other container operators are expression cases:
conformance/cases/expressions-containers.json.
"""

from __future__ import annotations

from helpers import (
    create_assessment_item,
    get_default_response_processing_context,
    get_expression_factory,
    parse_element,
)
from qti_scoring_engine.core.model.types import BaseValue


def apply(qti_xml: str) -> BaseValue | None:
    context = get_default_response_processing_context(create_assessment_item([]))
    expression = get_expression_factory().get_value_expression(parse_element(qti_xml), True)
    assert expression is not None
    return expression.apply(context)


def test_random_returns_a_value_of_the_container() -> None:
    result = apply("""<qti-random>
                    <qti-multiple>
                        <qti-base-value base-type="identifier">ChoiceA</qti-base-value>
                        <qti-base-value base-type="identifier">ChoiceB</qti-base-value>
                    </qti-multiple>
                </qti-random>""")

    assert result is not None
    assert result.cardinality == "single"
    assert result.value in ["ChoiceA", "ChoiceB"]
