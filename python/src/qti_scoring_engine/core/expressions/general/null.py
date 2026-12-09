from __future__ import annotations

from typing import TYPE_CHECKING

from ..base import ValueExpressionBase

if TYPE_CHECKING:
    from ...model.types import BaseValue
    from ...processing.context import ProcessingContext


class Null(ValueExpressionBase):
    """qti-null: NULL."""

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        return None
