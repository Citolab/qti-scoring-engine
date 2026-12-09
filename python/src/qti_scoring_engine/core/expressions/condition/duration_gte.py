from __future__ import annotations

from typing import TYPE_CHECKING

from ..base import ConditionExpressionBase
from ..helpers import get_durations

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext


class DurationGte(ConditionExpressionBase):
    """qti-duration-gte: whether the first duration is at least as long as the second."""

    def execute(self, ctx: ProcessingContext) -> bool:
        durations = get_durations(self.expressions, ctx, "qti-duration-gte")
        return durations is not None and durations[0] >= durations[1]
