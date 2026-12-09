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

describe('OrderInteractionTests', () => {
  const score = (path: string, values: string[]): string | null => {
    const logger = spyLogger();
    const assessmentItem = new AssessmentItem(logger, getDocument(path), getExpressionFactory());
    const assessmentResult = getBasicAssessmentResult();
    addCandidateResponses(assessmentResult, assessmentItem.identifier, 'RESPONSE', values, 'identifier', 'ordered');

    processResponses(assessmentItem, assessmentResult, logger);

    return getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');
  };
  const order = '2x/ResponseProcessing/IMS-examples/order.xml';
  const orderPartialScoring = '2x/ResponseProcessing/IMS-examples/order_partial_scoring.xml';

  it('IMS_ExampleOrderInteractionResponseProcessing_Correct', () => {
    const result = score(order, ['DriverC', 'DriverA', 'DriverB']);
    expect(result).toBe('1');
  });

  it('IMS_ExampleOrderInteractionResponseProcessing_Incorrect', () => {
    const result = score(order, ['DriverA', 'DriverC', 'DriverB']);
    expect(result).toBe('0');
  });

  it('IMS_ExampleOrderInteractionResponseProcessing_Incorrect2', () => {
    const result = score(order, ['DriverA', 'DriverB']);
    expect(result).toBe('0');
  });

  it('IMS_ExampleOrderInteractionResponseProcessing_Incorrect3', () => {
    const result = score(order, ['DriverA', 'DriverA', 'DriverA']);
    expect(result).toBe('0');
  });

  it('IMS_ExampleOrderInteractionResponseProcessing_Correct_Partial_Scoring', () => {
    const result = score(orderPartialScoring, ['DriverC', 'DriverB', 'DriverA']);
    expect(result).toBe('1');
  });

  it('IMS_ExampleOrderInteractionResponseProcessing_Correct_Partial_Scoring_Incorrect', () => {
    const result = score(orderPartialScoring, ['DriverA', 'DriverB', 'DriverC']);
    expect(result).toBe('0');
  });
});
