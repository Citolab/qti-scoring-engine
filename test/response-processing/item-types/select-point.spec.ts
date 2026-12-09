import { describe, expect, it } from 'vitest';
import { AssessmentItem } from '../../../src/core/model/assessment-item.js';
import { processResponses } from '../../../src/core/processing/response-processor.js';
import {
  addCandidateResponse,
  getBasicAssessmentResult,
  getDocument,
  getExpressionFactory,
  getScoreForItem,
  spyLogger,
} from '../../helpers.js';

// <correctResponse>
//   <value>102 113</value>
// </correctResponse>
// <areaMapping defaultValue="0">
//   <areaMapEntry shape="circle" coords="102,113,16" mappedValue="1"/>
// </areaMapping>
//
// The points below are written out rather than derived from the areaMapping, so that a
// shape that parses its coords wrongly fails here instead of agreeing with itself.
describe('SelectPointTests', () => {
  const Score = (response: string): string | null => {
    const logger = spyLogger();

    const assessmentItem = new AssessmentItem(
      logger,
      getDocument('2x/ResponseProcessing/IMS-examples/select_point.xml'),
      getExpressionFactory(),
    );
    const assessmentResult = getBasicAssessmentResult();

    addCandidateResponse(assessmentResult, assessmentItem.identifier, 'RESPONSE', response, 'point', 'single');

    processResponses(assessmentItem, assessmentResult, logger);

    return getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');
  };

  it('IMS_ExampleSelectPointResponseProcessing_Correct', () => {
    expect(Score('102 113')).toBe('1');
  });

  it('IMS_ExampleSelectPointResponseProcessing_NearTheCentre_Correct', () => {
    // 8 pixels right of the centre, comfortably inside the radius of 16.
    expect(Score('110 113')).toBe('1');
  });

  it('IMS_ExampleSelectPointResponseProcessing_OnTheEdge_Correct', () => {
    // exactly on the circle's edge: a click on the hotspot boundary counts.
    expect(Score('118 113')).toBe('1');
  });

  it('IMS_ExampleSelectPointResponseProcessing_JustOutsideTheRadius_InCorrect', () => {
    // one pixel further out than the previous case.
    expect(Score('119 113')).toBe('0');
  });

  it('IMS_ExampleSelectPointResponseProcessing_InCorrect', () => {
    expect(Score('0 0')).toBe('0');
  });
});
