from __future__ import annotations

from typing import TYPE_CHECKING, Any

from lxml import etree

from ..numbers import parse_float_strict
from ..xml import (
    Document,
    Element,
    attributes,
    descendants,
    find_elements_by_name,
    get_attribute_value,
    identifier,
    local_name,
    remove_x_data,
    root_element,
    text_value,
)
from .records import to_record_fields
from .types import is_container_cardinality, to_base_type, to_cardinality
from .variables import (
    InterpolationTableEntry,
    MatchTableEntry,
    OutcomeDeclaration,
    get_default_value_by_base_type,
)

if TYPE_CHECKING:
    from ..logger import EngineLogger

QTI3_NAMESPACE = "http://www.imsglobal.org/xsd/imsqtiasi_v3p0"


def _is_lower(c: str) -> bool:
    # char.IsLower: false for anything that is not a letter, digits included
    return c != c.upper() and c == c.lower()


def _is_upper(c: str) -> bool:
    return c != c.lower() and c == c.upper()


def to_kebab_case(source: str) -> str:
    """kebab-case as the C# engine writes it: assessmentItemRef becomes assessment-item-ref."""
    result = ""
    for i, c in enumerate(source):
        if _is_lower(c):
            result += c
        elif i == 0:
            result += c.lower()
        elif _is_lower(source[i - 1]):
            # current char is upper and the previous one is lower
            result += f"-{c.lower()}"
        elif i + 1 == len(source) or _is_upper(source[i + 1]):
            # current char is upper and the next one doesn't exist or is upper
            result += c.lower()
        else:
            # current char is upper and the next one is lower
            result += f"-{c.lower()}"
    return result


def _kebab_case_attributes(element: Element) -> None:
    for attribute in attributes(element):
        if attribute.is_namespace_declaration or attribute.namespace_uri:
            continue
        kebab_name = to_kebab_case(attribute.local_name)
        if kebab_name != attribute.local_name:
            # removed and added again, so it moves to the end as removeAttribute and
            # setAttribute do
            del element.attrib[attribute.name]
            element.set(kebab_name, attribute.value)


def upgrade_to_qti3(doc: Document) -> None:
    """
    Rewrites a 2.x document to the 3.0 tag and attribute spelling. Just converts what is needed
    to be able to process it; the result does not have to be a valid 3.0 package.

    lxml cannot change which namespace a prefix stands for, so the root element is built anew
    with the 3.0 namespace as its default (the TypeScript renames every element into it); the
    elements below it are then renamed in place, which is where lxml finds the new default.
    """
    old_root = root_element(doc)
    kept_prefixes = [prefix for prefix in old_root.nsmap if prefix is not None]
    # lxml takes None for the default namespace; its stubs only know str prefixes
    nsmap: Any = {prefix: old_root.nsmap[prefix] for prefix in kept_prefixes}
    nsmap[None] = QTI3_NAMESPACE
    new_root = etree.Element(f"{{{QTI3_NAMESPACE}}}qti-{to_kebab_case(local_name(old_root))}", nsmap=nsmap)
    for name, value in old_root.attrib.items():
        new_root.set(name, value)
    new_root.text = old_root.text
    before = list(old_root.itersiblings(preceding=True))
    after = list(old_root.itersiblings())
    for child in list(old_root):
        new_root.append(child)
    doc._setroot(new_root)
    # comments and processing instructions around the root element, in document order
    for node in reversed(before):
        new_root.addprevious(node)
    for node in reversed(after):
        new_root.addnext(node)
    _kebab_case_attributes(new_root)
    for element in descendants(new_root):
        element.tag = f"{{{QTI3_NAMESPACE}}}qti-{to_kebab_case(local_name(element))}"
        _kebab_case_attributes(element)
    # the old default namespace is not used any more
    etree.cleanup_namespaces(doc, keep_ns_prefixes=kept_prefixes)


class QtiDocument:
    """An item or a test: a QTI document, upgraded to the 3.0 spelling when it is 2.x."""

    def __init__(self, logger: EngineLogger, qti_document: Document) -> None:
        self.logger = logger
        self.identifier: str = identifier(root_element(qti_document))
        self.content: Document = qti_document
        if "qti-" not in local_name(root_element(self.content)):
            self.upgrade()

    def upgrade(self) -> None:
        upgrade_to_qti3(self.content)

    def get_outcome_declaration(self, outcome_declaration: Element) -> OutcomeDeclaration | None:
        base_type_string = get_attribute_value(outcome_declaration, "base-type")
        cardinality_string = get_attribute_value(outcome_declaration, "cardinality")
        outcome_identifier = identifier(outcome_declaration)
        if not base_type_string:
            self.log_warning("missing baseType, using default value")
        if not cardinality_string:
            self.log_warning("missing cardinality, using default value")
        if not outcome_identifier:
            self.log_error("missing identifier in outcomeDeclaration")
            return None
        outcome = OutcomeDeclaration(
            identifier=outcome_identifier,
            base_type=to_base_type(base_type_string, self.logger.warn),
            cardinality=to_cardinality(cardinality_string),
        )
        default_value_element = next(
            iter(find_elements_by_name(outcome_declaration, "qti-default-value")), None
        )
        default_value_elements = (
            find_elements_by_name(default_value_element, "qti-value")
            if default_value_element is not None
            else None
        )
        if outcome.cardinality == "record":
            # a record default holds one qti-value per field instead of a single value
            outcome.default_fields = (
                to_record_fields(default_value_elements, self.logger)
                if default_value_elements is not None
                else None
            )
        if is_container_cardinality(outcome.cardinality):
            # a container default holds one qti-value per member; there is no single value
            default_values = (
                [remove_x_data(text_value(v)) or "" for v in default_value_elements]
                if default_value_elements is not None
                else None
            )
            outcome.default_values = default_values if default_values else None
        default_value = default_value_elements[0] if default_value_elements else None
        if default_value is not None and outcome.cardinality == "single":
            outcome.default_value = text_value(default_value)
        elif outcome.cardinality == "single":
            outcome.default_value = get_default_value_by_base_type(outcome.base_type)
        interpolation_table = next(
            iter(find_elements_by_name(outcome_declaration, "qti-interpolation-table")), None
        )
        if interpolation_table is not None:

            def on_error(_message: str) -> None:
                self.logger.error("interpolation value could not be converted to a float")

            outcome.interpolation_table = [
                InterpolationTableEntry(
                    source_value=parse_float_strict(
                        get_attribute_value(table_entry, "source-value"), on_error
                    ),
                    target_value=parse_float_strict(
                        get_attribute_value(table_entry, "target-value"), on_error
                    ),
                )
                for table_entry in find_elements_by_name(interpolation_table, "qti-interpolation-table-entry")
            ]
        match_table = next(iter(find_elements_by_name(outcome_declaration, "qti-match-table")), None)
        if match_table is not None:
            outcome.match_table = [
                MatchTableEntry(
                    source_value=get_attribute_value(table_entry, "source-value"),
                    target_value=get_attribute_value(table_entry, "target-value"),
                )
                for table_entry in find_elements_by_name(match_table, "qti-match-table-entry")
            ]
        return outcome

    def log_information(self, message: str) -> None:
        self.logger.info(f"{self.identifier}: {message}")

    def log_warning(self, message: str) -> None:
        self.logger.warn(f"{self.identifier}: {message}")

    def log_error(self, message: str) -> None:
        self.logger.error(f"{self.identifier}: {message}")
