import { describe, expect, it } from 'vitest';
import { AssessmentResult } from '../../src/core/model/assessment-result.js';
import { AssessmentTest } from '../../src/core/model/assessment-test.js';
import { processOutcomes } from '../../src/core/processing/outcome-processor.js';
import { changeItemResult, getDocument, getExpressionFactory, getScoreForTest, spyLogger, startOutcomeProcessing } from '../helpers.js';

/** Loads a test and a result of Resources/2x/OutcomeProcessing, as the C# tests do inline. */
function load(testName: string, resultName: string) {
  const logger = spyLogger();
  const assessmentTest = new AssessmentTest(logger, getDocument(`2x/OutcomeProcessing/${testName}.xml`), getExpressionFactory());
  const assessmentResult = new AssessmentResult(logger, getDocument(`2x/OutcomeProcessing/${resultName}.xml`));
  return { logger, assessmentTest, assessmentResult };
}

describe('SumTestVariablesTests', () => {
  it('Outcome_All_Correct', () => {
    // arrange - act
    const assessmentResult = startOutcomeProcessing('Test_Toets_TestVariables', 'AssessmentResult_Correct');
    // assert
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE')).toBe('2');
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_CAT_1')).toBe('1');
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_CAT_2')).toBe('1');
  });

  it('Outcome_All_Correct_Weight', () => {
    // arrange - act
    const assessmentResult = startOutcomeProcessing('Test_Toets_TestVariables_Weight', 'AssessmentResult_Correct');
    // assert
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE')).toBe('1');
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_CAT_1')).toBe('1');
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_CAT_2')).toBe('0');
  });

  it('Outcome_All_Incorrect_Weight', () => {
    // arrange
    const { logger, assessmentTest, assessmentResult } = load('Test_Toets_TestVariables_Weight', 'AssessmentResult_Correct');
    changeItemResult(assessmentResult, 'ITM-SN02945', '0');
    changeItemResult(assessmentResult, 'ITM-SN02946', '0');
    // act
    processOutcomes(assessmentTest, assessmentResult, logger);
    // assert
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE')).toBe('0');
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_CAT_1')).toBe('0');
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_CAT_2')).toBe('0');
  });

  it('Outcome_All_Incorrect', () => {
    // arrange
    const { logger, assessmentTest, assessmentResult } = load('Test_Toets_TestVariables', 'AssessmentResult_Correct');
    changeItemResult(assessmentResult, 'ITM-SN02945', '0');
    changeItemResult(assessmentResult, 'ITM-SN02946', '0');
    // act
    processOutcomes(assessmentTest, assessmentResult, logger);
    // assert
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE')).toBe('0');
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_CAT_1')).toBe('0');
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_CAT_2')).toBe('0');
  });

  it('Outcome_All_CorrectAndInCorrect', () => {
    // arrange
    const { logger, assessmentTest, assessmentResult } = load('Test_Toets_TestVariables', 'AssessmentResult_Correct');
    changeItemResult(assessmentResult, 'ITM-SN02945', '0');
    changeItemResult(assessmentResult, 'ITM-SN02946', '1');
    // act
    processOutcomes(assessmentTest, assessmentResult, logger);
    // assert
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE')).toBe('1');
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_CAT_1')).toBe('0');
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_CAT_2')).toBe('1');
  });

  it('Outcome_All_CorrectAndInCorrect_Weight', () => {
    // arrange
    const { logger, assessmentTest, assessmentResult } = load('Test_Toets_TestVariables_Weight', 'AssessmentResult_Correct');
    changeItemResult(assessmentResult, 'ITM-SN02945', '0');
    changeItemResult(assessmentResult, 'ITM-SN02946', '1');
    // act
    processOutcomes(assessmentTest, assessmentResult, logger);
    // assert
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE')).toBe('0');
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_CAT_1')).toBe('0');
    expect(getScoreForTest(assessmentResult, 'TST-Test_toets', 'SCORE_CAT_2')).toBe('0');
  });
});
