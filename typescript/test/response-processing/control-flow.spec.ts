import { describe, expect, it } from 'vitest';
import { AssessmentItem } from '../../src/core/model/assessment-item.js';
import type { AssessmentResult } from '../../src/core/model/assessment-result.js';
import { processResponses } from '../../src/core/processing/response-processor.js';
import {
  addCandidateResponse,
  getBasicAssessmentResult,
  getExpressionFactory,
  getScoreForItem,
  parseXml,
  spyLogger,
} from '../helpers.js';

/**
 * Rules that steer how the response processing itself runs, checked end to end because
 * they only mean something in the context of the rules around them.
 */
describe('ControlFlowTests', () => {
  const ItemIdentifier = 'ITM-CONTROL-FLOW';

  const Item = (declarations: string, responseProcessing: string): string =>
    `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${ItemIdentifier}" title="test">
                <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
                    <qti-correct-response><qti-value>A</qti-value></qti-correct-response>
                    <qti-default-value><qti-value>Z</qti-value></qti-default-value>
                </qti-response-declaration>
                <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float">
                    <qti-default-value><qti-value>0</qti-value></qti-default-value>
                </qti-outcome-declaration>
                ${declarations}
                <qti-response-processing>${responseProcessing}</qti-response-processing>
            </qti-assessment-item>`;

  const SetScore = (score: string): string =>
    `<qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">${score}</qti-base-value></qti-set-outcome-value>`;

  const Process = (itemXml: string, response: string): AssessmentResult => {
    const logger = spyLogger();
    const assessmentItem = new AssessmentItem(logger, parseXml(itemXml), getExpressionFactory());
    const assessmentResult = addCandidateResponse(
      getBasicAssessmentResult(),
      ItemIdentifier,
      'RESPONSE',
      response,
      'identifier',
      'single',
    );
    return processResponses(assessmentItem, assessmentResult, logger);
  };

  it('ExitResponse_Skips_The_Rules_That_Follow', () => {
    const itemXml = Item(
      '',
      `
                <qti-response-condition>
                    <qti-response-if>
                        <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>
                        ${SetScore('1')}
                        <qti-exit-response/>
                    </qti-response-if>
                </qti-response-condition>
                ${SetScore('99')}`,
    );

    const correct = Process(itemXml, 'A');
    const incorrect = Process(itemXml, 'B');

    expect(getScoreForItem(correct, ItemIdentifier, 'SCORE')).toBe('1');
    expect(getScoreForItem(incorrect, ItemIdentifier, 'SCORE')).toBe('99');
  });

  it('ResponseProcessingFragment_Is_Processed_In_Place', () => {
    const itemXml = Item(
      '',
      `
                <qti-response-processing-fragment>
                    <qti-response-condition>
                        <qti-response-if>
                            <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>
                            ${SetScore('1')}
                        </qti-response-if>
                        <qti-response-else>
                            ${SetScore('0')}
                        </qti-response-else>
                    </qti-response-condition>
                </qti-response-processing-fragment>`,
    );

    expect(getScoreForItem(Process(itemXml, 'A'), ItemIdentifier, 'SCORE')).toBe('1');
    expect(getScoreForItem(Process(itemXml, 'B'), ItemIdentifier, 'SCORE')).toBe('0');
  });

  it('MatchTable_Maps_The_Score_To_Its_Target_Value', () => {
    const gradeDeclaration = `<qti-outcome-declaration identifier="GRADE" cardinality="single" base-type="string">
                    <qti-match-table>
                        <qti-match-table-entry source-value="1" target-value="pass"/>
                        <qti-match-table-entry source-value="0" target-value="fail"/>
                    </qti-match-table>
                </qti-outcome-declaration>`;
    const itemXml = Item(
      gradeDeclaration,
      `
                <qti-response-condition>
                    <qti-response-if>
                        <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>
                        ${SetScore('1')}
                    </qti-response-if>
                    <qti-response-else>
                        ${SetScore('0')}
                    </qti-response-else>
                </qti-response-condition>
                <qti-lookup-outcome-value identifier="GRADE"><qti-variable identifier="SCORE"/></qti-lookup-outcome-value>`,
    );

    expect(getScoreForItem(Process(itemXml, 'A'), ItemIdentifier, 'GRADE')).toBe('pass');
    expect(getScoreForItem(Process(itemXml, 'B'), ItemIdentifier, 'GRADE')).toBe('fail');
  });

  it('Default_Returns_The_Declared_Default_Value', () => {
    const itemXml = Item(
      '',
      `
                <qti-response-condition>
                    <qti-response-if>
                        <qti-match><qti-variable identifier="RESPONSE"/><qti-default identifier="RESPONSE"/></qti-match>
                        <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
                    </qti-response-if>
                </qti-response-condition>`,
    );

    // Z is the default of RESPONSE, so only that response matches qti-default
    expect(getScoreForItem(Process(itemXml, 'Z'), ItemIdentifier, 'SCORE')).toBe('1');
    expect(getScoreForItem(Process(itemXml, 'A'), ItemIdentifier, 'SCORE')).toBe('0');
  });
});
