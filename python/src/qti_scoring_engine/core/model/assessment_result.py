from __future__ import annotations

from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import TYPE_CHECKING, Literal

from ..numbers import js_trim
from ..xml import (
    Document,
    Element,
    ElementSpec,
    clone_document,
    create_element,
    default_namespace,
    find_element_by_name,
    find_elements_by_element_and_attribute_value,
    find_elements_by_name,
    get_attribute_value,
    identifier,
    remove_x_data,
    replace_with,
    root_element,
    text_value,
)
from .records import to_record_fields
from .types import to_base_type, to_cardinality
from .variables import (
    OutcomeVariable,
    ResponseVariable,
    outcome_value_to_string,
    outcome_variable_to_element,
    to_variable,
)

if TYPE_CHECKING:
    from ..logger import EngineLogger
    from ..processing.context import ProcessingContext


@dataclass
class QtiResult:
    """An itemResult or a testResult."""

    identifier: str
    response_variables: dict[str, ResponseVariable] = field(default_factory=dict)
    outcome_variables: dict[str, OutcomeVariable] = field(default_factory=dict)
    source_element: Element | None = None
    """
    The element this result was read from, kept so writing an outcome back does not have to
    rescan the whole assessmentResult document to find it again.
    """


ItemResult = QtiResult
TestResult = QtiResult


def _datestamp() -> str:
    """UTC now, as DateTime.UtcNow.ToString("s"): 2026-12-09T13:20:36."""
    return datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%S")


def _result_element(name: Literal["itemResult", "testResult"], result_identifier: str) -> ElementSpec:
    return ElementSpec(
        name=name,
        attributes={
            "identifier": result_identifier or "",
            "sessionStatus": "final",
            "datestamp": _datestamp(),
        },
    )


def _js_str(value: str | None) -> str:
    """A value in a message, as a JavaScript template literal writes it."""
    return "null" if value is None else value


