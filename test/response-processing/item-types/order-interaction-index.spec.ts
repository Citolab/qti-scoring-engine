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

describe('OrderInteractionIndexTests', () => {
  const ItemPath = '30/ResponseProcessing/order-interaction-index.xml';

  const Score = (response: string[]): string | null => {
    const logger = spyLogger();
    const assessmentItem = new AssessmentItem(logger, getDocument(ItemPath), getExpressionFactory());
    const assessmentResult = getBasicAssessmentResult();
    addCandidateResponses(assessmentResult, assessmentItem.identifier, 'RESPONSE', response, 'identifier', 'ordered');

    processResponses(assessmentItem, assessmentResult, logger);

    return getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');
  };

  it('AllFivePositionsCorrect_ScoresTwo', () => {
    expect(Score(['D', 'A', 'B', 'C', 'E'])).toBe('2');
  });

  it('ThreePositionsCorrect_ScoresOne', () => {
    // D, A, B correct; C and E swapped.
    expect(Score(['D', 'A', 'B', 'E', 'C'])).toBe('1');
  });

  it('TwoPositionsCorrect_ScoresZero', () => {
    // only D (pos 1) and B (pos 3) are in the right place
    expect(Score(['D', 'C', 'B', 'E', 'A'])).toBe('0');
  });
});
