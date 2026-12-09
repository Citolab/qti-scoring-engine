from __future__ import annotations

from typing import TYPE_CHECKING

from ...model.variables import to_value_list
from ..base import ConditionExpressionBase
from ..helpers import compare_single_values

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext


class Contains(ConditionExpressionBase):
    """
    qti-contains: whether the container of the first child contains the one of the second.
    For an ordered container that means the values in the same order, for a multiple one it
    means every value is found, each matching a different member.
    """

    def execute(self, ctx: ProcessingContext) -> bool:
        if len(self.expressions) != 2:
            ctx.log_error(f"qti-contains should have two child expressions, found: {len(self.expressions)}")
            return False
        container = self.expressions[0].apply(ctx)
        look_for = self.expressions[1].apply(ctx)
        if container is None or look_for is None:
            return False
        values = to_value_list(container) or []
        values_to_find = to_value_list(look_for) or []
        if len(values_to_find) == 0:
            return False
        base_type = look_for.base_type
        if container.cardinality == "ordered" and len(values_to_find) > 1:
            start = 0
            while start + len(values_to_find) <= len(values):
                matches_from_here = True
                for i, value_to_find in enumerate(values_to_find):
                    if not compare_single_values(values[start + i], value_to_find, base_type, ctx):
                        matches_from_here = False
                        break
                if matches_from_here:
                    return True
                start += 1
            return False
        remaining = list(values)
        for value_to_find in values_to_find:
            index = next(
                (
                    i
                    for i, value in enumerate(remaining)
                    if compare_single_values(value, value_to_find, base_type, ctx)
                ),
                -1,
            )
            if index == -1:
                return False
            del remaining[index]
        return True
