from __future__ import annotations

from typing import TYPE_CHECKING, Protocol, TypeVar

from ..expressions.helpers import try_parse_bool
from ..expressions.templates import templates
from ..numbers import js_trim, try_parse_float
from ..xml import (
    Document,
    Element,
    create_element,
    default_namespace,
    elements,
    find_element_by_name,
    find_elements_by_name,
    get_attribute_value,
    identifier,
    remove_element,
    remove_x_data,
    root_element,
    text_value,
)
from .qti_document import QtiDocument
from .records import to_record_fields
from .types import to_base_type, to_cardinality, to_shape
from .variables import (
    AreaMapEntry,
    AreaMapping,
    MapEntry,
    Mapping,
    OutcomeDeclaration,
    ResponseDeclaration,
)

if TYPE_CHECKING:
    from ..expressions.base import ConditionExpression, ExpressionFactory
    from ..logger import EngineLogger

BUILT_IN_COMPLETION_STATUS = "completionStatus"


class _Identified(Protocol):
    @property
    def identifier(self) -> str: ...


T = TypeVar("T", bound=_Identified)


def _template_name(template: str) -> str:
    """The name of a response processing template, from its URI: match_correct from .../match_correct.xml."""
    file_name = js_trim(template.split("/")[-1])
    dot = file_name.rfind(".")
    return file_name[:dot] if dot > 0 else file_name


