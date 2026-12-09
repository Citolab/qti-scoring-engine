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
//  <value>118 184</value>
//  <value>150 235</value>
//  <value>96 114</value>
//</correctResponse>
//<areaMapping defaultValue="0">
//  <areaMapEntry shape="circle" coords="118,184,12" mappedValue="1"/>
//  <areaMapEntry shape="circle" coords="150,235,12" mappedValue="1"/>
//  <areaMapEntry shape="circle" coords="96,114,12" mappedValue="1"/>
//</areaMapping>
//
// The points below are written out rather than derived from the areaMapping, so that a
// shape that parses its coords wrongly fails here instead of agreeing with itself.
describe('PositionObjectInteractionTests', () => {
  const Score = (responses: string[]): string | null => {
    const logger = spyLogger();

    const assessmentItem = new AssessmentItem(
      logger,
      getDocument('2x/ResponseProcessing/IMS-examples/position_object.xml'),
      getExpressionFactory(),
    );
    const assessmentResult = getBasicAssessmentResult();

    addCandidateResponses(assessmentResult, assessmentItem.identifier, 'RESPONSE', responses, 'point', 'multiple');

    processResponses(assessmentItem, assessmentResult, logger);

    return getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');
  };

  it('IMS_ExamplePositionObjectResponseProcessing_Correct', () => {
    expect(Score(['118 184', '150 235', '96 114'])).toBe('3');
  });

  it('IMS_ExamplePositionObjectResponseProcessing_OffCentreButInside_Correct', () => {
    // each point is 8 pixels off its centre, inside the radius of 12.
    expect(Score(['126 184', '158 235', '104 114'])).toBe('3');
  });

  it('IMS_ExamplePositionObjectProcessing_Partly_Correct', () => {
    expect(Score(['118 184', '150 235'])).toBe('2');
  });

  it('IMS_ExamplePositionObjectProcessing_OneJustOutsideItsRadius_Partly_Correct', () => {
    // 13 pixels right of its centre, one past the radius of 12.
    expect(Score(['118 184', '150 235', '109 114'])).toBe('2');
  });

  it('IMS_ExamplePositionObjectResponseProcessing_Incorrect', () => {
    expect(Score(['0 0', '0 0', '0 0'])).toBe('0');
  });
});
