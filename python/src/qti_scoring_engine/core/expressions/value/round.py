from __future__ import annotations

import dataclasses
from typing import TYPE_CHECKING

from ...model.variables import float_to_base_value
from ...numbers import double_to_string, round_away_from_zero, try_parse_float
from ..base import ValueExpressionBase

if TYPE_CHECKING:
    from ...model.types import BaseValue
    from ...processing.context import ProcessingContext


class Round(ValueExpressionBase):
    """
    qti-round: rounds its single child half away from zero. The base type of the child is kept;
    a value that is not a number is passed through unchanged.
    """

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        base_values = [expression.apply(ctx) for expression in self.expressions]
        if len(base_values) == 1:
            base_value = base_values[0]
            if base_value is None:
                return None
            result = try_parse_float(base_value.value)
            if result is not None:
                # C# sets the value on the child's result; a copy here, so the child's value is not changed
                return dataclasses.replace(base_value, value=double_to_string(round_away_from_zero(result)))
            return base_value
        return float_to_base_value(0)