class AssessmentItem(QtiDocument):
    def __init__(
        self, logger: EngineLogger, assessment_item: Document, expression_factory: ExpressionFactory
    ) -> None:
        super().__init__(logger, assessment_item)
        self.expressions: list[ConditionExpression] = []
        response_processing = find_element_by_name(self.content, "qti-response-processing")
        template = (
            get_attribute_value(response_processing, "template") if response_processing is not None else ""
        )
        if response_processing is not None and js_trim(template):
            spec = templates.get(_template_name(template))
            if spec is not None:
                root = root_element(self.content)
                root.append(create_element(spec, default_namespace(self.content)))
                remove_element(response_processing)
            response_processing = find_element_by_name(self.content, "qti-response-processing")

        self.outcome_declarations: dict[str, OutcomeDeclaration] = self._to_map(
            [
                self.get_outcome_declaration(element)
                for element in find_elements_by_name(self.content, "qti-outcome-declaration")
            ],
            "outcome declaration",
        )
        self.response_declarations: dict[str, ResponseDeclaration] = self._to_map(
            [
                self._get_response_declaration(element)
                for element in find_elements_by_name(self.content, "qti-response-declaration")
            ],
            "response declaration",
        )

        # adaptive="true": the outcomes keep their values from one attempt to the next, and the
        # response processing ends the item by setting completionStatus to completed.
        self.adaptive: bool = (
            js_trim(get_attribute_value(root_element(self.content), "adaptive")).lower() == "true"
        )
        # completionStatus is a built-in outcome: not declared in the item, but the response
        # processing of an adaptive item sets it. Without a declaration it would be added as a float.
        if self.adaptive and BUILT_IN_COMPLETION_STATUS not in self.outcome_declarations:
            self.outcome_declarations[BUILT_IN_COMPLETION_STATUS] = OutcomeDeclaration(
                identifier=BUILT_IN_COMPLETION_STATUS,
                base_type="identifier",
                cardinality="single",
                default_value="unknown",
            )

        # outcomes in the itemResult that are not in the item are left unchanged.
        # outcomes that are declared, present in the itemResult and not used in response processing
        # are left unchanged.
        # outcomes that are declared, not present in the itemResult and not used in response
        # processing get their default.
        # outcomes that are declared and used in response processing are recalculated.
        # adaptive items: these start from their value in the itemResult (the previous attempt)
        # instead of the default; see ResponseProcessorContext.
        set_outcomes = (
            [
                identifier(element)
                for element in find_elements_by_name(response_processing, "qti-set-outcome-value")
            ]
            if response_processing is not None
            else []
        )
        lookups = (
            [
                identifier(element)
                for element in find_elements_by_name(response_processing, "qti-lookup-outcome-value")
            ]
            if response_processing is not None
            else []
        )
        # a dict as an ordered set: the outcomes are written in this order
        self.calculated_outcomes: dict[str, None] = dict.fromkeys([*set_outcomes, *lookups])

        response_processing_element = find_element_by_name(self.content, "qti-response-processing")
        if response_processing_element is not None:
            for child in elements(response_processing_element):
                # an unknown or unsupported rule comes back None; it is already logged
                expression = expression_factory.get_condition_expression(child, True)
                if expression is not None:
                    self.expressions.append(expression)
        else:
            logger.info("No responseProcessing found")

    def _to_map(self, declarations: list[T | None], kind: str) -> dict[str, T]:
        """
        Declarations by identifier. One without an identifier is already logged and left out; of
        two with the same identifier the first is used (the C# engine throws on it).
        """
        result: dict[str, T] = {}
        for declaration in declarations:
            if declaration is None:
                continue
            if declaration.identifier in result:
                self.log_warning(
                    f"More than one {kind} has identifier: {declaration.identifier}. Using the first."
                )
                continue
            result[declaration.identifier] = declaration
        return result

    def _get_response_declaration(self, element: Element) -> ResponseDeclaration | None:
        base_type_string = get_attribute_value(element, "base-type")
        cardinality_string = get_attribute_value(element, "cardinality")
        response_identifier = identifier(element)
        # a record has no base-type of its own: each field carries one.
        if not base_type_string and cardinality_string != "record":
            self.logger.warn("missing baseType, using default value")
        if not cardinality_string:
            self.logger.warn("missing cardinality, using default value")
        if not response_identifier:
            self.logger.error("missing identifier in responseDeclaration")
            return None
        response_declaration = ResponseDeclaration(
            identifier=response_identifier,
            base_type=to_base_type(base_type_string, self.logger.warn),
            cardinality=to_cardinality(cardinality_string),
        )
        correct_response = next(iter(find_elements_by_name(element, "qti-correct-response")), None)
        response_declaration.correct_response_interpretation = (
            get_attribute_value(correct_response, "interpretation") if correct_response is not None else None
        )
        correct_values = (
            [remove_x_data(text_value(v)) or "" for v in find_elements_by_name(correct_response, "qti-value")]
            if correct_response is not None
            else None
        )
        if response_declaration.cardinality == "single":
            response_declaration.correct_response = correct_values[0] if correct_values else None
        response_declaration.correct_responses = (
            correct_values  # WORKAROUND TO SUPPORT INVALID RESPONSE DECLARATION
        )

        default_value_element = next(iter(find_elements_by_name(element, "qti-default-value")), None)
        default_value_elements = (
            find_elements_by_name(default_value_element, "qti-value")
            if default_value_element is not None
            else None
        )
        if response_declaration.cardinality == "record":
            response_declaration.default_fields = (
                to_record_fields(default_value_elements, self.logger)
                if default_value_elements is not None
                else None
            )
        else:
            response_declaration.default_values = (
                [remove_x_data(text_value(v)) or "" for v in default_value_elements]
                if default_value_elements is not None
                else None
            )

        mapping_element = next(iter(find_elements_by_name(element, "qti-mapping")), None)
        if mapping_element is not None:
            default_value, lower_bound, upper_bound = self._read_bounds(mapping_element)
            mapping = Mapping(default_value=default_value, lower_bound=lower_bound, upper_bound=upper_bound)
            for map_entry_element in find_elements_by_name(mapping_element, "qti-map-entry"):
                mapped_value = try_parse_float(get_attribute_value(map_entry_element, "mapped-value"))
                if mapped_value is None:
                    self.logger.error(
                        f"Cannot convert map-value: {get_attribute_value(map_entry_element, 'map-value')} "
                        "to a float"
                    )
                    continue
                case_sensitive_value = get_attribute_value(map_entry_element, "case-sensitive")
                parsed_case_sensitive = try_parse_bool(case_sensitive_value)
                entry = MapEntry(
                    map_key=get_attribute_value(map_entry_element, "map-key"),
                    mapped_value=mapped_value,
                    case_sensitive=(
                        (parsed_case_sensitive if parsed_case_sensitive is not None else False)
                        if js_trim(case_sensitive_value)
                        else False
                    ),
                )
                mapping.map_entries.append(entry)
            response_declaration.mapping = mapping

        area_mapping_element = next(iter(find_elements_by_name(element, "qti-area-mapping")), None)
        if area_mapping_element is not None:
            default_value, lower_bound, upper_bound = self._read_bounds(area_mapping_element)
            area_mapping = AreaMapping(
                default_value=default_value, lower_bound=lower_bound, upper_bound=upper_bound
            )
            for map_entry_element in find_elements_by_name(area_mapping_element, "qti-area-map-entry"):
                mapped_value = try_parse_float(get_attribute_value(map_entry_element, "mapped-value"))
                if mapped_value is None:
                    self.logger.error(
                        "Cannot convert area-map-entry: "
                        f"{get_attribute_value(map_entry_element, 'map-value')} to a float"
                    )
                    continue
                area_mapping.area_mappings.append(
                    AreaMapEntry(
                        mapped_value=mapped_value,
                        coords=get_attribute_value(map_entry_element, "coords"),
                        shape=to_shape(get_attribute_value(map_entry_element, "shape")),
                    )
                )
            response_declaration.area_mapping = area_mapping
        return response_declaration

    def _read_bounds(self, element: Element) -> tuple[float, float | None, float | None]:
        """default-value, lower-bound and upper-bound of a mapping or an area mapping."""
        default_value = 0.0
        lower_bound: float | None = None
        upper_bound: float | None = None
        default_value_string = get_attribute_value(element, "default-value")
        lower_bound_string = get_attribute_value(element, "lower-bound")
        upper_bound_string = get_attribute_value(element, "upper-bound")
        if js_trim(default_value_string):
            parsed = try_parse_float(default_value_string)
            if parsed is None:
                self.logger.error(f"Cannot convert defaul-value: ${default_value_string} to a float")
            else:
                default_value = parsed
        if js_trim(lower_bound_string):
            lower_bound = try_parse_float(lower_bound_string)
            if lower_bound is None:
                self.logger.error(f"Cannot convert lowerbound: ${lower_bound_string} to a float")
        if js_trim(upper_bound_string):
            upper_bound = try_parse_float(upper_bound_string)
            if upper_bound is None:
                self.logger.error(f"Cannot convert upperbound: ${upper_bound_string} to a float")
        return default_value, lower_bound, upper_bound
