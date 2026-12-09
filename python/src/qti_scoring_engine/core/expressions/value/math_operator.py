from __future__ import annotations

import math
from collections.abc import Callable
from typing import TYPE_CHECKING

from ...model.variables import double_to_base_value
from ...numbers import double_to_string, js_ceil, js_floor
from ..base import ValueExpressionBase
from ..helpers import get_numbers

if TYPE_CHECKING:
    from ...model.types import BaseValue
    from ...processing.context import ProcessingContext


def _signum(value: float) -> float:
    return 0.0 if value == 0.0 else -1.0 if value < 0.0 else 1.0


# Where JavaScript's Math gives infinity or NaN, Python's math raises; _apply turns that into NaN,
# which is not finite either, so the operator is NULL in both.
_FUNCTIONS: dict[str, Callable[[float], float]] = {
    "sin": math.sin,
    "cos": math.cos,
    "tan": math.tan,
    "secant": lambda value: 1.0 / math.cos(value),
    "cosecant": lambda value: 1.0 / math.sin(value),
    "cotangent": lambda value: 1.0 / math.tan(value),
    "asin": math.asin,
    "acos": math.acos,
    "atan": math.atan,
    "sinh": math.sinh,
    "cosh": math.cosh,
    "tanh": math.tanh,
    "exp": math.exp,
    "log": math.log10,
    "ln": math.log,
    "sqrt": math.sqrt,
    "abs": abs,
    "floor": js_floor,
    "ceil": js_ceil,
    "signum": _signum,
    "toDegrees": lambda value: value * (180.0 / math.pi),
    "toRadians": lambda value: value * (math.pi / 180.0),
}


def _apply(function: Callable[[], float]) -> float:
    try:
        return function()
    except (ValueError, OverflowError, ZeroDivisionError):
        return math.nan


class MathOperator(ValueExpressionBase):
    """
    qti-math-operator: the built-in mathematical function named by the name attribute. Angles
    are in radians. A function that is undefined for its argument (sqrt of a negative number,
    log of zero) is NULL.
    """

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        name = self.get_attribute_value("name")
        numbers = get_numbers(self.expressions, ctx, f"qti-math-operator {name}")
        if numbers is None:
            return None
        expected_arguments = 2 if name == "atan2" else 1
        if len(numbers) != expected_arguments:
            ctx.log_error(
                f"qti-math-operator {name} expects {expected_arguments} child expression(s), found: "
                f"{len(numbers)}"
            )
            return None
        value = numbers[0]
        if name == "atan2":
            result = _apply(lambda: math.atan2(value, numbers[1]))
        elif name in _FUNCTIONS:
            function = _FUNCTIONS[name]
            result = _apply(lambda: function(value))
        else:
            ctx.log_error(f"Unsupported name in qti-math-operator: '{name}'")
            return None
        if not math.isfinite(result):
            ctx.log_information(
                f"qti-math-operator {name}({double_to_string(value)}) has no finite result, returning null."
            )
            return None
        return double_to_base_value(result)
