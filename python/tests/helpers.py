"""
The test helpers of the C# suite (TestHelper.cs and Extensions.cs), ported by way of the
TypeScript test/helpers.ts. Names are the snake_case versions of the TypeScript ones, so the
specs can be carried across file by file.

Differences from the TypeScript helpers:

- there is one XML platform (lxml), so `platform` and `is_browser` are not here; `engine` is the
  engine module, whose functions take the place of the TypeScript engine's methods;
- `ReturnFalse.register()` and `ReturnTrue.register()` replace the static `init()`, which in
  Python would clash with the `init(element, factory)` every expression has;
- `get_default_response_processing_context_and_logger` returns a named tuple
  (`context`, `logger`) instead of an object.
"""

from __future__ import annotations

from datetime import UTC, datetime
from pathlib import Path
from typing import NamedTuple
from unittest.mock import Mock

from qti_scoring_engine.core import engine
from qti_scoring_engine.core.expressions.base import ConditionExpressionBase
from qti_scoring_engine.core.expressions.factory import DefaultExpressionFactory
from qti_scoring_engine.core.expressions.registry import condition_expressions
from qti_scoring_engine.core.logger import EngineLogger
from qti_scoring_engine.core.model.assessment_item import AssessmentItem
from qti_scoring_engine.core.model.assessment_result import AssessmentResult, ItemResult
from qti_scoring_engine.core.model.assessment_test import AssessmentTest, add_total_and_category_scores
from qti_scoring_engine.core.model.types import BaseType, Cardinality
from qti_scoring_engine.core.model.variables import (
    OutcomeDeclaration,
    OutcomeVariable,
    ResponseDeclaration,
    ResponseVariable,
    create_variable,
    outcome_variable_to_element,
    to_variable,
)
from qti_scoring_engine.core.numbers import float32_to_string, js_trim
from qti_scoring_engine.core.options import ResponseProcessingOptions
from qti_scoring_engine.core.processing.context import ProcessingContext
from qti_scoring_engine.core.processing.outcome_processor import OutcomeProcessorContext, process_outcomes
from qti_scoring_engine.core.processing.response_processor import ResponseProcessorContext
from qti_scoring_engine.core.xml import (
    Document,
    Element,
    ElementSpec,
    create_element,
    default_namespace,
    find_elements_by_element_and_attribute_value,
    find_elements_by_name,
    parse,
    remove_element,
    root_element,
    set_text_value,
    text_value,
)
from qti_scoring_engine.core.xml import serialize as _serialize

__all__ = [
    "ReturnFalse",
    "ReturnTrue",
    "SpyLogger",
    "add_candidate_response",
    "add_candidate_responses",
    "add_item_result",
    "add_variables_and_start_outcome_processing",
    "change_item_result",
    "change_response",
    "create_assessment_item",
    "create_assessment_test",
    "engine",
    "get_basic_assessment_result",
    "get_default_outcome_processing_context",
    "get_default_response_processing_context",
    "get_default_response_processing_context_and_logger",
    "get_document",
    "get_element_with_value",
    "get_expression_factory",
    "get_score_for_item",
    "get_score_for_test",
    "load_resource",
    "logged_times",
    "outcome_variable_to_element",
    "parse_element",
    "parse_xml",
    "remove_item_result",
    "serialize",
    "spy_logger",
    "start_outcome_processing",
    "to_outcome_variable",
    "to_response_variable",
]

# the fixtures folder at the root of the repository, shared with the C# and TypeScript tests
FIXTURES = Path(__file__).resolve().parents[2] / "fixtures"


def load_resource(path: str) -> str:
    """The text of a test resource, by its path below fixtures/: "2x/ResponseProcessing/1004.xml"."""
    relative = path.removeprefix("Resources/")
    file = FIXTURES / relative
    if not file.is_file():
        raise FileNotFoundError(f"Test resource not found: {path}")
    return file.read_text(encoding="utf-8")


def _drop_whitespace_nodes(element: Element) -> None:
    """
    Removes the text nodes that are only white space, as XDocument.Load and XDocument.Parse do
    without LoadOptions.PreserveWhitespace. In lxml these are the text and tails of elements.
    """
    for node in element.iter():
        if node.text is not None and isinstance(node.tag, str) and not js_trim(node.text):
            node.text = None
        if node.tail is not None and not js_trim(node.tail):
            node.tail = None


def _load_like_x_document(xml: str) -> Document:
    doc = parse(xml)
    _drop_whitespace_nodes(root_element(doc))
    return doc


