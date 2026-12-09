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

//<correctResponse>
//  <value>16</value>
//</correctResponse>
//<mapping defaultValue="0">
//  <mapEntry mapKey="12" mappedValue="0.5"/>
//  <mapEntry mapKey="13" mappedValue="0.5"/>
//  <mapEntry mapKey="14" mappedValue="1.0"/>
//  <mapEntry mapKey="15" mappedValue="1.0"/>
//  <mapEntry mapKey="16" mappedValue="1.0"/>
//  <mapEntry mapKey="17" mappedValue="1.0"/>
//  <mapEntry mapKey="18" mappedValue="1.0"/>
//  <mapEntry mapKey="19" mappedValue="0.5"/>
//  <mapEntry mapKey="20" mappedValue="0.5"/>
//</mapping>
describe('SliderInteractionTests', () => {
  const score = (value: string): string | null => {
    const logger = spyLogger();
    const assessmentItem = new AssessmentItem(
      logger,
      getDocument('2x/ResponseProcessing/IMS-examples/slider.xml'),
      getExpressionFactory(),
    );
    const assessmentResult = getBasicAssessmentResult();
    addCandidateResponse(assessmentResult, assessmentItem.identifier, 'RESPONSE', value, 'integer', 'single');

    processResponses(assessmentItem, assessmentResult, logger);

    return getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');
  };

  it('IMS_ExampleSliderResponseProcessing_Correct', () => {
    const result = score('16');
    expect(result).toBe('1');
  });

  it('IMS_ExampleSliderResponseProcessing_Partly_Correct', () => {
    const result = score('20');
    expect(result).toBe('0.5');
  });

  it('IMS_ExampleSliderResponseProcessing_Partly_Incorrect', () => {
    const result = score('21');
    expect(result).toBe('0');
  });
});
