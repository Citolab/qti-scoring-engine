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

describe('TextEntryFloatTests', () => {
  const score = (response: string, itemPath: string): string | null => {
    const logger = spyLogger();

    const assessmentResult = getBasicAssessmentResult();
    addCandidateResponse(assessmentResult, 'ITM-210091', 'RESPONSE', response, 'float', 'single');
    const assessmentItem = new AssessmentItem(logger, getDocument(itemPath), getExpressionFactory());

    processResponses(assessmentItem, assessmentResult, logger);

    return getScoreForItem(assessmentResult, 'ITM-210091', 'SCORE');
  };
  const item = '2x/ResponseProcessing/210091.xml';
  const customOperatorItem = '2x/ResponseProcessing/210091-CustomOperator.xml';

  it('TextEntryCorrect', () => {
    const scoreValue = score('0.63', item);
    expect(scoreValue).toBe('1');
  });

  it('TextEntryIncorrect', () => {
    const scoreValue = score('0.65', item);
    expect(scoreValue).toBe('0');
  });

  it('TextEntryCorrectCustomInteractionComma', () => {
    const scoreValue = score('0,63', customOperatorItem);
    expect(scoreValue).toBe('1');
  });

  it('TextEntryCorrectCustomInteractionPoint', () => {
    const scoreValue = score('0.63', customOperatorItem);
    expect(scoreValue).toBe('1');
  });

  it('TextEntryCorrectCustomInteractionComma2', () => {
    const scoreValue = score('0,6300', customOperatorItem);
    expect(scoreValue).toBe('1');
  });

  it('TextEntryIncorrectCustomInteractionComma', () => {
    const scoreValue = score('0,6301', customOperatorItem);
    expect(scoreValue).toBe('0');
  });
});
