from __future__ import annotations

from typing import TYPE_CHECKING

from ..xml import Element, get_attribute_value, remove_x_data, text_value
from .types import BaseValue, to_base_type

if TYPE_CHECKING:
    from ..logger import EngineLogger


def to_record_fields(
    value_elements: list[Element], logger: EngineLogger | None = None
) -> dict[str, BaseValue] | None:
    """
    The fields of a record, read from the value elements that carry a field identifier. None
    when none of them does, so a variable that is not a record is untouched.
    """
    fields: dict[str, BaseValue] = {}
    for value_element in value_elements:
        field_identifier = get_attribute_value(value_element, "fieldIdentifier", "field-identifier")
        if not field_identifier:
            continue
        if field_identifier in fields:
            if logger is not None:
                logger.warn(f"Record has more than one field: {field_identifier}. Using the first.")
            continue
        fields[field_identifier] = BaseValue(
            identifier=field_identifier,
            base_type=to_base_type(
                get_attribute_value(value_element, "baseType", "base-type"),
                logger.warn if logger is not None else None,
            ),
            cardinality="single",
            value=remove_x_data(text_value(value_element)),
        )
    return None if len(fields) == 0 else fields
