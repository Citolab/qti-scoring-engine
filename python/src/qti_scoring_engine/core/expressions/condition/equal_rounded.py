from __future__ import annotations

from typing import TYPE_CHECKING, Literal

from ...numbers import round_to_decimals, round_to_significant_digits, try_parse_float, try_parse_int_literal
from ..base import ConditionExpressionBase

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext

# Numbers are rounded to a given number of significantFigures or decimalPlaces. If
# roundingMode = "significantFigures", figures must be a non-zero positive integer; if
# "decimalPlaces", an integer greater than or equal to zero. For example, with
# significantFigures and figures=3, 3.175 and 3.183 are equal but 3.175 and 3.1749 are not;
# with decimalPlaces and figures=2, 1.68572 and 1.69 are equal but 1.68572 and 1.68432 are not.
RoundingMode = Literal["significantFigures", "decimalPlaces"]


class EqualRounded(ConditionExpressionBase):
    """qti-equal-rounded: whether two numbers are equal after rounding both."""

    def execute(self, ctx: ProcessingContext) -> bool:
        mode = self._get_rounding_mode()
        figures = try_parse_int_literal(self.attributes.get("figures", ""))
        if figures is None:
            ctx.log_error("for qti-equal-rounded figures is required")
            return False
        if figures < 0:
            ctx.log_error("figures cannot be smaller than zero")
            return False
        if figures < 1 and mode == "significantFigures":
            ctx.log_error("figures cannot be smaller than one for RoundingMode.SignificantFigures")
            return False
        values = [expression.apply(ctx) for expression in self.expressions]
        ctx.log_information(
            "qti-equal-rounded check. Values: "
            + ", ".join((v.value if v is not None and v.value is not None else "") for v in values)
        )
        if len(values) != 2:
            ctx.log_error(f"unexpected values to compare: expected: 2, retrieved: {len(values)}")
            return False
        base_value1, base_value2 = values
        if base_value1 is None or base_value2 is None:
            # Deviation from C#: a NULL child throws a NullReferenceException there. NULL is false here.
            ctx.log_information(
                "qti-equal-rounded check: one of the values is NULL, so the result is NULL (false)."
            )
            return False
        if base_value1.base_type == "integer" or base_value1.base_type == "float":
            value1 = try_parse_float(base_value1.value)
            value2 = try_parse_float(base_value2.value)
            if value1 is not None and value2 is not None:
                if mode == "significantFigures":
                    return round_to_significant_digits(value1, figures) == round_to_significant_digits(
                        value2, figures
                    )
                # Deviation from C#: Math.Round throws for more than 15 decimals; here it just rounds.
                return round_to_decimals(value1, figures) == round_to_decimals(value2, figures)
            ctx.log_error(
                "value cannot be casted to numeric value in equalRounded operator: "
                f"{base_value1.value or ''}, {base_value2.value or ''}"
            )
        else:
            ctx.log_error("values other than float and int cannot be used in equalRounded operator.")
        return False

    def _get_rounding_mode(self) -> RoundingMode:
        rounding_mode = self.attributes.get("rounding-mode", "")
        return "decimalPlaces" if rounding_mode == "decimalPlaces" else "significantFigures"