class AssessmentResult:
    """
    An assessmentResult being scored. It works on a copy: the document handed in is never
    changed. `document` is the copy, with the outcomes the engine wrote.
    """

    def __init__(self, logger: EngineLogger, assessment_result: Document) -> None:
        self._logger = logger
        self.document: Document = clone_document(assessment_result)
        self.test_results: dict[str, TestResult] = {}
        self.item_results: dict[str, ItemResult] = {}
        context = find_element_by_name(self.document, "context")
        self.sourced_id: str | None = (
            get_attribute_value(context, "sourcedId") if context is not None else None
        )
        self.init_item_results()
        self.init_test_results()

    @property
    def root(self) -> Element:
        return root_element(self.document)

    @property
    def _namespace(self) -> str | None:
        return default_namespace(self.document)

    def init_item_results(self) -> None:
        self.item_results = self._read_results("itemResult")

    def init_test_results(self) -> None:
        self.test_results = self._read_results("testResult")

    def _read_results(self, name: str) -> dict[str, QtiResult]:
        results: dict[str, QtiResult] = {}
        for element in find_elements_by_name(self.root, name):
            result = self._get_result(element)
            if result.identifier in results:
                self._logger.warn(
                    f"{_js_str(self.sourced_id)}: more than one {name} has identifier: {result.identifier}. "
                    "Using the first."
                )
                continue
            results[result.identifier] = result
        return results

    def add_item_result(self, item_identifier: str) -> None:
        element = create_element(_result_element("itemResult", item_identifier), self._namespace)
        self.item_results[item_identifier] = QtiResult(identifier=item_identifier, source_element=element)
        self.root.append(element)

    def add_test_result(self, test_identifier: str) -> None:
        element = create_element(_result_element("testResult", test_identifier), self._namespace)
        self.test_results[test_identifier] = QtiResult(identifier=test_identifier, source_element=element)
        self.root.append(element)

    def _get_result_element(self, result: QtiResult, name: str) -> Element | None:
        """
        The element of a result. Results built by a caller rather than read from the document have
        none yet, so it is looked up once and then kept.
        """
        if result.source_element is None:
            found = find_elements_by_element_and_attribute_value(
                self.document, name, "identifier", result.identifier
            )
            result.source_element = found[0] if found else None
        return result.source_element

    def _outcome_element(self, outcome: OutcomeVariable) -> Element:
        return create_element(outcome_variable_to_element(outcome), self._namespace)

    def persist_item_result_outcome(
        self, item_identifier: str, outcome_identifier: str, ctx: ProcessingContext
    ) -> None:
        # add an itemResult if there is no result yet.
        if item_identifier not in self.item_results:
            self.add_item_result(item_identifier)
        item_result = self.item_results[item_identifier]
        item_result_element = self._get_result_element(item_result, "itemResult")
        outcome = item_result.outcome_variables.get(outcome_identifier)
        if outcome is None:
            # there is no outcome for this variable: add one
            outcome_declaration = ctx.outcome_declarations.get(outcome_identifier)
            if outcome_declaration is None:
                self._logger.error(
                    f"{_js_str(self.sourced_id)}: cannot find outcome declaration: {outcome_identifier} "
                    "to write"
                )
                return
            new_outcome_variable = to_variable(outcome_declaration)
            if outcome_declaration.cardinality == "single":
                default_value = outcome_value_to_string(outcome_declaration.default_value)
                new_outcome_variable.value = "0" if not js_trim(default_value or "") else default_value
            item_result.outcome_variables[outcome_identifier] = new_outcome_variable
            if item_result_element is not None:
                item_result_element.append(self._outcome_element(new_outcome_variable))
            return
        found = (
            find_elements_by_element_and_attribute_value(
                item_result_element, "outcomeVariable", "identifier", outcome.identifier
            )
            if item_result_element is not None
            else []
        )
        outcome_variable_element = found[0] if found else None
        if outcome_variable_element is None:
            if item_result_element is not None:
                item_result_element.append(self._outcome_element(outcome))
        elif get_attribute_value(outcome_variable_element, "external-scored") == "human":
            # leave human scored outcomes alone
            pass
        else:
            replace_with(outcome_variable_element, self._outcome_element(outcome))

    def persist_test_result_outcome(self, test_identifier: str, outcome_identifier: str) -> None:
        test_result = self.test_results.get(test_identifier)
        outcome = test_result.outcome_variables.get(outcome_identifier) if test_result is not None else None
        if test_result is None or outcome is None:
            self._logger.error(
                f"{_js_str(self.sourced_id)}: - Cannot find testresult: {test_identifier} outcome: "
                f"{outcome_identifier} "
            )
            return
        test_result_element = self._get_result_element(test_result, "testResult")
        if test_result_element is None:
            self._logger.error(
                f"{_js_str(self.sourced_id)}: - testResult: {test_identifier} has no element to write "
                "outcome: "
                f"{outcome_identifier} to."
            )
            return
        found = find_elements_by_element_and_attribute_value(
            test_result_element, "outcomeVariable", "identifier", outcome.identifier
        )
        if found:
            replace_with(found[0], self._outcome_element(outcome))
        else:
            test_result_element.append(self._outcome_element(outcome))

    def _get_result(self, element: Element) -> QtiResult:
        warn = self._logger.warn
        outcome_variables: dict[str, OutcomeVariable] = {}
        for outcome_variable in find_elements_by_name(element, "outcomeVariable"):
            cardinality = to_cardinality(get_attribute_value(outcome_variable, "cardinality"))
            is_record = cardinality == "record"
            is_container = cardinality == "multiple" or cardinality == "ordered"
            value_elements = find_elements_by_name(outcome_variable, "value")
            variable = OutcomeVariable(
                identifier=identifier(outcome_variable),
                base_type=to_base_type(get_attribute_value(outcome_variable, "baseType"), warn),
                cardinality=cardinality,
                fields=to_record_fields(value_elements, self._logger) if is_record else None,
                # a container has one value element per member
                values=[remove_x_data(text_value(v)) or "" for v in value_elements] if is_container else None,
                value=(
                    None
                    if is_record or is_container
                    else (remove_x_data(text_value(value_elements[0])) if value_elements else None)
                ),
            )
            if variable.identifier not in outcome_variables:
                outcome_variables[variable.identifier] = variable
        response_variables: dict[str, ResponseVariable] = {}
        for response_variable in find_elements_by_name(element, "responseVariable"):
            value_elements = find_elements_by_name(response_variable, "value")
            values = [remove_x_data(text_value(v)) or "" for v in value_elements]
            cardinality = to_cardinality(get_attribute_value(response_variable, "cardinality"))
            is_record = cardinality == "record"
            response = ResponseVariable(
                identifier=identifier(response_variable),
                base_type=to_base_type(get_attribute_value(response_variable, "baseType"), warn),
                cardinality=cardinality,
                fields=to_record_fields(value_elements, self._logger) if is_record else None,
                value=None if is_record else "&".join(values),
                values=None if is_record else values,
            )
            if response.identifier not in response_variables:
                response_variables[response.identifier] = response
        return QtiResult(
            identifier=identifier(element),
            source_element=element,
            outcome_variables=outcome_variables,
            response_variables=response_variables,
        )
