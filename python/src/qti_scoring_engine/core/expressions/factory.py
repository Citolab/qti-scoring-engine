from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING

from ..xml import Element, find_parent_element, local_name
from .base import ConditionExpression, ExpressionBase, ValueExpression
from .registry import built_in_custom_operators, condition_expressions, value_expressions

if TYPE_CHECKING:
    from ..logger import EngineLogger
    from ..model.types import CustomOperator, ProcessingType


def get_processing_type(element: Element) -> ProcessingType:
    """
    Which processing an element sits in, read from its ancestors - the same test
    VariableProcessing uses to pick its implementation.
    """
    return (
        "outcomeProcessing"
        if find_parent_element(element, "qti-outcome-processing") is not None
        else "responseProcessing"
    )


class DefaultExpressionFactory:
    def __init__(
        self,
        added_custom_operators: Mapping[str, CustomOperator] | None,
        logger: EngineLogger,
    ) -> None:
        """
        Each factory gets its own registry of custom operators: the built-in ones overlaid with
        the caller's, so operators passed to one call never leak into another.
        """
        self._logger = logger
        self._custom_operators: dict[str, CustomOperator] = dict(built_in_custom_operators)
        for key, custom_operator in (added_custom_operators or {}).items():
            # an added operator overrides a built-in one with the same key
            self._custom_operators[key] = custom_operator

    def _is_supported_in(self, expression: ExpressionBase, element: Element) -> bool:
        """Expressions declare the processing they do not work in; there they are skipped, with an error."""
        processing_type = get_processing_type(element)
        if processing_type in expression.unsupported_processing_types:
            self._logger.error(f"{local_name(element)} is not supported in {processing_type} and is skipped.")
            return False
        return True

    def get_condition_expression(
        self, element: Element, log_error_if_not_found: bool
    ) -> ConditionExpression | None:
        name = local_name(element)
        expression_class = condition_expressions.get(name)
        if expression_class is None:
            if log_error_if_not_found:
                self._logger.error(f"Cannot find condition expression with key: {name}")
            return None
        expression = expression_class()
        if not self._is_supported_in(expression, element):
            return None
        self._logger.info(f"Setting up {name}")
        expression.init(element, self)
        return expression

    def get_value_expression(self, element: Element, log_error_if_not_found: bool) -> ValueExpression | None:
        name = local_name(element)
        expression_class = value_expressions.get(name)
        if expression_class is None:
            if log_error_if_not_found:
                self._logger.error(f"Cannot find value expression with key: {name}")
            return None
        expression = expression_class()
        if not self._is_supported_in(expression, element):
            return None
        self._logger.info(f"Setting up {name}")
        expression.init(element, self)
        return expression

    def get_custom_operator(self, definition: str) -> CustomOperator | None:
        custom_operator = self._custom_operators.get(definition)
        if custom_operator is not None:
            return custom_operator
        self._logger.error(f"Cannot find customOperator with key: {definition}")
        return None
