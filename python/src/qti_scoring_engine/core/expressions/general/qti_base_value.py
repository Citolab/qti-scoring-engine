from __future__ import annotations

from typing import TYPE_CHECKING

from ...model.types import BaseType, BaseValue, to_base_type
from ...xml import get_attribute_value, identifier, remove_x_data, text_value
from ..base import ExpressionFactory, ValueExpressionBase

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext
    from ...xml import Element


class QtiBaseValue(ValueExpressionBase):
    """qti-base-value: a literal value."""

    def __init__(self) -> None:
        super().__init__()
        self._base_type: BaseType = "string"
        self._value: str | None = None
        self._identifier: str | None = None

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        """
        Returns a new value on every call. The expression tree is built once per item and reused
        for every result, while callers (custom operators, the case-insensitive compare) write to
        the value they get. Handing out one shared value let one result's edit reach the others.
        """
        return BaseValue(base_type=self._base_type, value=self._value, identifier=self._identifier)

    def init(self, element: Element, factory: ExpressionFactory) -> None:
        self._base_type = to_base_type(get_attribute_value(element, "base-type"))
        self._value = remove_x_data(text_value(element))
        self._identifier = identifier(element)
