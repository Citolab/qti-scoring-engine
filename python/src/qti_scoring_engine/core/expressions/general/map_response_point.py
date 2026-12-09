from __future__ import annotations

from typing import TYPE_CHECKING

from ...model.shapes import is_inside_region
from ...model.types import BaseValue
from ...model.variables import float_to_base_value, to_candidate_values
from ...numbers import fround, js_max, js_min
from ..base import ValueExpressionBase

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext


class MapResponsePoint(ValueExpressionBase):
    """qti-map-response-point: the sum of the mapped values of the areas the points of a response
    fall in, within the bounds of the area mapping."""

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        identifier = self.get_attribute_value("identifier")
        response_declaration = ctx.response_declarations.get(identifier)
        response_variable = ctx.response_variables.get(identifier)
        if response_declaration is not None and response_variable is not None:
            values = to_candidate_values(response_variable)
            mapping = response_declaration.area_mapping
            if mapping is not None:
                # computed in C# float
                value = 0.0
                for candidate_value in values:
                    mapped_value = next(
                        (
                            m
                            for m in mapping.area_mappings
                            if is_inside_region(m.coords, candidate_value, m.shape, ctx)
                        ),
                        None,
                    )
                    value = fround(
                        value
                        + (mapped_value.mapped_value if mapped_value is not None else mapping.default_value)
                    )
                if mapping.lower_bound is not None:
                    value = js_max(mapping.lower_bound, value)
                if mapping.upper_bound is not None:
                    value = js_min(mapping.upper_bound, value)
                return float_to_base_value(value)
            ctx.log_error(f"mapResponse is mapped to responseDeclaration without mapping: {identifier}")
        else:
            ctx.log_error(
                f"Cannot find responseDeclaration with identifier: {identifier} in mapReponse function."
            )
        return float_to_base_value(0)
