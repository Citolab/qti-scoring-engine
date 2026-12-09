from __future__ import annotations

from typing import TYPE_CHECKING

from ...model.variables import double_to_base_value, try_get_number
from ...numbers import js_number_to_string, round_to_decimals, round_to_significant_digits
from ..base import ValueExpressionBase
from ..helpers import try_resolve_integer

if TYPE_CHECKING:
    from ...model.types import BaseValue
    from ...processing.context import ProcessingContext


class RoundTo(ValueExpressionBase):
    """
    qti-round-to: rounds to a number of decimal places or significant figures, set by the
    rounding-mode and figures attributes.
    """

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        if len(self.expressions) != 1:
            ctx.log_error(
                f"qti-round-to should have exactly one child expression, found: {len(self.expressions)}"
            )
            return None
        figures_attribute = self.get_attribute_value("figures")
        figures = try_resolve_integer(figures_attribute, ctx)
        if figures is None:
            ctx.log_error(f"qti-round-to has a missing or invalid figures attribute: '{figures_attribute}'")
            return None
        rounding_mode = self.get_attribute_value("rounding-mode")
        if not rounding_mode:
            rounding_mode = "significantFigures"  # the default of the spec
        base_value = self.expressions[0].apply(ctx)
        value = try_get_number(base_value)
        if value is None:
            shown = base_value.value if base_value is not None and base_value.value is not None else ""
            ctx.log_information(f"qti-round-to: '{shown}' is not a number, returning null.")
            return None
        if rounding_mode == "decimalPlaces":
            if figures < 0 or figures > 15:
                ctx.log_error(
                    "qti-round-to with rounding-mode decimalPlaces needs figures between 0 and 15, "
                    f"found: {js_number_to_string(figures)}"
                )
                return None
            return double_to_base_value(round_to_decimals(value, figures))
        if rounding_mode == "significantFigures":
            if figures < 1:
                ctx.log_error(
                    "qti-round-to with rounding-mode significantFigures needs figures of at least 1, "
                    f"found: {js_number_to_string(figures)}"
                )
                return None
            return double_to_base_value(round_to_significant_digits(value, figures))
        ctx.log_error(f"Unsupported rounding-mode in qti-round-to: {rounding_mode}")
        return None
