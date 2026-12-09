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

describe('ChoiceInteractionMultipleTests', () => {
  const score = (path: string, values: string[]): string | null => {
    const logger = spyLogger();
    const assessmentItem = new AssessmentItem(logger, getDocument(path), getExpressionFactory());
    const assessmentResult = getBasicAssessmentResult();
    addCandidateResponses(assessmentResult, assessmentItem.identifier, 'RESPONSE', values, 'identifier', 'multiple');

    processResponses(assessmentItem, assessmentResult, logger);

    return getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');
  };
  const mr = '2x/ResponseProcessing/112505-MR.xml';
  const imsSite = '2x/ResponseProcessing/IMS-examples/choice_multiple.xml';
  const qti3 = '30/ResponseProcessing/IMS-examples/composition_of_water_qti3.xml';

  it('ChoiceInteractionMultipleCorrect', () => {
    const scoreValue = score(mr, ['D', 'E', 'F']);
    expect(scoreValue).toBe('1');
  });

  it('ChoiceInteractionMultipleIncorrect', () => {
    const scoreValue = score(mr, ['E', 'F']);
    expect(scoreValue).toBe('0');
  });

  it('ChoiceInteractionMultipleIncorrect2', () => {
    const scoreValue = score(mr, ['A', 'D', 'E', 'F']);
    expect(scoreValue).toBe('0');
  });

  it('ChoiceInteractionMultipleIncorrect3', () => {
    const scoreValue = score(mr, []);
    expect(scoreValue).toBe('0');
  });

  it('ChoiceInteractionMultipleImsSiteCorrect', () => {
    const scoreValue = score(imsSite, ['H', 'O']);
    expect(scoreValue).toBe('2');
  });

  it('ChoiceInteractionMultipleImsSitePartly1', () => {
    const scoreValue = score(imsSite, ['O']);
    expect(scoreValue).toBe('1');
  });

  it('ChoiceInteractionMultipleImsSitePartly2', () => {
    const scoreValue = score(imsSite, ['Cl', 'H', 'O']);
    expect(scoreValue).toBe('1');
  });

  it('ChoiceInteractionMultipleImsSiteIncorrect', () => {
    const scoreValue = score(imsSite, ['He', 'Cl', 'H', 'O']);
    expect(scoreValue).toBe('0');
  });

  it('ChoiceInteractionMultipleImsSiteCorrect_QTI3', () => {
    const scoreValue = score(qti3, ['H', 'O']);
    expect(scoreValue).toBe('2');
  });

  it('ChoiceInteractionMultipleImsSitePartly1_QTI3', () => {
    const scoreValue = score(qti3, ['O']);
    expect(scoreValue).toBe('1');
  });

  it('ChoiceInteractionMultipleImsSitePartly2_QTI3', () => {
    const scoreValue = score(qti3, ['Cl', 'H', 'O']);
    expect(scoreValue).toBe('1');
  });

  it('ChoiceInteractionMultipleImsSiteIncorrect_QTI3', () => {
    const scoreValue = score(qti3, ['He', 'Cl', 'H', 'O']);
    expect(scoreValue).toBe('0');
  });
});
