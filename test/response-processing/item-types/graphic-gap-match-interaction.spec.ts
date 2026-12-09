import { describe, expect, it } from 'vitest';
import { AssessmentItem } from '../../../src/core/model/assessment-item.js';
import { processResponses } from '../../../src/core/processing/response-processor.js';
import {
  addCandidateResponses,
  getBasicAssessmentResult,
  getDocument,
  getExpressionFactory,
  getScoreForItem,
  spyLogger,
} from '../../helpers.js';

//<correctResponse>
//  <value>GLA A</value>
//  <value>EDI B</value>
//  <value>MAN C</value>
//</correctResponse>
//<mapping lowerBound="0" defaultValue="-1">
//  <mapEntry mapKey="GLA A" mappedValue="1"/>
//  <mapEntry mapKey="EDI B" mappedValue="1"/>
//  <mapEntry mapKey="MAN C" mappedValue="1"/>
//</mapping>
describe('GraphicGapMatchInteractionTests', () => {
  const score = (path: string, values: string[]): string | null => {
    const logger = spyLogger();
    const assessmentItem = new AssessmentItem(logger, getDocument(path), getExpressionFactory());
    const assessmentResult = getBasicAssessmentResult();
    addCandidateResponses(assessmentResult, assessmentItem.identifier, 'RESPONSE', values, 'directedPair', 'multiple');

    processResponses(assessmentItem, assessmentResult, logger);

    return getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');
  };
  const qti2 = '2x/ResponseProcessing/IMS-examples/graphic_gap_match.xml';
  const qti3 = '30/ResponseProcessing/IMS-examples/graphic-gap-match-qti3.xml';

  it('IMS_ExampleGraphicGapMatchInteractionResponseProcessing_Correct', () => {
    const result = score(qti2, ['GLA A', 'EDI B', 'MAN C']);
    expect(result).toBe('3');
  });

  it('IMS_ExampleGraphicGapMatchInteractionResponseProcessing_Correct2', () => {
    const result = score(qti2, ['MAN C', 'GLA A', 'EDI B']);
    expect(result).toBe('3');
  });

  it('IMS_ExampleGraphicGapMatchInteractionResponseProcessing_Partly_Correct', () => {
    const result = score(qti2, ['EBG C', 'GLA A', 'EDI B']);
    expect(result).toBe('1');
  });

  it('IMS_ExampleGraphicGapMatchInteractionResponseProcessing_Incorrect', () => {
    const result = score(qti2, ['EBG C', 'GLA A', 'MCH B']);
    expect(result).toBe('0');
  });

  it('IMS_ExampleGraphicGapMatchInteraction_QTI3_Correct', () => {
    const result = score(qti3, ['DraggerD B', 'DraggerC C', 'DraggerA D', 'DraggerB A']);
    expect(result).toBe('1');
  });

  it('IMS_ExampleGraphicGapMatchInteraction_QTI3_Incorrect', () => {
    const result = score(qti3, ['DraggerD B', 'DraggerC C', 'DraggerA A', 'DraggerB D']);
    expect(result).toBe('0');
  });
});
