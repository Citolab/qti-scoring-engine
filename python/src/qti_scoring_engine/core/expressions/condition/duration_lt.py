from __future__ import annotations

from typing import TYPE_CHECKING

from ..base import ConditionExpressionBase
from ..helpers import get_durations

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext


class DurationLt(ConditionExpressionBase):
    """
    qti-duration-lt: whether the first duration is shorter than the second. A duration is a
    number of seconds, so it compares as a number.
    """

    def execute(self, ctx: ProcessingContext) -> bool:
        durations = get_durations(self.expressions, ctx, "qti-duration-lt")
        return durations is not None and durations[0] < durations[1]