def get_document(path: str) -> Document:
    """A test resource, parsed: XDocument.Load(File.OpenRead(...)) in the C# tests."""
    return _load_like_x_document(load_resource(path))


def parse_xml(xml: str) -> Document:
    """XDocument.Parse."""
    return _load_like_x_document(xml)


def parse_element(xml: str) -> Element:
    """XElement.Parse: the root element of a fragment."""
    return root_element(parse(xml))


def serialize(node: Document | Element) -> str:
    return _serialize(node)


class SpyLogger:
    """A logger to check what was logged: new Mock<ILogger>() in the C# tests."""

    def __init__(self) -> None:
        self.info = Mock()
        self.warn = Mock()
        self.error = Mock()


def spy_logger() -> SpyLogger:
    return SpyLogger()


def logged_times(method: Mock, part: str | None = None) -> int:
    """How many times a message containing `part` was logged by this method: mockLog.VerifyLog(...)."""
    return len([call for call in method.call_args_list if part is None or part in str(call.args[0])])


def get_expression_factory(logger: EngineLogger | None = None) -> DefaultExpressionFactory:
    return DefaultExpressionFactory(None, logger if logger is not None else spy_logger())


def get_basic_assessment_result(logger: EngineLogger | None = None) -> AssessmentResult:
    return AssessmentResult(
        logger if logger is not None else spy_logger(),
        parse_xml(
            '<assessmentResult xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" '
            'xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns="http://www.imsglobal.org/xsd/imsqti_result_v2p2">'
            '<context sourcedId="900001" /></assessmentResult>'
        ),
    )


class ContextAndLogger(NamedTuple):
    context: ResponseProcessorContext
    logger: SpyLogger


def get_default_response_processing_context_and_logger(
    assessment_item: AssessmentItem | None,
    options: ResponseProcessingOptions | None = None,
) -> ContextAndLogger:
    logger = spy_logger()
    assessment_result = get_basic_assessment_result()
    if assessment_item is not None:
        item_result = ItemResult(identifier=assessment_item.identifier)
        for outcome_declaration in assessment_item.outcome_declarations.values():
            item_result.outcome_variables[outcome_declaration.identifier] = to_variable(outcome_declaration)
        assessment_result.item_results[item_result.identifier] = item_result
    context = ResponseProcessorContext(logger, assessment_result, assessment_item, options)
    return ContextAndLogger(context, logger)


def get_default_response_processing_context(
    assessment_item: AssessmentItem | None,
) -> ResponseProcessorContext:
    return get_default_response_processing_context_and_logger(assessment_item).context


def get_default_outcome_processing_context(assessment_test: AssessmentTest) -> OutcomeProcessorContext:
    context = OutcomeProcessorContext(get_basic_assessment_result(), assessment_test, spy_logger())
    for outcome_declaration in assessment_test.outcome_declarations.values():
        outcome = create_variable(outcome_declaration)
        context.test_result.outcome_variables[outcome.identifier] = outcome
    return context


def create_assessment_item(
    outcomes: list[OutcomeDeclaration],
    response_declarations: list[ResponseDeclaration] | None = None,
    item_identifier: str = "ITM-12345",
) -> AssessmentItem:
    logger = spy_logger()
    doc = parse_xml(
        '<assessmentItem xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" '
        'xmlns:xsd="http://www.w3.org/2001/XMLSchema" '
        'xsi:schemaLocation="http://www.imsglobal.org/xsd/imsqti_v2p2 ../controlxsds/imsqti_v2p2p1.xsd" '
        f'title="test" identifier="{item_identifier}" label="32fyz6" timeDependent="false" '
        'xmlns="http://www.imsglobal.org/xsd/imsqti_v2p2">\n<responseProcessing>\n</responseProcessing>\n'
        "</assessmentItem>"
    )
    assessment_item = AssessmentItem(logger, doc, DefaultExpressionFactory(None, logger))
    assessment_item.outcome_declarations = {o.identifier: o for o in outcomes}
    assessment_item.response_declarations = {r.identifier: r for r in (response_declarations or [])}
    return assessment_item


def create_assessment_test(test_identifier: str, outcomes: list[OutcomeDeclaration]) -> AssessmentTest:
    logger = spy_logger()
    doc = parse_xml(
        f'<assessmentTest identifier="{test_identifier}">'
        "<outcomeProcessing></outcomeProcessing></assessmentTest>"
    )
    assessment_test = AssessmentTest(logger, doc, DefaultExpressionFactory(None, logger))
    assessment_test.outcome_declarations = {o.identifier: o for o in outcomes}
    return assessment_test


