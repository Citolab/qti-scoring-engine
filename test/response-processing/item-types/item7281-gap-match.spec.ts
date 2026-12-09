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

describe('Item7281GapMatchTests', () => {
  const ItemPath = '30/ResponseProcessing/7281.xml';

  it('Item7281_CorrectResponse_AG7_ScoresOne', () => {
    const logger = spyLogger();
    const assessmentItem = new AssessmentItem(logger, getDocument(ItemPath), getExpressionFactory());
    const assessmentResult = getBasicAssessmentResult();
    addCandidateResponses(assessmentResult, assessmentItem.identifier, 'RESPONSE', ['A G7'], 'directedPair', 'multiple');

    processResponses(assessmentItem, assessmentResult, logger);

    const score = getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');
    expect(score).toBe('1');
  });

  it('Item7281_IncorrectResponse_ScoresZero', () => {
    const logger = spyLogger();
    const assessmentItem = new AssessmentItem(logger, getDocument(ItemPath), getExpressionFactory());
    const assessmentResult = getBasicAssessmentResult();
    addCandidateResponses(assessmentResult, assessmentItem.identifier, 'RESPONSE', ['A G6'], 'directedPair', 'multiple');

    processResponses(assessmentItem, assessmentResult, logger);

    const score = getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');
    expect(score).toBe('0');
  });
});
