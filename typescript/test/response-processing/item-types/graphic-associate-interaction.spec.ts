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
describe('GraphicAssociateInteractionTests', () => {
  const score = (values: string[]): string | null => {
    const logger = spyLogger();
    const assessmentItem = new AssessmentItem(
      logger,
      getDocument('2x/ResponseProcessing/IMS-examples/graphic_associate.xml'),
      getExpressionFactory(),
    );
    const assessmentResult = getBasicAssessmentResult();
    addCandidateResponses(assessmentResult, assessmentItem.identifier, 'RESPONSE', values, 'identifier', 'ordered');

    processResponses(assessmentItem, assessmentResult, logger);

    return getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');
  };

  it('IMS_ExampleGraphicOrderInteractionResponseProcessing_Correct', () => {
    const result = score(['C B', 'C D']);
    expect(result).toBe('2');
  });

  it('IMS_ExampleGraphicOrderInteractionResponseProcessing_Correct2', () => {
    const result = score(['D C', 'B C']);
    expect(result).toBe('2');
  });

  it('IMS_ExampleGraphicOrderInteractionResponseProcessing_Partly_Correct', () => {
    const result = score(['D C']);
    expect(result).toBe('1');
  });

  it('IMS_ExampleGraphicOrderInteractionResponseProcessing_Incorrect', () => {
    const result = score(['D B', 'B A']);
    expect(result).toBe('0');
  });
});
