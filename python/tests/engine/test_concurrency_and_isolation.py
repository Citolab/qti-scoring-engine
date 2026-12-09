"""
Ported from typescript/test/engine/concurrency-and-isolation.spec.ts.

The AssessmentItem/AssessmentTest and the expression tree built from them are shared by
every result being scored. These cover that one result's processing cannot change what
another result scores.

The C# engine could also score in parallel (ProcessParallel). Neither the TypeScript nor the
Python engine has such an option: as in the TypeScript, the parallel tests are ported as
sequential ones (plain calls, no threads) that check the same results and the same isolation.
The TypeScript creates a separate engine per run where it checks that custom operators do not
leak; Python has no engine object, so those are separate calls of the engine functions.
"""

from __future__ import annotations

from helpers import (
    FIXTURES,
    add_candidate_response,
    engine,
    get_basic_assessment_result,
    get_document,
    get_score_for_item,
    load_resource,
    logged_times,
    parse_xml,
    remove_item_result,
    serialize,
    spy_logger,
)
from qti_scoring_engine.core.model.assessment_result import AssessmentResult
from qti_scoring_engine.core.model.types import BaseValue, CustomOperator
from qti_scoring_engine.core.xml import (
    Document,
    find_element_by_name,
    find_elements_by_name,
    get_attribute_value,
    identifier,
    root_element,
)

PACKAGE_FOLDER = "2x/QTI-Packages/RW"
EXPECTED_SCORES = ["1", "1", "1", "1"]

# The item files of the package, as the C# test lists the folder: sorted by name.
ITEM_FILES = sorted(path.name for path in (FIXTURES / PACKAGE_FOLDER / "Items").glob("*.xml"))


def _items() -> list[Document]:
    return [get_document(f"{PACKAGE_FOLDER}/Items/{file}") for file in ITEM_FILES]


def _results(count: int) -> list[Document]:
    """One result document per candidate, each tagged with its own sourcedId."""
    source = load_resource(f"{PACKAGE_FOLDER}/AssessmentResults/result1.xml")
    docs: list[Document] = []
    for i in range(count):
        doc = parse_xml(source)
        context = find_element_by_name(doc, "context")
        assert context is not None
        context.set("sourcedId", f"candidate-{i:03d}")
        docs.append(doc)
    return docs


def _scores_of(result: Document, items: list[Document]) -> list[str | None]:
    return [get_score_for_item(result, identifier(root_element(item)), "SCORE") for item in items]


def _sourced_id_of(result: Document) -> str:
    context = find_element_by_name(result, "context")
    assert context is not None
    return get_attribute_value(context, "sourcedId")


def test_parallel_processing_keeps_the_order_it_was_given() -> None:
    items = _items()
    results = _results(50)
    expected_order = [_sourced_id_of(result) for result in results]

    # no ProcessParallel in Python: the order of a (sequential) run is checked instead
    scored = engine.process_responses(items, results, logger=spy_logger())

    assert [_sourced_id_of(result) for result in scored] == expected_order


def test_parallel_processing_scores_the_same_as_serial() -> None:
    logger = spy_logger()

    # no ProcessParallel in Python: two separate runs over fresh documents must score the same
    serial = engine.process_responses(_items(), _results(50), logger=logger)
    parallel = engine.process_responses(_items(), _results(50), logger=logger)

    items = _items()
    assert len(parallel) == len(serial)
    for i in range(len(serial)):
        assert _scores_of(serial[i], items) == EXPECTED_SCORES
        assert _scores_of(parallel[i], items) == _scores_of(serial[i], items)


def test_every_result_is_scored_independently_of_the_ones_before_it() -> None:
    # the expression tree is reused across results; a value cached or mutated inside it
    # would show up as the later results drifting away from the first.
    items = _items()
    scored = engine.process_responses(items, _results(25), logger=spy_logger())

    for result in scored:
        assert _scores_of(result, items) == EXPECTED_SCORES


def _never_matches(values: list[BaseValue | None]) -> BaseValue | None:
    """Replaces whatever it is registered for with a value that will never match."""
    value = values[0] if values else None
    if value is not None:
        value.value = "this-will-never-match"
    return value


NEVER_MATCHES: CustomOperator = _never_matches