def start_outcome_processing(
    assessment_test_name: str,
    assessment_result_name: str,
    logger: SpyLogger | None = None,
    add_variables: bool = False,
) -> AssessmentResult:
    """Runs the outcome processing of a test in fixtures/2x/OutcomeProcessing on a result there."""
    logger = logger if logger is not None else spy_logger()
    assessment_doc = get_document(f"2x/OutcomeProcessing/{assessment_test_name}.xml")
    # add total and category scores if they are not in the test already
    if add_variables:
        add_total_and_category_scores(assessment_doc)
    assessment_test = AssessmentTest(logger, assessment_doc, DefaultExpressionFactory(None, logger))
    assessment_result = AssessmentResult(
        logger, get_document(f"2x/OutcomeProcessing/{assessment_result_name}.xml")
    )
    return process_outcomes(assessment_test, assessment_result, logger)


def add_variables_and_start_outcome_processing(
    assessment_test_name: str,
    assessment_result_name: str,
    logger: SpyLogger | None = None,
) -> AssessmentResult:
    return start_outcome_processing(assessment_test_name, assessment_result_name, logger, True)


class ReturnFalse(ConditionExpressionBase):
    """A rule that always answers false, registered as "returnFalse"."""

    @staticmethod
    def register() -> None:
        condition_expressions["returnFalse"] = ReturnFalse

    def execute(self, ctx: ProcessingContext) -> bool:
        return False


class ReturnTrue(ConditionExpressionBase):
    """A rule that always answers true, registered as "returnTrue"."""

    @staticmethod
    def register() -> None:
        condition_expressions["returnTrue"] = ReturnTrue

    def execute(self, ctx: ProcessingContext) -> bool:
        return True


# ---- Extensions.cs ----


def _document_of(result: AssessmentResult | Document) -> Document:
    return result.document if isinstance(result, AssessmentResult) else result


def _first(elements: list[Element]) -> Element | None:
    return elements[0] if elements else None


def get_score_for_item(
    assessment_result: AssessmentResult | Document,
    item_identifier: str,
    outcome_identifier: str,
) -> str | None:
    """The text of an outcome of an itemResult; None when there is none."""
    item_result = _first(
        find_elements_by_element_and_attribute_value(
            _document_of(assessment_result), "itemResult", "identifier", item_identifier
        )
    )
    outcome_variable = (
        _first(
            find_elements_by_element_and_attribute_value(
                item_result, "outcomeVariable", "identifier", outcome_identifier
            )
        )
        if item_result is not None
        else None
    )
    return text_value(outcome_variable) if outcome_variable is not None else None


def get_score_for_test(
    assessment_result: AssessmentResult | Document,
    test_identifier: str,
    outcome_identifier: str,
) -> str | None:
    """The text of an outcome of a testResult; None when there is none."""
    test_result = _first(
        find_elements_by_element_and_attribute_value(
            _document_of(assessment_result), "testResult", "identifier", test_identifier
        )
    )
    outcome_variable = (
        _first(
            find_elements_by_element_and_attribute_value(
                test_result, "outcomeVariable", "identifier", outcome_identifier
            )
        )
        if test_result is not None
        else None
    )
    return text_value(outcome_variable) if outcome_variable is not None else None


def change_response(
    assessment_result: AssessmentResult | Document,
    item_id: str,
    response_identifier: str,
    new_value: str,
) -> None:
    """Changes the first value of a response, in the document and, for an AssessmentResult, in its model."""
    item_result = _first(
        find_elements_by_element_and_attribute_value(
            _document_of(assessment_result), "itemResult", "identifier", item_id
        )
    )
    if item_result is None:
        return
    response_variable = _first(
        find_elements_by_element_and_attribute_value(
            item_result, "responseVariable", "identifier", response_identifier
        )
    )
    value = (
        _first(find_elements_by_name(response_variable, "value")) if response_variable is not None else None
    )
    if value is not None:
        set_text_value(value, new_value)
    if isinstance(assessment_result, AssessmentResult):
        result = assessment_result.item_results.get(item_id)
        variable = result.response_variables.get(response_identifier) if result is not None else None
        if variable is not None:
            variable.value = new_value


def remove_item_result(assessment_result: Document, item_id: str) -> None:
    item_result = _first(
        find_elements_by_element_and_attribute_value(assessment_result, "itemResult", "identifier", item_id)
    )
    if item_result is not None:
        remove_element(item_result)


