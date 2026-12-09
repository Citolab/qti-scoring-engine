from __future__ import annotations

from typing import TYPE_CHECKING

from ...model.shapes import is_inside_region
from ...model.types import to_shape
from ...model.variables import to_value_list
from ..base import ConditionExpressionBase

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext


class Inside(ConditionExpressionBase):
    """
    qti-inside: whether a point lies in the area given by the shape and coords attributes.
    A container of points is true when any of them is inside.
    """

    def execute(self, ctx: ProcessingContext) -> bool:
        if len(self.expressions) != 1:
            ctx.log_error(
                f"qti-inside should have exactly one child expression, found: {len(self.expressions)}"
            )
            return False
        coords = self.get_attribute_value("coords")
        shape = to_shape(self.get_attribute_value("shape"))
        base_value = self.expressions[0].apply(ctx)
        points = to_value_list(base_value)
        if not points:
            return False
        return any(is_inside_region(coords, point, shape, ctx) for point in points)
