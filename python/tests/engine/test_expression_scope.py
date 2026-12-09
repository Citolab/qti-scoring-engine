"""
Ported from typescript/test/engine/expression-scope.spec.ts.

Expressions declare which processing they cannot be used in. That declaration is now
enforced when the expression tree is built, rather than being ignored until something
fails deeper in.
"""

from __future__ import annotations

from helpers import (
    SpyLogger,
    add_candidate_response,
    engine,
    get_basic_assessment_result,
    get_score_for_item,
    get_score_for_test,
    logged_times,
    parse_xml,
    spy_logger,
    start_outcome_processing,
)
from qti_scoring_engine.core.xml import Document

ITEM_HEADER = """<assessmentItem xmlns="http://www.imsglobal.org/xsd/imsqti_v2p2" identifier="ITM-SCOPE" title="t" timeDependent="false">
  <responseDeclaration identifier="RESPONSE" cardinality="single" baseType="string">
    <correctResponse><value>test</value></correctResponse>
  </responseDeclaration>
  <outcomeDeclaration identifier="SCORE" cardinality="single" baseType="float"><defaultValue><value>0</value></defaultValue></outcomeDeclaration>
  <responseProcessing>"""  # noqa: E501


def _item_with_response_processing(rules: str) -> Document:
    return parse_xml(f"{ITEM_HEADER}{rules}</responseProcessing></assessmentItem>")


def _score(item: Document) -> tuple[str | None, SpyLogger]:
    log = spy_logger()
    result = get_basic_assessment_result()
    add_candidate_response(result, "ITM-SCOPE", "RESPONSE", "test", "string", "single")
    scored = engine.process_responses(
        [item],
        [result.document],
        logger=log,
    )
    return get_score_for_item(scored[0], "ITM-SCOPE", "SCORE"), log


def _assert_logged_error(log: SpyLogger) -> None:
    assert logged_times(log.error) >= 1


def test_a_test_only_expression_inside_response_processing_is_reported_not_thrown() -> None:
    # qti-test-variables only works against an OutcomeProcessorContext; used here it
    # used to reach an unguarded cast and throw InvalidCastException.
    item = _item_with_response_processing("""
    <responseCondition><responseIf>
      <match><variable identifier="RESPONSE"/><correct identifier="RESPONSE"/></match>
      <setOutcomeValue identifier="SCORE"><testVariables variableIdentifier="SCORE"/></setOutcomeValue>
    </responseIf></responseCondition>""")

    score, log = _score(item)

    assert score == "0"
    _assert_logged_error(log)


def test_an_outcome_only_rule_inside_response_processing_is_skipped() -> None:
    item = _item_with_response_processing("""
    <outcomeCondition><outcomeIf>
      <match><variable identifier="RESPONSE"/><correct identifier="RESPONSE"/></match>
      <setOutcomeValue identifier="SCORE"><baseValue baseType="float">1</baseValue></setOutcomeValue>
    </outcomeIf></outcomeCondition>""")

    score, log = _score(item)

    assert score == "0"
    _assert_logged_error(log)


def test_an_unknown_rule_is_skipped_rather_than_left_in_the_tree_as_null() -> None:
    # an unrecognised rule produced a null entry in the expression list, which then
    # threw NullReferenceException when the list was executed.
    item = _item_with_response_processing("""
    <someRuleThatDoesNotExist/>
    <responseCondition><responseIf>
      <match><variable identifier="RESPONSE"/><correct identifier="RESPONSE"/></match>
      <setOutcomeValue identifier="SCORE"><baseValue baseType="float">1</baseValue></setOutcomeValue>
    </responseIf></responseCondition>""")

    score, log = _score(item)

    # the rules that are understood still run
    assert score == "1"
    _assert_logged_error(log)


def test_test_variables_still_works_where_it_belongs() -> None:
    # the guard must not fire for the outcome processing this expression is meant for
    assessment_result = start_outcome_processing("Test_Toets_TestVariables", "AssessmentResult_Correct")
    assert get_score_for_test(assessment_result, "TST-Test_toets", "SCORE") == "2"
