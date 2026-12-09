from __future__ import annotations

import functools
import math
from typing import TYPE_CHECKING

from ...model.variables import double_to_base_value, to_value_list
from ...numbers import js_floor, try_parse_double
from ..base import ValueExpressionBase

if TYPE_CHECKING:
    from ...model.types import BaseValue
    from ...processing.context import ProcessingContext


def _compare_doubles(a: float, b: float) -> int:
    """The order of OrderBy on doubles: NaN comes before every other number."""
    if math.isnan(a):
        return 0 if math.isnan(b) else -1
    if math.isnan(b):
        return 1
    return -1 if a < b else 1 if a > b else 0


class StatsOperator(ValueExpressionBase):
    """qti-stats-operator: a statistic over the numeric container of its single child."""

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        name = self.get_attribute_value("name")
        if len(self.expressions) != 1:
            ctx.log_error(
                f"qti-stats-operator should have exactly one child expression, found: {len(self.expressions)}"
            )
            return None
        container = self.expressions[0].apply(ctx)
        values = to_value_list(container)
        if not values:
            ctx.log_information(f"qti-stats-operator {name} on an empty container, returning null.")
            return None
        numbers: list[float] = []
        for value in values:
            number = try_parse_double(value)
            if number is None:
                ctx.log_information(f"qti-stats-operator {name}: '{value}' is not a number, returning null.")
                return None
            numbers.append(number)
        # added up in order, as reduce does (sum() of Python 3.12+ compensates for rounding)
        total = 0.0
        for n in numbers:
            total += n
        mean = total / len(numbers)
        sum_of_squares = 0.0
        for n in numbers:
            sum_of_squares += (n - mean) * (n - mean)
        if name == "mean":
            return double_to_base_value(mean)
        if name == "median":
            sorted_numbers = sorted(numbers, key=functools.cmp_to_key(_compare_doubles))
            middle = int(js_floor(len(sorted_numbers) / 2))
            median = (
                sorted_numbers[middle]
                if len(sorted_numbers) % 2 == 1
                else (sorted_numbers[middle - 1] + sorted_numbers[middle]) / 2.0
            )
            return double_to_base_value(median)
        if name == "popVariance":
            return double_to_base_value(sum_of_squares / len(numbers))
        if name == "popSD":
            return double_to_base_value(_sqrt(sum_of_squares / len(numbers)))
        # 'variance' is not a name of the spec, but it is used for the sample variance
        if name in ("variance", "sampleVariance"):
            if len(numbers) < 2:
                ctx.log_information(f"qti-stats-operator {name} needs at least two values, returning null.")
                return None
            return double_to_base_value(sum_of_squares / (len(numbers) - 1))
        if name == "sampleSD":
            if len(numbers) < 2:
                ctx.log_information(f"qti-stats-operator {name} needs at least two values, returning null.")
                return None
            return double_to_base_value(_sqrt(sum_of_squares / (len(numbers) - 1)))
        ctx.log_error(f"Unsupported name in qti-stats-operator: '{name}'")
        return None


def _sqrt(value: float) -> float:
    """Math.sqrt: NaN for a negative number (or NaN) where Python's math.sqrt raises."""
    return math.nan if math.isnan(value) or value < 0 else math.sqrt(value)
