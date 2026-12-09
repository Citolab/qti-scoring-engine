from __future__ import annotations

from typing import TYPE_CHECKING

from ..base import ConditionExpressionBase
from ..helpers import compare_single_values

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext


class Equal(ConditionExpressionBase):
    """qti-equal: whether two values are numerically equal; only the exact tolerance mode is supported."""

    def execute(self, ctx: ProcessingContext) -> bool:
        # todo toleranceMode mode, couldn't find any example of absolute or relative.
        tolerance_mode = self.get_attribute_value("tolerance-mode")
        if tolerance_mode and tolerance_mode != "exact":
            ctx.log_error(f"Unsupported tolerance-mode: {tolerance_mode}")
            return False
        if len(self.expressions) == 2:
            value1 = self.expressions[0].apply(ctx)
            value2 = self.expressions[1].apply(ctx)
            return compare_single_values(
                value1.value if value1 is not None else None,
                value2.value if value2 is not None else None,
                "float",
                ctx,
            )
        ctx.log_error(f"Unexpected number of childElements: {len(self.expressions)}")
        return False
