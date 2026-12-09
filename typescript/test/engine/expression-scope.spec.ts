import { describe, expect, it } from 'vitest';
import {
  addCandidateResponse,
  engine,
  getBasicAssessmentResult,
  getScoreForItem,
  getScoreForTest,
  loggedTimes,
  parseXml,
  spyLogger,
  startOutcomeProcessing,
  type SpyLogger,
} from '../helpers.js';

/**
 * Expressions declare which processing they cannot be used in. That declaration is now
 * enforced when the expression tree is built, rather than being ignored until something
 * fails deeper in.
 */
describe('ExpressionScopeTests', () => {
  const ItemHeader = `<assessmentItem xmlns="http://www.imsglobal.org/xsd/imsqti_v2p2" identifier="ITM-SCOPE" title="t" timeDependent="false">
  <responseDeclaration identifier="RESPONSE" cardinality="single" baseType="string">
    <correctResponse><value>test</value></correctResponse>
  </responseDeclaration>
  <outcomeDeclaration identifier="SCORE" cardinality="single" baseType="float"><defaultValue><value>0</value></defaultValue></outcomeDeclaration>
  <responseProcessing>`;

  const ItemWithResponseProcessing = (rules: string): Document =>
    parseXml(`${ItemHeader}${rules}</responseProcessing></assessmentItem>`);

  const Score = (item: Document): { score: string | null; log: SpyLogger } => {
    const log = spyLogger();
    const result = getBasicAssessmentResult();
    addCandidateResponse(result, 'ITM-SCOPE', 'RESPONSE', 'test', 'string', 'single');
    const scored = engine.processResponses({
      assessmentItems: [item],
      assessmentResults: [result.document],
      logger: log,
    });
    return { score: getScoreForItem(scored[0]!, 'ITM-SCOPE', 'SCORE'), log };
  };

  const AssertLoggedError = (log: SpyLogger): void => {
    expect(loggedTimes(log.error)).toBeGreaterThanOrEqual(1);
  };

  it('ATestOnlyExpressionInsideResponseProcessingIsReportedNotThrown', () => {
    // qti-test-variables only works against an OutcomeProcessorContext; used here it
    // used to reach an unguarded cast and throw InvalidCastException.
    const item = ItemWithResponseProcessing(`
    <responseCondition><responseIf>
      <match><variable identifier="RESPONSE"/><correct identifier="RESPONSE"/></match>
      <setOutcomeValue identifier="SCORE"><testVariables variableIdentifier="SCORE"/></setOutcomeValue>
    </responseIf></responseCondition>`);

    const { score, log } = Score(item);

    expect(score).toBe('0');
    AssertLoggedError(log);
  });

  it('AnOutcomeOnlyRuleInsideResponseProcessingIsSkipped', () => {
    const item = ItemWithResponseProcessing(`
    <outcomeCondition><outcomeIf>
      <match><variable identifier="RESPONSE"/><correct identifier="RESPONSE"/></match>
      <setOutcomeValue identifier="SCORE"><baseValue baseType="float">1</baseValue></setOutcomeValue>
    </outcomeIf></outcomeCondition>`);

    const { score, log } = Score(item);

    expect(score).toBe('0');
    AssertLoggedError(log);
  });

  it('AnUnknownRuleIsSkippedRatherThanLeftInTheTreeAsNull', () => {
    // an unrecognised rule produced a null entry in the expression list, which then
    // threw NullReferenceException when the list was executed.
    const item = ItemWithResponseProcessing(`
    <someRuleThatDoesNotExist/>
    <responseCondition><responseIf>
      <match><variable identifier="RESPONSE"/><correct identifier="RESPONSE"/></match>
      <setOutcomeValue identifier="SCORE"><baseValue baseType="float">1</baseValue></setOutcomeValue>
    </responseIf></responseCondition>`);

    const { score, log } = Score(item);

    // the rules that are understood still run
    expect(score).toBe('1');
    AssertLoggedError(log);
  });

  it('TestVariablesStillWorksWhereItBelongs', () => {
    // the guard must not fire for the outcome processing this expression is meant for
    const assessmentResult = startOutcomeProcessing('Test_Toets_TestVariables', 'AssessmentResult_Correct');
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE')).toBe('2');
  });
});
