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
//	<value>A</value>
//	<value>D</value>
//	<value>C</value>
//	<value>B</value>
//</correctResponse>
describe('GraphicOrderInteractionTests', () => {
  const score = (values: string[]): string | null => {
    const logger = spyLogger();
    const assessmentItem = new AssessmentItem(
      logger,
      getDocument('2x/ResponseProcessing/IMS-examples/graphic_order.xml'),
      getExpressionFactory(),
    );
    const assessmentResult = getBasicAssessmentResult();
    addCandidateResponses(assessmentResult, assessmentItem.identifier, 'RESPONSE', values, 'identifier', 'ordered');

    processResponses(assessmentItem, assessmentResult, logger);

    return getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');
  };

  it('IMS_ExampleGraphicOrderInteractionResponseProcessing_Correct', () => {
    const result = score(['A', 'D', 'C', 'B']);
    expect(result).toBe('1');
  });

  it('IMS_ExampleGraphicOrderInteractionResponseProcessing_Incorrect', () => {
    const result = score(['A', 'B', 'C', 'D']);
    expect(result).toBe('0');
  });

  it('IMS_ExampleGraphicOrderInteractionResponseProcessing_Incorrect2', () => {
    const result = score(['A']);
    expect(result).toBe('0');
  });
});
