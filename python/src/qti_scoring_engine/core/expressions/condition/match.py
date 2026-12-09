from __future__ import annotations

from typing import TYPE_CHECKING

from ..base import ConditionExpressionBase
from ..helpers import compare_single_values

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext


class Match(ConditionExpressionBase):
    """
    qti-match: whether the first value matches the second. Containers match when they have the
    same members: in the same order for an ordered container, in any order for a multiple one.
    """

    def execute(self, ctx: ProcessingContext) -> bool:
        values = [expression.apply(ctx) for expression in self.expressions]
        if len(values) != 2:
            ctx.log_error("Unexpected number of childElements. Match should have 2 childs.")
            return False
        value_to_map = values[0]
        correct_value_info = values[1]
        if value_to_map is None:
            ctx.log_error("No value for first child of match element")
            return False
        if correct_value_info is None:
            # NULL, e.g. a container outcome that was never set: matches nothing
            return False
        if not correct_value_info.cardinality or correct_value_info.cardinality == "single":
            return compare_single_values(
                value_to_map.value, correct_value_info.value, correct_value_info.base_type, ctx
            )
        # if length is not equal, don't check, it's incorrect.
        length_to_map = len(value_to_map.values) if value_to_map.values is not None else None
        correct_length = len(correct_value_info.values) if correct_value_info.values is not None else None
        if length_to_map != correct_length:
            return False
        if value_to_map.values is None or correct_value_info.values is None:
            # Deviation from C#: two containers without values throw a NullReferenceException there.
            ctx.log_error("Match cannot compare containers without values.")
            return False
        values_to_be_mapped: list[str] = list(value_to_map.values)
        answer_index = 0
        for correct_answer in correct_value_info.values:
            if correct_value_info.cardinality == "ordered":
                current_value_to_map = (
                    values_to_be_mapped[answer_index] if answer_index < len(values_to_be_mapped) else None
                )
                if not compare_single_values(
                    correct_answer, current_value_to_map, correct_value_info.base_type, ctx
                ):
                    return False
            else:
                # sequence does not matter, find value somewhere in the array and remove when found.
                index = next(
                    (
                        i
                        for i, mv in enumerate(values_to_be_mapped)
                        if compare_single_values(correct_answer, mv, correct_value_info.base_type, ctx)
                    ),
                    -1,
                )
                if index == -1:
                    return False
                del values_to_be_mapped[index]
            answer_index += 1  # noqa: SIM113 - as the TypeScript
        return True  # if everything matches it's correct
