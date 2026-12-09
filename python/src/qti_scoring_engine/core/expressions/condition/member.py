from __future__ import annotations

from typing import TYPE_CHECKING

from ..base import ConditionExpressionBase
from ..helpers import value_is_member_of

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext


class Member(ConditionExpressionBase):
    """qti-member: whether the first value is one of the members of the container of the second."""

    def execute(self, ctx: ProcessingContext) -> bool:
        return value_is_member_of(self.expressions, ctx, self.attributes)
