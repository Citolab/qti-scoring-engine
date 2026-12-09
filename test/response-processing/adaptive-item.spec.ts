import { describe, expect, it } from 'vitest';
import { AssessmentItem } from '../../src/core/model/assessment-item.js';
import { AssessmentResult } from '../../src/core/model/assessment-result.js';
import { processResponses } from '../../src/core/processing/response-processor.js';
import {
  createElement,
  descendants,
  elements,
  getAttributeValue,
  localName,
  removeElement,
  rootElement,
  type ElementSpec,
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
 * Adaptive items (adaptive="true"): the outcomes keep their values from one attempt to the next. A delivery
 * system scores attempt by attempt and passes the itemResult of the previous attempt - its outcomeVariables -
 * with the responses of the new one.
 */
describe('AdaptiveItemTests', () => {
  const ItemIdentifier = 'ITM-ADAPTIVE';
  const ResultNs = 'http://www.imsglobal.org/xsd/imsqti_result_v2p2';

  /**
   * A question with a follow-up question: step 1 is a moment in a video (record response, right between 2
   * and 3 seconds), step 2 a choice (A is right) that is shown once step 1 has been answered. STEP picks the
   * branch, so a step is scored in the attempt that ends it and never again.
   */
  const Item = (adaptive = true): string =>
    `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${ItemIdentifier}" title="test"
                adaptive="${adaptive ? 'true' : 'false'}" time-dependent="false">
                <qti-response-declaration identifier="RESPONSE" cardinality="record"/>
                <qti-response-declaration identifier="RESPONSE2" cardinality="single" base-type="identifier">
                    <qti-correct-response><qti-value>A</qti-value></qti-correct-response>
                </qti-response-declaration>
                <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
                <qti-outcome-declaration identifier="SCORE_S1" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
                <qti-outcome-declaration identifier="SCORE_S2" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
                <qti-outcome-declaration identifier="STEP" cardinality="single" base-type="integer"><qti-default-value><qti-value>1</qti-value></qti-default-value></qti-outcome-declaration>
                <qti-outcome-declaration identifier="STEP_2" cardinality="single" base-type="identifier"/>
                <qti-item-body/>
                <qti-response-processing>
                    <qti-response-condition>
                        <qti-response-if>
                            <qti-match><qti-variable identifier="STEP"/><qti-base-value base-type="integer">1</qti-base-value></qti-match>
                            <qti-response-condition>
                                <qti-response-if>
                                    <qti-and>
                                        <qti-gte><qti-field-value field-identifier="time"><qti-variable identifier="RESPONSE"/></qti-field-value><qti-base-value base-type="float">2</qti-base-value></qti-gte>
                                        <qti-lte><qti-field-value field-identifier="time"><qti-variable identifier="RESPONSE"/></qti-field-value><qti-base-value base-type="float">3</qti-base-value></qti-lte>
                                    </qti-and>
                                    <qti-set-outcome-value identifier="SCORE_S1"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
                                </qti-response-if>
                            </qti-response-condition>
                            <qti-set-outcome-value identifier="STEP_2"><qti-base-value base-type="identifier">SHOW</qti-base-value></qti-set-outcome-value>
                            <qti-set-outcome-value identifier="STEP"><qti-base-value base-type="integer">2</qti-base-value></qti-set-outcome-value>
                        </qti-response-if>
                        <qti-response-else-if>
                            <qti-match><qti-variable identifier="STEP"/><qti-base-value base-type="integer">2</qti-base-value></qti-match>
                            <qti-response-condition>
                                <qti-response-if>
                                    <qti-match><qti-variable identifier="RESPONSE2"/><qti-correct identifier="RESPONSE2"/></qti-match>
                                    <qti-set-outcome-value identifier="SCORE_S2"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
                                </qti-response-if>
                            </qti-response-condition>
                            <qti-set-outcome-value identifier="STEP"><qti-base-value base-type="integer">3</qti-base-value></qti-set-outcome-value>
                            <qti-set-outcome-value identifier="completionStatus"><qti-base-value base-type="identifier">completed</qti-base-value></qti-set-outcome-value>
                        </qti-response-else-if>
                    </qti-response-condition>
                    <qti-set-outcome-value identifier="SCORE">
                        <qti-sum><qti-variable identifier="SCORE_S1"/><qti-variable identifier="SCORE_S2"/></qti-sum>
                    </qti-set-outcome-value>
                </qti-response-processing>
            </qti-assessment-item>`;

  /** The responseVariables of an attempt; a null response is a candidateResponse without a value. */
  const Responses = (time: string | null, choice: string | null): ElementSpec[] => [
    {
      name: 'responseVariable',
      attributes: { identifier: 'RESPONSE', cardinality: 'record' },
      children: [
        {
          name: 'candidateResponse',
          children:
            time === null ? [] : [{ name: 'value', attributes: { fieldIdentifier: 'time', baseType: 'float' }, text: time }],
        },
      ],
    },
    {
      name: 'responseVariable',
      attributes: { identifier: 'RESPONSE2', cardinality: 'single', baseType: 'identifier' },
      children: [{ name: 'candidateResponse', children: choice === null ? [] : [{ name: 'value', text: choice }] }],
    },
  ];

  /**
   * Scores the attempts one after the other. Each attempt gets the itemResult the previous one produced, with
   * its responses replaced by the new ones. Returns the scored result of every attempt.
   */
  const Attempts = (itemXml: string, ...attempts: Array<[string | null, string | null]>): Document[] => {
    const item = parseXml(itemXml);
    const scored: Document[] = [];
    let previous: Document | null = null;
    for (const [time, choice] of attempts) {
      const result = parseXml(`<assessmentResult xmlns="${ResultNs}"><context sourcedId="900001"/></assessmentResult>`);
      let itemResult: Element;
      if (previous === null) {
        itemResult = result.createElementNS(ResultNs, 'itemResult');
      } else {
        const previousItemResults = elements(rootElement(previous)).filter(
          (e) => localName(e) === 'itemResult' && e.namespaceURI === ResultNs,
        );
        expect(previousItemResults).toHaveLength(1);
        itemResult = result.importNode(previousItemResults[0]!, true) as Element;
      }
      itemResult.setAttribute('identifier', ItemIdentifier);
      itemResult.setAttribute('datestamp', '2026-10-15T10:00:00');
      itemResult.setAttribute('sessionStatus', 'final');
      for (const responseVariable of elements(itemResult).filter(
        (e) => localName(e) === 'responseVariable' && e.namespaceURI === ResultNs,
      )) {
        removeElement(responseVariable);
      }
      const responses = Responses(time, choice).map((spec) => createElement(result, spec, ResultNs));
      for (const response of responses.reverse()) {
        itemResult.insertBefore(response, itemResult.firstChild);
      }
      rootElement(result).appendChild(itemResult);

      const processed = engine.processResponses({
        assessmentItems: [item],
        assessmentResults: [result],
        logger: spyLogger(),
      });
      expect(processed).toHaveLength(1);
      previous = processed[0]!;
      scored.push(previous);
    }
    return scored;
  };

  const Outcome = (result: Document | undefined, identifier: string): string | null =>
    getScoreForItem(result!, ItemIdentifier, identifier);

  it('The_Outcomes_Of_An_Attempt_Are_Where_The_Next_Attempt_Starts', () => {
    const results = Attempts(Item(), ['2.5', null], [null, 'A']);

    expect(Outcome(results[0], 'STEP')).toBe('2');
    expect(Outcome(results[0], 'STEP_2')).toBe('SHOW');
    expect(Outcome(results[0], 'SCORE')).toBe('1');
    expect(Outcome(results[1], 'STEP')).toBe('3');
    expect(Outcome(results[1], 'SCORE_S1')).toBe('1');
    expect(Outcome(results[1], 'SCORE_S2')).toBe('1');
    expect(Outcome(results[1], 'SCORE')).toBe('2');
  });

  it.each([
    ['2.5', '4.0', '1'], // right first, then changed to wrong: stays right
    ['4.0', '2.5', '0'], // wrong first, then changed to right after seeing step 2: stays wrong
  ])('A_Step_Is_Scored_Once_And_A_Later_Change_Of_Its_Response_Is_Ignored(%s, %s, %s)', (first, later, scoreS1) => {
    const results = Attempts(Item(), [first, null], [later, 'B']);

    expect(Outcome(results[1], 'SCORE_S1')).toBe(scoreS1);
    expect(Outcome(results[1], 'SCORE_S2')).toBe('0');
    expect(Outcome(results[1], 'SCORE')).toBe(scoreS1);
  });

  it('CompletionStatus_Is_An_Identifier_Set_By_The_Response_Processing', () => {
    const results = Attempts(Item(), ['2.5', null], ['2.5', 'A']);

    expect(Outcome(results[0], 'completionStatus')).toBe('unknown');
    expect(Outcome(results[1], 'completionStatus')).toBe('completed');
    const variables = descendants(rootElement(results[1]!)).filter(
      (v) => localName(v) === 'outcomeVariable' && v.getAttribute('identifier') === 'completionStatus',
    );
    expect(variables).toHaveLength(1);
    expect(getAttributeValue(variables[0]!, 'baseType')).toBe('identifier');
  });

  it('An_Attempt_After_The_Item_Was_Completed_Changes_Nothing', () => {
    const results = Attempts(Item(), ['2.5', null], ['2.5', 'A'], ['4.0', 'B']);

    expect(Outcome(results[2], 'STEP')).toBe('3');
    expect(Outcome(results[2], 'SCORE')).toBe('2');
    expect(Outcome(results[2], 'completionStatus')).toBe('completed');
  });

  it('A_Non_Adaptive_Item_Still_Recalculates_Its_Outcomes_From_Their_Defaults', () => {
    // Same item, adaptive="false": every attempt starts at STEP 1, so step 1 is scored again each time.
    const results = Attempts(Item(false), ['2.5', null], ['4.0', 'A']);

    expect(Outcome(results[1], 'STEP')).toBe('2');
    expect(Outcome(results[1], 'SCORE_S1')).toBe('0');
    expect(Outcome(results[1], 'SCORE')).toBe('0');
  });

  it('NumAttempts_Passed_As_A_Response_Variable_Can_Be_Read', () => {
    const logger = spyLogger();
    const itemXml = `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${ItemIdentifier}" title="test" adaptive="true">
                <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
                <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
                <qti-response-processing>
                    <qti-response-condition>
                        <qti-response-if>
                            <qti-gte><qti-variable identifier="numAttempts"/><qti-base-value base-type="integer">2</qti-base-value></qti-gte>
                            <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
                        </qti-response-if>
                    </qti-response-condition>
                </qti-response-processing>
            </qti-assessment-item>`;
    const assessmentItem = new AssessmentItem(logger, parseXml(itemXml), getExpressionFactory());

    // numAttempts as a delivery system reports it: a response variable of the itemResult.
    const assessmentResult = new AssessmentResult(
      logger,
      parseXml(`
                <assessmentResult xmlns="http://www.imsglobal.org/xsd/imsqti_result_v2p2">
                    <context sourcedId="900001"/>
                    <itemResult identifier="${ItemIdentifier}" datestamp="2026-10-15T10:00:00" sessionStatus="final">
                        <responseVariable identifier="numAttempts" cardinality="single" baseType="integer">
                            <candidateResponse><value>2</value></candidateResponse>
                        </responseVariable>
                        <responseVariable identifier="RESPONSE" cardinality="single" baseType="identifier">
                            <candidateResponse><value>A</value></candidateResponse>
                        </responseVariable>
                    </itemResult>
                </assessmentResult>`.trim()),
    );

    const result = processResponses(assessmentItem, assessmentResult, logger);

    expect(getScoreForItem(result, ItemIdentifier, 'SCORE')).toBe('1');
  });

  it('An_Outcome_Without_A_Value_Is_Null', () => {
    const logger = spyLogger();
    const itemXml = `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${ItemIdentifier}" title="test">
                <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
                <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
                <qti-outcome-declaration identifier="UNSET" cardinality="single" base-type="identifier"/>
                <qti-outcome-declaration identifier="SET" cardinality="single" base-type="identifier"><qti-default-value><qti-value>X</qti-value></qti-default-value></qti-outcome-declaration>
                <qti-response-processing>
                    <qti-response-condition>
                        <qti-response-if>
                            <qti-and>
                                <qti-is-null><qti-variable identifier="UNSET"/></qti-is-null>
                                <qti-not><qti-is-null><qti-variable identifier="SET"/></qti-is-null></qti-not>
                            </qti-and>
                            <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
                        </qti-response-if>
                    </qti-response-condition>
                </qti-response-processing>
            </qti-assessment-item>`;
    const assessmentItem = new AssessmentItem(logger, parseXml(itemXml), getExpressionFactory());

    const result = processResponses(
      assessmentItem,
      addCandidateResponse(getBasicAssessmentResult(), ItemIdentifier, 'RESPONSE', 'A', 'identifier', 'single'),
      logger,
    );

    expect(getScoreForItem(result, ItemIdentifier, 'SCORE')).toBe('1');
  });
});