def change_item_result(
    result: AssessmentResult,
    item_identifier: str,
    value: str,
    outcome_identifier: str = "SCORE",
) -> AssessmentResult:
    """Sets an outcome of an itemResult and writes the itemResult again."""
    item_result = result.item_results.get(item_identifier)
    if item_result is not None:
        current_outcome = item_result.outcome_variables.get(outcome_identifier)
        if current_outcome is not None:
            current_outcome.value = value
        current_item_result = _first(
            find_elements_by_element_and_attribute_value(
                result.document, "itemResult", "identifier", item_identifier
            )
        )
        if current_item_result is not None:
            remove_element(current_item_result)
        result.root.append(_item_result_to_element(result, item_result))
    return result


def _item_result_to_element(result: AssessmentResult, item_result: ItemResult) -> Element:
    """
    The itemResult element of the C# ItemResult.ToElement(): identifier, sessionStatus and
    datestamp only.
    """
    return create_element(
        ElementSpec(
            name="itemResult",
            attributes={
                "identifier": item_result.identifier,
                "sessionStatus": "final",
                "datestamp": datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%S"),
            },
        ),
        default_namespace(result.document),
    )


def get_element_with_value(result: bool, value: str, identifier: str) -> Element:
    """A qti-response-if (or else-if/else) whose condition is `result`, setting `identifier` to `value`."""
    gte1 = 1 if result else 0
    return parse_element(
        f'<qti-response-if><qti-gte><qti-base-value base-type="float">{gte1}</qti-base-value>'
        '<qti-base-value base-type="float">1</qti-base-value></qti-gte>'
        f'<qti-set-outcome-value identifier="{identifier}"><qti-base-value base-type="string">{value}'
        "</qti-base-value></qti-set-outcome-value></qti-response-if>"
    )


def to_response_variable(value: str, identifier: str = "RESPONSE") -> ResponseVariable:
    return ResponseVariable(identifier=identifier, base_type="float", cardinality="single", value=value)


def to_outcome_variable(value: float, identifier: str = "SCORE") -> OutcomeVariable:
    return OutcomeVariable(
        identifier=identifier, base_type="float", cardinality="single", value=float32_to_string(value)
    )


def add_item_result(assessment_result: AssessmentResult, item_identifier: str) -> AssessmentResult:
    if item_identifier not in assessment_result.item_results:
        assessment_result.item_results[item_identifier] = ItemResult(identifier=item_identifier)
    return assessment_result


def add_candidate_response(
    assessment_result: AssessmentResult,
    item_identifier: str,
    response_identifier: str,
    value: str,
    base_type: BaseType,
    cardinality: Cardinality,
) -> AssessmentResult:
    return add_candidate_responses(
        assessment_result, item_identifier, response_identifier, [value], base_type, cardinality
    )


def add_candidate_responses(
    assessment_result: AssessmentResult,
    item_identifier: str,
    response_identifier: str,
    values: list[str],
    base_type: BaseType,
    cardinality: Cardinality,
) -> AssessmentResult:
    add_item_result(assessment_result, item_identifier)
    item_result = assessment_result.item_results[item_identifier]
    existing = item_result.response_variables.get(response_identifier)
    if existing is None:
        item_result.response_variables[response_identifier] = (
            ResponseVariable(
                base_type=base_type,
                cardinality=cardinality,
                identifier=response_identifier,
                value=values[0] if values else None,
            )
            if cardinality == "single"
            else ResponseVariable(
                base_type=base_type, cardinality=cardinality, identifier=response_identifier, values=values
            )
        )
    elif len(values) == 1:
        existing.value = values[0]
    else:
        existing.values = values
    doc = assessment_result.document
    namespace = default_namespace(doc)
    old_element = _first(
        find_elements_by_element_and_attribute_value(doc, "itemResult", "identifier", item_identifier)
    )
    if old_element is not None:
        remove_element(old_element)
    item_result_element = _item_result_to_element(assessment_result, item_result)
    response_variable = create_element(
        ElementSpec(
            name="responseVariable",
            attributes={"identifier": response_identifier, "cardinality": cardinality, "baseType": base_type},
            children=[
                ElementSpec(
                    name="candidateResponse",
                    children=[ElementSpec(name="value", text=value) for value in values],
                )
            ],
        ),
        namespace,
    )
    item_result_element.append(response_variable)
    assessment_result.root.append(item_result_element)
    # this replaces the element the itemResult was pointing at, so re-register it
    item_result.source_element = item_result_element
    return assessment_result
