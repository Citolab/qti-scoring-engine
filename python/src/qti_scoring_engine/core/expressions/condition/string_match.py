from __future__ import annotations

from typing import TYPE_CHECKING

from ..base import ConditionExpressionBase
from ..helpers import compare_single_values, try_parse_bool

if TYPE_CHECKING:
    from ...model.types import BaseValue
    from ...processing.context import ProcessingContext


def _value(base_value: BaseValue | None, case_sensitive: bool) -> str | None:
    value = base_value.value if base_value is not None else None
    return value if case_sensitive or value is None else value.lower()


class StringMatch(ConditionExpressionBase):
    """qti-string-match: whether two strings are equal, case-sensitive unless the attribute says otherwise."""

    def execute(self, ctx: ProcessingContext) -> bool:
        if len(self.expressions) != 2:
            ctx.log_error(f"Unexpected number of childElements: {len(self.expressions)}, expected: 2")
            return False
        parsed = try_parse_bool(self.get_attribute_value("case-sensitive"))
        case_sensitive = parsed if parsed is not None else True
        values = [expression.apply(ctx) for expression in self.expressions]
        # Deviation from C#: a NULL child is not case-folded there but throws; here it stays NULL.
        value1 = _value(values[0], case_sensitive)
        value2 = _value(values[1], case_sensitive)
        return compare_single_values(value1, value2, "string", ctx)