def test_custom_operators_do_not_leak_into_another_engine() -> None:
    logger = spy_logger()
    item = get_document("2x/ResponseProcessing/CustomOperators.xml")

    def with_response() -> AssessmentResult:
        result = get_basic_assessment_result()
        add_candidate_response(result, "ITM-1", "RESPONSE", "tést", "string", "single")
        return result

    # call A overrides a built-in operator so its answer is wrong on purpose
    overridden = engine.process_responses(
        [parse_xml(serialize(item))],
        [with_response().document],
        logger=logger,
        custom_operators={"depcp:ToAscii": NEVER_MATCHES},
    )
    assert get_score_for_item(overridden[0], "ITM-1", "SCORE") == "0"

    # call B registers nothing, so it must still see the built-in operator
    built_in = engine.process_responses(
        [parse_xml(serialize(item))],
        [with_response().document],
        logger=logger,
    )
    assert get_score_for_item(built_in[0], "ITM-1", "SCORE") == "1"


def test_only_items_the_candidate_answered_are_processed() -> None:
    # Response processing is driven from the result's itemResults rather than from the
    # full item list; an item with no itemResult must still be left completely alone.
    items = _items()
    answered = identifier(root_element(items[0]))
    skipped = identifier(root_element(items[1]))

    results = _results(1)
    assert len(results) == 1
    result = results[0]
    remove_item_result(result, skipped)

    scored = engine.process_responses(items, [result], logger=spy_logger())

    assert get_score_for_item(scored[0], answered, "SCORE") == "1"
    assert get_score_for_item(scored[0], skipped, "SCORE") is None
    # and no empty itemResult was invented for it
    assert any(identifier(e) == skipped for e in find_elements_by_name(scored[0], "itemResult")) is False


def test_duplicate_item_identifiers_are_reported_and_the_first_is_used() -> None:
    items = _items()
    duplicated = [*items, parse_xml(serialize(items[0]))]
    log = spy_logger()

    scored = engine.process_responses(duplicated, _results(1), logger=log)

    assert _scores_of(scored[0], items) == EXPECTED_SCORES
    assert logged_times(log.warn) >= 1


# Sets an outcome that has no outcomeDeclaration. ResetOutcomes then has to add the
# declaration, which is the write that used to land in the shared AssessmentItem.
ITEM_SETTING_AN_UNDECLARED_OUTCOME = """<assessmentItem xmlns="http://www.imsglobal.org/xsd/imsqti_v2p2" identifier="ITM-RACE" title="race" timeDependent="false">
  <responseDeclaration identifier="RESPONSE" cardinality="single" baseType="string">
    <correctResponse><value>test</value></correctResponse>
  </responseDeclaration>
  <outcomeDeclaration identifier="SCORE" cardinality="single" baseType="float">
    <defaultValue><value>0</value></defaultValue>
  </outcomeDeclaration>
  <responseProcessing>
    <responseCondition>
      <responseIf>
        <match><variable identifier="RESPONSE"/><correct identifier="RESPONSE"/></match>
        <setOutcomeValue identifier="SCORE"><baseValue baseType="float">1</baseValue></setOutcomeValue>
        <setOutcomeValue identifier="UNDECLARED"><baseValue baseType="float">7</baseValue></setOutcomeValue>
      </responseIf>
    </responseCondition>
  </responseProcessing>
</assessmentItem>"""  # noqa: E501


def test_an_undeclared_outcome_is_added_per_result_not_to_the_shared_item() -> None:
    # The AssessmentItem is built once and shared by every result. Adding the missing
    # declaration to it changed it for the results after the first.
    # (C# ran this with ProcessParallel = true; the Python engine runs it sequentially.)
    results: list[Document] = []
    for _ in range(200):
        result = get_basic_assessment_result()
        add_candidate_response(result, "ITM-RACE", "RESPONSE", "test", "string", "single")
        results.append(result.document)

    scored = engine.process_responses(
        [parse_xml(ITEM_SETTING_AN_UNDECLARED_OUTCOME)],
        results,
        logger=spy_logger(),
    )

    for result_doc in scored:
        assert get_score_for_item(result_doc, "ITM-RACE", "SCORE") == "1"
        assert get_score_for_item(result_doc, "ITM-RACE", "UNDECLARED") == "7"


def test_custom_operators_passed_on_a_later_call_are_not_ignored() -> None:
    logger = spy_logger()
    item = get_document("2x/ResponseProcessing/CustomOperators.xml")

    def run(operators: dict[str, CustomOperator]) -> list[Document]:
        result = get_basic_assessment_result()
        add_candidate_response(result, "ITM-1", "RESPONSE", "tést", "string", "single")
        return engine.process_responses(
            [parse_xml(serialize(item))],
            [result.document],
            logger=logger,
            custom_operators=operators,
        )

    # the same engine (module), first without an override and then with one
    assert get_score_for_item(run({})[0], "ITM-1", "SCORE") == "1"
    assert get_score_for_item(run({"depcp:ToAscii": NEVER_MATCHES})[0], "ITM-1", "SCORE") == "0"
