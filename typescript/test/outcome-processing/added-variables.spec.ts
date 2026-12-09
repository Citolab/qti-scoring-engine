import { describe, expect, it } from 'vitest';
import { findElementByName, findElementsByElementAndAttributeValue, getAttributeValue } from '../../src/core/xml.js';
import { addVariablesAndStartOutcomeProcessing, getScoreForTest, loggedTimes, spyLogger } from '../helpers.js';

describe('AddedVariablesTests', () => {
  /** Verify that SCORE_TOTAL, SCORE_TOTAL_WEIGHTED and all category scores are correct */
  it('OutcomeProcessing_Category_Scoring_Multiple_Categories', () => {
    const assessmentResult = addVariablesAndStartOutcomeProcessing('Test_Toets', 'AssessmentResult_Add_OutcomeVariable');

    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_TOTAL')).toBe('2');
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_TOTAL_WEIGHTED')).toBe('6');
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_TOTAL__1F')).toBe('2');
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_TOTAL_WEIGHTED__1F')).toBe('6');
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_TOTAL_ACET')).toBe('2');
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_TOTAL_WEIGHTED_ACET')).toBe('6');
  });

  /** Verify that the SCORE_TOTAL_WEIGHTED and SCORE_TOTAL nodes are correct when WEIGHT hasn't been set */
  it('OutcomeProcessing_Without_Weights', () => {
    const mockLogger = spyLogger();
    const assessmentResult = addVariablesAndStartOutcomeProcessing(
      'Test_Toets_Without_Weights',
      'AssessmentResult_Add_OutcomeVariable',
      mockLogger,
    );

    // missing weight identifier must be logged as a warning
    expect(loggedTimes(mockLogger.error, 'TST-Test_toets - 900001: Cannot find weight: WEIGHT for item: ITM-SN02945')).toBe(4);

    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_TOTAL')).toBe('2');
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_TOTAL_WEIGHTED')).toBe('2');
  });

  /** Verify that the nodes SCORE_TOTAL and SCORE_TOTAL_WEIGHTED are updated in the assessmentresult */
  it('OutcomeProcessing_Update_OutcomeVariables', () => {
    const assessmentResult = addVariablesAndStartOutcomeProcessing('Test_Toets', 'AssessmentResult_Update_OutcomeVariable');

    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_TOTAL')).toBe('2');
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_TOTAL_WEIGHTED')).toBe('6');
  });

  /** Verify that when a category isn't used, it will be added with a score of 0 */
  it('OutcomeProcessing_Should_Apply_Category_Scoring_0_For_Unused_Categories', () => {
    // arrange
    const nameOfUnusedCategory = '_8072';
    const assessmentResult = addVariablesAndStartOutcomeProcessing(
      'Test_Toets_With_Unused_Category',
      'AssessmentResult_Add_OutcomeVariable',
    );

    const categoryScoreValue = getScoreForTest(assessmentResult, 'TST-Test_toets', `SCORE_TOTAL_${nameOfUnusedCategory}`);
    const categoryWeightedScoreValue = getScoreForTest(
      assessmentResult,
      'TST-Test_toets',
      `SCORE_TOTAL_WEIGHTED_${nameOfUnusedCategory}`,
    );

    // assert
    expect(categoryScoreValue).toBe('0');
    expect(categoryWeightedScoreValue).toBe('0');
  });

  /**
   * Verify that all assessmentItemRef's and Categories can be found, even in a nested structure
   * Verify that all scores are correct including the categorie scores
   */
  it('OutcomeProcessing_Multiple_SubSections', () => {
    const mockLogger = spyLogger();
    const assessmentResult = addVariablesAndStartOutcomeProcessing(
      'Test_Toets_Multiple_Subsections',
      'AssessmentResult_Add_OutcomeVariable',
      mockLogger,
    );

    expect(getScoreForTest(assessmentResult, 'TST-P-Reken-MiniToets-001', 'SCORE_TOTAL')).toBe('2');
    expect(getScoreForTest(assessmentResult, 'TST-P-Reken-MiniToets-001', 'SCORE_TOTAL_WEIGHTED')).toBe('9');
    expect(getScoreForTest(assessmentResult, 'TST-P-Reken-MiniToets-001', 'SCORE_TOTAL_ACET')).toBe('2');
    expect(getScoreForTest(assessmentResult, 'TST-P-Reken-MiniToets-001', 'SCORE_TOTAL_WEIGHTED_ACET')).toBe('9');
    expect(getScoreForTest(assessmentResult, 'TST-P-Reken-MiniToets-001', 'SCORE_TOTAL__8001')).toBe('2');
    expect(getScoreForTest(assessmentResult, 'TST-P-Reken-MiniToets-001', 'SCORE_TOTAL_WEIGHTED__8001')).toBe('9');
    expect(getScoreForTest(assessmentResult, 'TST-P-Reken-MiniToets-001', 'SCORE_TOTAL__8060')).toBe('2');
    expect(getScoreForTest(assessmentResult, 'TST-P-Reken-MiniToets-001', 'SCORE_TOTAL_WEIGHTED__8060')).toBe('9');
    expect(getScoreForTest(assessmentResult, 'TST-P-Reken-MiniToets-001', 'SCORE_TOTAL__8063')).toBe('1');
    expect(getScoreForTest(assessmentResult, 'TST-P-Reken-MiniToets-001', 'SCORE_TOTAL_WEIGHTED__8063')).toBe('8');
  });

  /** Verify that the testresult scores are zero when all answers are incorrect */
  it('OutcomeProcessing_InCorrect_Answers', () => {
    const assessmentResult = addVariablesAndStartOutcomeProcessing('Test_Toets', 'AssessmentResult_Incorrect');

    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_TOTAL')).toBe('0');
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_TOTAL_WEIGHTED')).toBe('0');
  });

  /** BUG: https://github.com/Citolab/qti-scoring-engine/issues/1 */
  it('OutcomeProcessing_Replaces_Score', () => {
    const assessmentResult = addVariablesAndStartOutcomeProcessing('Test_Toets', 'AssessmentResult_Update_OutcomeVariable_With_Score');
    const numberOfOutcomeScoreTotalElements = findElementsByElementAndAttributeValue(
      assessmentResult.document,
      'outcomeVariable',
      'identifier',
      'SCORE_TOTAL',
    ).length;
    const numberOfOutcomeScoreElements = findElementsByElementAndAttributeValue(
      findElementByName(assessmentResult.document, 'testResult')!,
      'outcomeVariable',
      'identifier',
      'SCORE',
    ).length;

    expect(numberOfOutcomeScoreTotalElements).toBe(1);
    expect(numberOfOutcomeScoreElements).toBe(1);
  });

  it('OutcomeProcessing_Correct_BaseType', () => {
    const assessmentResultFloat = addVariablesAndStartOutcomeProcessing('Test_Toets_Float', 'AssessmentResult_BaseType_Check');
    const assessmentResultInteger = addVariablesAndStartOutcomeProcessing('Test_Toets', 'AssessmentResult_BaseType_Check');

    const baseTypeFloat = getAttributeValue(
      findElementsByElementAndAttributeValue(
        findElementByName(assessmentResultFloat.document, 'testResult')!,
        'outcomeVariable',
        'identifier',
        'SCORE',
      )[0]!,
      'baseType',
    );
    const baseTypeInteger = getAttributeValue(
      findElementsByElementAndAttributeValue(
        findElementByName(assessmentResultInteger.document, 'testResult')!,
        'outcomeVariable',
        'identifier',
        'SCORE',
      )[0]!,
      'baseType',
    );

    expect(baseTypeFloat).toBe('float');
    expect(baseTypeInteger).toBe('integer');
  });

  /** Verify that items with empty category are added to the total score of the session */
  it('ApplyOutcomeProcessing_Should_Include_Items_With_Empty_Categories_In_Total', () => {
    // arrange - act
    const assessmentResult = addVariablesAndStartOutcomeProcessing('Test_Toets', 'AssessmentResult_Add_OutcomeVariable');

    // assert
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_TOTAL')).toBe('2');
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_TOTAL_WEIGHTED')).toBe('6');
  });
});
