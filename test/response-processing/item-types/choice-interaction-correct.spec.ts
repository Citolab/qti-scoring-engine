import { describe, expect, it } from 'vitest';
import { AssessmentItem } from '../../../src/core/model/assessment-item.js';
import { processResponses } from '../../../src/core/processing/response-processor.js';
import {
  addCandidateResponse,
  changeResponse,
  getBasicAssessmentResult,
  getDocument,
  getExpressionFactory,
  getScoreForItem,
  spyLogger,
} from '../../helpers.js';

describe('ChoiceInteractionCorrectTests', () => {
  const ItemPath = '30/ResponseProcessing/choice-interaction-correct.xml';
  const ItemId = 'CHOICE-INTERACTION-CORRECT';
  const CorrectChoice = 'CHOICE_4';
  const IncorrectChoice = 'CHOICE_1';

  it('CorrectChoice_ScoresOne', () => {
    const logger = spyLogger();
    const assessmentItem = new AssessmentItem(logger, getDocument(ItemPath), getExpressionFactory());
    const assessmentResult = getBasicAssessmentResult();
    addCandidateResponse(assessmentResult, assessmentItem.identifier, 'RESPONSE1', CorrectChoice, 'identifier', 'single');

    processResponses(assessmentItem, assessmentResult, logger);

    const score = getScoreForItem(assessmentResult, ItemId, 'SCORE');
    expect(score).toBe('1');
  });

  it('IncorrectChoice_ScoresZero', () => {
    const logger = spyLogger();
    const assessmentItem = new AssessmentItem(logger, getDocument(ItemPath), getExpressionFactory());
    const assessmentResult = getBasicAssessmentResult();
    addCandidateResponse(assessmentResult, assessmentItem.identifier, 'RESPONSE1', IncorrectChoice, 'identifier', 'single');

    processResponses(assessmentItem, assessmentResult, logger);

    const score = getScoreForItem(assessmentResult, ItemId, 'SCORE');
    expect(score).toBe('0');
  });

  it('AllChoicesScoredCorrectly', () => {
    const logger = spyLogger();
    const assessmentItem = new AssessmentItem(logger, getDocument(ItemPath), getExpressionFactory());
    const assessmentResult = getBasicAssessmentResult();
    addCandidateResponse(assessmentResult, assessmentItem.identifier, 'RESPONSE1', 'CHOICE_1', 'identifier', 'single');
    processResponses(assessmentItem, assessmentResult, logger);
    const choice1 = getScoreForItem(assessmentResult, ItemId, 'SCORE');

    changeResponse(assessmentResult, ItemId, 'RESPONSE1', 'CHOICE_2');
    processResponses(assessmentItem, assessmentResult, logger);
    const choice2 = getScoreForItem(assessmentResult, ItemId, 'SCORE');

    changeResponse(assessmentResult, ItemId, 'RESPONSE1', 'CHOICE_3');
    processResponses(assessmentItem, assessmentResult, logger);
    const choice3 = getScoreForItem(assessmentResult, ItemId, 'SCORE');

    changeResponse(assessmentResult, ItemId, 'RESPONSE1', CorrectChoice);
    processResponses(assessmentItem, assessmentResult, logger);
    const choice4 = getScoreForItem(assessmentResult, ItemId, 'SCORE');

    changeResponse(assessmentResult, ItemId, 'RESPONSE1', 'CHOICE_5');
    processResponses(assessmentItem, assessmentResult, logger);
    const choice5 = getScoreForItem(assessmentResult, ItemId, 'SCORE');

    expect(choice1).toBe('0');
    expect(choice2).toBe('0');
    expect(choice3).toBe('0');
    expect(choice4).toBe('1');
    expect(choice5).toBe('0');
  });
});
