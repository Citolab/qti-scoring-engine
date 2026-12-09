from __future__ import annotations

from typing import TYPE_CHECKING

from ...model.types import BaseValue
from ...model.variables import to_value_list
from ..base import ValueExpressionBase
from ..helpers import compare_single_values

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext


class Delete(ValueExpressionBase):
    """
    qti-delete: the container of the second child without any occurrence of the single value of
    the first.
    """

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        if len(self.expressions) != 2:
            ctx.log_error(f"qti-delete should have two child expressions, found: {len(self.expressions)}")
            return None
        value_to_delete = self.expressions[0].apply(ctx)
        container = self.expressions[1].apply(ctx)
        if value_to_delete is None or value_to_delete.value is None or container is None:
            return None
        to_delete = value_to_delete.value
        values = [
            value
            for value in (to_value_list(container) or [])
            if not compare_single_values(value, to_delete, container.base_type, ctx)
        ]
        return BaseValue(
            identifier=container.identifier,
            base_type=container.base_type,
            cardinality=container.cardinality if container.cardinality is not None else "multiple",
            values=values,
        )
