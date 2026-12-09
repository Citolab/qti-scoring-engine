import { describe, expect, it } from 'vitest';
import { AssessmentItem } from '../../src/core/model/assessment-item.js';
import type { AssessmentResult } from '../../src/core/model/assessment-result.js';
import { processResponses } from '../../src/core/processing/response-processor.js';
import {
  elements,
  findElementsByElementAndAttributeValue,
  findElementsByName,
  getAttributeValue,
  identifier,
  localName,
  textValue,
} from '../../src/core/xml.js';
import {
  addCandidateResponse,
  engine,
  getBasicAssessmentResult,
  getExpressionFactory,
  getScoreForItem,
  parseXml,
  spyLogger,
} from '../helpers.js';

/**
 * Outcomes of multiple and ordered cardinality: written by qti-set-outcome-value, read back
 * with qti-variable, persisted as one value element per member and read again on a rescore.
 */
describe('ContainerOutcomeTests', () => {
  const ItemIdentifier = 'ITM-CONTAINER';
  const TestIdentifier = 'TST-CONTAINER';

  const Item = (declarations: string, responseProcessing: string): string =>
    `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${ItemIdentifier}" title="test">
                <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
                    <qti-correct-response><qti-value>A</qti-value></qti-correct-response>
                </qti-response-declaration>
                <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float">
                    <qti-default-value><qti-value>0</qti-value></qti-default-value>
                </qti-outcome-declaration>
                ${declarations}
                <qti-response-processing>${responseProcessing}</qti-response-processing>
            </qti-assessment-item>`;

  const FeedbackMultiple = `<qti-outcome-declaration identifier="FEEDBACK" cardinality="multiple" base-type="identifier"/>`;

  const SetFeedback = (expression: string): string =>
    `<qti-set-outcome-value identifier="FEEDBACK">${expression}</qti-set-outcome-value>`;

  /**
   * Adds a value to FEEDBACK when the condition is true, the way an author builds it up.
   */
  const AppendFeedbackWhen = (condition: string, value: string, container = 'qti-multiple'): string =>
    `<qti-response-condition>
                    <qti-response-if>
                        ${condition}
                        ${SetFeedback(`<${container}><qti-variable identifier="FEEDBACK"/><qti-base-value base-type="identifier">${value}</qti-base-value></${container}>`)}
                    </qti-response-if>
                </qti-response-condition>`;

  const ScoreWhen = (condition: string): string =>
    `<qti-response-condition>
                    <qti-response-if>
                        ${condition}
                        <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
                    </qti-response-if>
                </qti-response-condition>`;

  const IsCorrect = `<qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>`;
  const IsIncorrect = `<qti-not>${IsCorrect}</qti-not>`;
  const Always = `<qti-base-value base-type="boolean">true</qti-base-value>`;

  const Process = (itemXml: string, assessmentResult: AssessmentResult): AssessmentResult => {
    const logger = spyLogger();
    const assessmentItem = new AssessmentItem(logger, parseXml(itemXml), getExpressionFactory());
    return processResponses(assessmentItem, assessmentResult, logger);
  };

  const ResultWithResponse = (response = 'A'): AssessmentResult =>
    addCandidateResponse(getBasicAssessmentResult(), ItemIdentifier, 'RESPONSE', response, 'identifier', 'single');

  const ScoreWithEngine = (itemXml: string, assessmentResult: Document): Document => {
    const scored = engine.processResponses({
      assessmentItems: [parseXml(itemXml)],
      assessmentResults: [assessmentResult],
      logger: spyLogger(),
    });
    return scored[0]!;
  };

  const documentOf = (result: AssessmentResult | Document): Document =>
    'itemResults' in result ? result.document : result;

  const OutcomeElement = (
    result: AssessmentResult | Document,
    resultElementName: string,
    resultIdentifier: string,
    outcomeIdentifier: string,
  ): Element | undefined => {
    const resultElement = findElementsByElementAndAttributeValue(
      documentOf(result),
      resultElementName,
      'identifier',
      resultIdentifier,
    )[0];
    return resultElement
      ? findElementsByElementAndAttributeValue(resultElement, 'outcomeVariable', 'identifier', outcomeIdentifier)[0]
      : undefined;
  };

  const ItemOutcome = (result: AssessmentResult | Document, outcomeIdentifier: string): Element | undefined =>
    OutcomeElement(result, 'itemResult', ItemIdentifier, outcomeIdentifier);

  const Values = (outcomeVariable: Element | undefined): string[] =>
    elements(outcomeVariable!)
      .filter((e) => localName(e) === 'value')
      .map((e) => textValue(e));

  it('Regression_Setting_A_Multiple_Outcome_Does_Not_Throw', () => {
    // 1.4.0 threw a NullReferenceException in SetOutcomeValue: a container has no single Value.
    const itemXml = Item(
      FeedbackMultiple,
      SetFeedback(`<qti-multiple>
                    <qti-base-value base-type="identifier">correct</qti-base-value>
                </qti-multiple>`) + AppendFeedbackWhen(Always, 'well_done'),
    );

    const scored = ScoreWithEngine(itemXml, ResultWithResponse().document);

    const feedback = ItemOutcome(scored, 'FEEDBACK');
    expect(getAttributeValue(feedback!, 'cardinality')).toBe('multiple');
    expect(getAttributeValue(feedback!, 'baseType')).toBe('identifier');
    expect(Values(feedback)).toEqual(['correct', 'well_done']);
  });

  it('A_Multiple_Outcome_Is_Built_From_Scratch', () => {
    const itemXml = Item(
      FeedbackMultiple,
      SetFeedback(`<qti-multiple>
                    <qti-base-value base-type="identifier">correct</qti-base-value>
                    <qti-base-value base-type="identifier">first_try</qti-base-value>
                </qti-multiple>`),
    );

    const result = Process(itemXml, ResultWithResponse());

    expect(Values(ItemOutcome(result, 'FEEDBACK'))).toEqual(['correct', 'first_try']);
  });

  it('A_Single_Value_Written_To_A_Multiple_Outcome_Is_A_Container_Of_One', () => {
    const itemXml = Item(FeedbackMultiple, SetFeedback(`<qti-base-value base-type="identifier">correct</qti-base-value>`));

    const result = Process(itemXml, ResultWithResponse());

    expect(Values(ItemOutcome(result, 'FEEDBACK'))).toEqual(['correct']);
  });

  it.each([
    ['A', ['always', 'correct']],
    ['B', ['always', 'incorrect']],
  ])('A_Multiple_Outcome_Is_Appended_To_Across_Conditions(%s, %j)', (response, expected) => {
    const itemXml = Item(
      FeedbackMultiple,
      AppendFeedbackWhen(Always, 'always') + AppendFeedbackWhen(IsCorrect, 'correct') + AppendFeedbackWhen(IsIncorrect, 'incorrect'),
    );

    const result = Process(itemXml, ResultWithResponse(response));

    expect(Values(ItemOutcome(result, 'FEEDBACK'))).toEqual(expected);
  });

  it('An_Ordered_Outcome_Keeps_The_Order_It_Was_Built_In', () => {
    const declarations = `<qti-outcome-declaration identifier="FEEDBACK" cardinality="ordered" base-type="identifier"/>`;
    const itemXml = Item(
      declarations,
      AppendFeedbackWhen(Always, 'zeta', 'qti-ordered') +
        AppendFeedbackWhen(Always, 'alpha', 'qti-ordered') +
        AppendFeedbackWhen(Always, 'mu', 'qti-ordered') +
        ScoreWhen(`<qti-match>
                    <qti-index n="2"><qti-variable identifier="FEEDBACK"/></qti-index>
                    <qti-base-value base-type="identifier">alpha</qti-base-value>
                </qti-match>`),
    );

    const result = Process(itemXml, ResultWithResponse());

    const feedback = ItemOutcome(result, 'FEEDBACK');
    expect(getAttributeValue(feedback!, 'cardinality')).toBe('ordered');
    expect(Values(feedback)).toEqual(['zeta', 'alpha', 'mu']);
    expect(getScoreForItem(result, ItemIdentifier, 'SCORE')).toBe('1');
  });

  it('Null_Empties_A_Multiple_Outcome', () => {
    const itemXml = Item(
      FeedbackMultiple,
      AppendFeedbackWhen(Always, 'correct') +
        SetFeedback('<qti-null/>') +
        ScoreWhen(`<qti-is-null><qti-variable identifier="FEEDBACK"/></qti-is-null>`),
    );

    const result = Process(itemXml, ResultWithResponse());

    const feedback = ItemOutcome(result, 'FEEDBACK');
    expect(feedback).toBeDefined();
    expect(Values(feedback)).toHaveLength(0);
    expect(getScoreForItem(result, ItemIdentifier, 'SCORE')).toBe('1');
  });

  it('A_Multiple_Outcome_That_Is_Never_Set_Is_Null', () => {
    // only read, never written: it starts at its (missing) default, which is NULL
    const itemXml = Item(
      FeedbackMultiple,
      ScoreWhen(`<qti-and>
                    <qti-is-null><qti-variable identifier="FEEDBACK"/></qti-is-null>
                    <qti-not><qti-member><qti-base-value base-type="identifier">correct</qti-base-value><qti-variable identifier="FEEDBACK"/></qti-member></qti-not>
                    <qti-not><qti-contains><qti-variable identifier="FEEDBACK"/><qti-multiple><qti-base-value base-type="identifier">correct</qti-base-value></qti-multiple></qti-contains></qti-not>
                    <qti-not><qti-match><qti-multiple><qti-base-value base-type="identifier">correct</qti-base-value></qti-multiple><qti-variable identifier="FEEDBACK"/></qti-match></qti-not>
                </qti-and>`),
    );

    const result = Process(itemXml, ResultWithResponse());

    expect(getScoreForItem(result, ItemIdentifier, 'SCORE')).toBe('1');
  });

  it('A_Multiple_Outcome_Starts_At_Its_Declared_Default', () => {
    const declarations = `<qti-outcome-declaration identifier="FEEDBACK" cardinality="multiple" base-type="identifier">
                    <qti-default-value>
                        <qti-value>seen</qti-value>
                        <qti-value>answered</qti-value>
                    </qti-default-value>
                </qti-outcome-declaration>`;
    const itemXml = Item(
      declarations,
      AppendFeedbackWhen(IsCorrect, 'correct') +
        ScoreWhen(`<qti-equal tolerance-mode="exact">
                    <qti-container-size><qti-default identifier="FEEDBACK"/></qti-container-size>
                    <qti-base-value base-type="integer">2</qti-base-value>
                </qti-equal>`),
    );

    const result = Process(itemXml, ResultWithResponse());

    expect(Values(ItemOutcome(result, 'FEEDBACK'))).toEqual(['seen', 'answered', 'correct']);
    expect(getScoreForItem(result, ItemIdentifier, 'SCORE')).toBe('1');
  });

  it.each([
    [`<qti-member><qti-base-value base-type="identifier">correct</qti-base-value><qti-variable identifier="FEEDBACK"/></qti-member>`],
    [
      `<qti-contains><qti-variable identifier="FEEDBACK"/><qti-multiple><qti-base-value base-type="identifier">well_done</qti-base-value><qti-base-value base-type="identifier">correct</qti-base-value></qti-multiple></qti-contains>`,
    ],
    [
      `<qti-match><qti-variable identifier="FEEDBACK"/><qti-multiple><qti-base-value base-type="identifier">well_done</qti-base-value><qti-base-value base-type="identifier">correct</qti-base-value></qti-multiple></qti-match>`,
    ],
    [
      `<qti-equal tolerance-mode="exact"><qti-container-size><qti-variable identifier="FEEDBACK"/></qti-container-size><qti-base-value base-type="integer">2</qti-base-value></qti-equal>`,
    ],
  ])('Container_Operators_Read_A_Multiple_Outcome(%s)', (condition) => {
    const itemXml = Item(
      FeedbackMultiple,
      AppendFeedbackWhen(IsCorrect, 'correct') + AppendFeedbackWhen(Always, 'well_done') + ScoreWhen(condition),
    );

    const result = Process(itemXml, ResultWithResponse());

    expect(getScoreForItem(result, ItemIdentifier, 'SCORE')).toBe('1');
  });

  it('A_Multiple_Outcome_RoundTrips_Through_The_Result_And_A_Rescore', () => {
    // TAGS is in the result but not written by the response processing, so it must be
    // read from the result and survive the rescore as it is.
    const declarations =
      FeedbackMultiple + `<qti-outcome-declaration identifier="TAGS" cardinality="multiple" base-type="identifier"/>`;
    const itemXml = Item(
      declarations,
      AppendFeedbackWhen(IsCorrect, 'correct') +
        AppendFeedbackWhen(Always, 'well_done') +
        ScoreWhen(
          `<qti-member><qti-base-value base-type="identifier">reviewed</qti-base-value><qti-variable identifier="TAGS"/></qti-member>`,
        ),
    );
    const assessmentResult = parseXml(`
                <assessmentResult xmlns="http://www.imsglobal.org/xsd/imsqti_result_v2p2">
                    <context sourcedId="900001"/>
                    <itemResult identifier="${ItemIdentifier}" datestamp="2026-10-09T10:00:00" sessionStatus="final">
                        <responseVariable identifier="RESPONSE" cardinality="single" baseType="identifier">
                            <candidateResponse><value>A</value></candidateResponse>
                        </responseVariable>
                        <outcomeVariable identifier="TAGS" cardinality="multiple" baseType="identifier">
                            <value>flagged</value>
                            <value>reviewed</value>
                        </outcomeVariable>
                    </itemResult>
                </assessmentResult>`.trim());

    const scored = ScoreWithEngine(itemXml, assessmentResult);
    const rescored = ScoreWithEngine(itemXml, scored);

    for (const result of [scored, rescored]) {
      const feedback = findElementsByName(result, 'outcomeVariable').filter((o) => identifier(o) === 'FEEDBACK');
      expect(feedback).toHaveLength(1);
      expect(Values(feedback[0])).toEqual(['correct', 'well_done']);
      expect(Values(ItemOutcome(result, 'TAGS'))).toEqual(['flagged', 'reviewed']);
      expect(getScoreForItem(result, ItemIdentifier, 'SCORE')).toBe('1');
    }
  });

  it('Outcome_Processing_Reads_And_Writes_Container_Outcomes', () => {
    const itemXml = Item(FeedbackMultiple, AppendFeedbackWhen(IsCorrect, 'correct'));
    const testXml = `<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${TestIdentifier}" title="test">
                    <qti-outcome-declaration identifier="TEST_FEEDBACK" cardinality="multiple" base-type="identifier"/>
                    <qti-outcome-declaration identifier="ALL_CORRECT" cardinality="single" base-type="float">
                        <qti-default-value><qti-value>0</qti-value></qti-default-value>
                    </qti-outcome-declaration>
                    <qti-test-part identifier="P1" navigation-mode="linear" submission-mode="individual">
                        <qti-assessment-section identifier="S1" title="s" visible="true">
                            <qti-assessment-item-ref identifier="${ItemIdentifier}" href="item.xml"/>
                        </qti-assessment-section>
                    </qti-test-part>
                    <qti-outcome-processing>
                        <qti-set-outcome-value identifier="TEST_FEEDBACK">
                            <qti-multiple>
                                <qti-variable identifier="${ItemIdentifier}.FEEDBACK"/>
                                <qti-base-value base-type="identifier">finished</qti-base-value>
                            </qti-multiple>
                        </qti-set-outcome-value>
                        <qti-outcome-condition>
                            <qti-outcome-if>
                                <qti-member>
                                    <qti-base-value base-type="identifier">correct</qti-base-value>
                                    <qti-variable identifier="${ItemIdentifier}.FEEDBACK"/>
                                </qti-member>
                                <qti-set-outcome-value identifier="ALL_CORRECT"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
                            </qti-outcome-if>
                        </qti-outcome-condition>
                    </qti-outcome-processing>
                </qti-assessment-test>`;
    const assessmentResult = ResultWithResponse().document;

    const scored = engine.processResponsesAndOutcomes({
      assessmentItems: [parseXml(itemXml)],
      assessmentTest: parseXml(testXml),
      assessmentResults: [assessmentResult],
      logger: spyLogger(),
    })[0]!;

    expect(Values(OutcomeElement(scored, 'testResult', TestIdentifier, 'TEST_FEEDBACK'))).toEqual(['correct', 'finished']);
    expect(textValue(OutcomeElement(scored, 'testResult', TestIdentifier, 'ALL_CORRECT')!)).toBe('1');
  });
});
