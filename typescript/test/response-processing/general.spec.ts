import { describe, expect, it } from 'vitest';
import { AssessmentItem } from '../../src/core/model/assessment-item.js';
import { AssessmentResult } from '../../src/core/model/assessment-result.js';
import type { ResponseProcessingOptions } from '../../src/core/options.js';
import { processResponses } from '../../src/core/processing/response-processor.js';
import { descendants, findElementsByElementAndAttributeValue } from '../../src/core/xml.js';
import {
  changeResponse,
  getDocument,
  getExpressionFactory,
  getScoreForItem,
  loggedTimes,
  parseXml,
  serialize,
  spyLogger,
} from '../helpers.js';

describe('GeneralTests', () => {
  const load = (assessmentResultFile: string, assessmentItemFile: string) => {
    const logger = spyLogger();
    const assessmentResult = new AssessmentResult(logger, getDocument(assessmentResultFile));
    const assessmentItem = new AssessmentItem(logger, getDocument(assessmentItemFile), getExpressionFactory());
    return { logger, assessmentResult, assessmentItem };
  };

  it('Rescore_Update_OutcomeVariable', () => {
    const { logger, assessmentResult, assessmentItem } = load('2x/ResponseProcessing/AssessmentResult_Update_OutcomeVariable.xml', '2x/ResponseProcessing/ITM-50066.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, 'ITM-50066', 'SCORE');
    expect(scoreValue).toBe('1');
  });

  /**
   * BUG: https://github.com/Citolab/qti-scoring-engine/issues/1
   */
  it('Rescore_Update_No_Double_Outcomes', () => {
    const { logger, assessmentResult, assessmentItem } = load('2x/ResponseProcessing/AssessmentResult_Update_OutcomeVariable.xml', '2x/ResponseProcessing/ITM-50066.xml');

    processResponses(assessmentItem, assessmentResult, logger);
    const itemResult = findElementsByElementAndAttributeValue(assessmentResult.document, 'itemResult', 'identifier', 'ITM-50066')[0];
    const numberOfOutcomeScoreTotalElements = findElementsByElementAndAttributeValue(itemResult!, 'outcomeVariable', 'identifier', 'SCORE').length;

    expect(numberOfOutcomeScoreTotalElements).toBe(1);
  });

  it('Rescore_Update_OutcomeVariable_Incorrect', () => {
    const { logger, assessmentResult, assessmentItem } = load('2x/ResponseProcessing/AssessmentResult_Update_OutcomeVariable.xml', '2x/ResponseProcessing/ITM-50066.xml');
    changeResponse(assessmentResult, 'ITM-50066', 'RESPONSE', 'A');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, 'ITM-50066', 'SCORE');
    expect(scoreValue).toBe('0');
  });

  it('Add_OutcomeVariable_Not_In_AssessmentResult', () => {
    const { logger, assessmentResult, assessmentItem } = load('2x/ResponseProcessing/AssessmentResult_Add_OutcomeVariable.xml', '2x/ResponseProcessing/ITM-50066.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, 'ITM-50066', 'SCORE');
    expect(scoreValue).toBe('1');
  });

  it('ResponseProcessing_No_Correct_Response', () => {
    const { logger, assessmentResult, assessmentItem } = load('2x/ResponseProcessing/AssessmentResult_Add_OutcomeVariable.xml', '2x/ResponseProcessing/ITM-50066_No_Correct_Response.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, 'ITM-50066', 'SCORE');
    expect(scoreValue).toBe('1');
  });

  it('NoResponseDeclaringDontChangeManualScore', () => {
    const { logger, assessmentResult, assessmentItem } = load('2x/OutcomeProcessing/AssessmentResult_Manual_Scored.xml', '2x/ResponseProcessing/IMS-examples/extended_text.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, 'extendedTextEntry', 'SCORE');
    expect(scoreValue).toBe('2');
  });

  it('No_Candidate_Response', () => {
    const { logger, assessmentResult, assessmentItem } = load('2x/ResponseProcessing/AssessmentResult_No_Candidate_Response.xml', '2x/ResponseProcessing/ITM-50069.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, 'ITM-50069', 'SCORE');
    expect(scoreValue).toBe('0');
  });

  /**
   * Verify that an exception is thrown when an item has interpolation but no identifier/variable can be found in the LookupOutcomeValue element
   */
  it('ResponseProcessing_Interpolation_LogsError_No_Identifier_In_LookupOutcomeValue', () => {
    const { logger, assessmentResult, assessmentItem } = load('2x/ResponseProcessing/AssessmentResult_Interpolation.xml', '2x/ResponseProcessing/083-Verklanking-Speciale-Tekens_No_Identifier_For_Variable_In_LookupOutcomeValue.xml');

    processResponses(assessmentItem, assessmentResult, logger);
    //No outcome identifier could be found for the raw score to use with interpolation.
    expect(loggedTimes(logger.error, 'No outcome identifier could be found for the raw score to use with interpolation.')).toBe(1);
  });

  it('ResponseProcessing_30_ExternalMachine', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/IMS-examples/assessment_result_external_machine.xml', '30/ResponseProcessing/IMS-examples/text-entry-qti3.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, 'textEntry', 'SCORE');
    expect(scoreValue).toBe('0.5');
  });

  it('ResponseProcessing_30_Human', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/IMS-examples/assessment_result_human.xml', '30/ResponseProcessing/IMS-examples/text-entry-qti3.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, 'textEntry', 'SCORE');
    // variable should be untouched when human scored
    expect(scoreValue).toBe('1');
  });

  it('ResponseProcessing_DST_Human', () => {
    const { logger, assessmentResult, assessmentItem } = load('2x/ResponseProcessing/AssessmentResult_DST_pap.xml', '2x/ResponseProcessing/ITM-equal.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, 'ITM-equal', 'SCORE');
    // variable should be untouched when human scored
    expect(scoreValue).toBe('1');
  });

  it('ResponseProcessing_DST_Raw_score', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/assessmentresult_DOE.xml', '30/ResponseProcessing/d3fc4cde-5dc0-451c-b2a5-3df3ba554e3e.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, '_d3fc4cde-5dc0-451c-b2a5-3df3ba554e3e', 'SCORE');
    const rawScore = getScoreForItem(assessmentResult, '_d3fc4cde-5dc0-451c-b2a5-3df3ba554e3e', 'RAWSCORE');
    // variable should be untouched when human scored
    expect(scoreValue).toBe('0');
    expect(rawScore).toBe('0');
  });

  it('ResponseProcessing_DOE_gapMatch', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/gap-match-result.xml', '30/ResponseProcessing/gap-match-item.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, '_gap_match', 'SCORE');
    const rawScore = getScoreForItem(assessmentResult, '_gap_match', 'RAWSCORE');
    // variable should be untouched when human scored
    expect(scoreValue).toBe('1');
    expect(rawScore).toBe('1');
  });

  it('ResponseProcessing_DOE_hotspot_correct_1', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/hs-result-correct-1.xml', '30/ResponseProcessing/hs.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, '_111', 'SCORE');
    expect(scoreValue).toBe('1');
  });

  it('ResponseProcessing_DOE_workaround_hotspot_correct_1', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/hs-result-correct-1.xml', '30/ResponseProcessing/hs-workaround.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, '_111', 'SCORE');
    expect(scoreValue).toBe('1');
  });

  it('ResponseProcessing_DOE_hotspot_correct_2', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/hs-result-correct-2.xml', '30/ResponseProcessing/hs.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, '_111', 'SCORE');
    expect(scoreValue).toBe('1');
  });

  it('ResponseProcessing_DOE_workaround_hotspot_correct_2', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/hs-result-correct-2.xml', '30/ResponseProcessing/hs-workaround.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, '_111', 'SCORE');
    expect(scoreValue).toBe('1');
  });

  it('ResponseProcessing_DOE_hotspot_incorrect_1', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/hs-result-incorrect-1.xml', '30/ResponseProcessing/hs.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, '_111', 'SCORE');
    expect(scoreValue).toBe('0');
  });

  it('ResponseProcessing_DOE_workaround_hotspot_incorrect_1', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/hs-result-incorrect-1.xml', '30/ResponseProcessing/hs-workaround.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, '_111', 'SCORE');
    expect(scoreValue).toBe('0');
  });

  it('ResponseProcessing_DOE_hotspot_incorrect_2', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/hs-result-incorrect-2.xml', '30/ResponseProcessing/hs.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, '_111', 'SCORE');
    expect(scoreValue).toBe('0');
  });

  it('ResponseProcessing_DOE_workaround_hotspot_incorrect_2', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/hs-result-incorrect-2.xml', '30/ResponseProcessing/hs-workaround.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, '_111', 'SCORE');
    expect(scoreValue).toBe('0');
  });

  it('ResponseProcessing_DOE_2gaps_correct_1', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/2gaps-result-correct-1.xml', '30/ResponseProcessing/2gaps.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, '_2gaps', 'SCORE');
    expect(scoreValue).toBe('1');
  });

  it('ResponseProcessing_DOE_2gaps_workaround_correct_1', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/2gaps-result-correct-1.xml', '30/ResponseProcessing/2gaps-workaround.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, '_2gaps', 'SCORE');
    expect(scoreValue).toBe('1');
  });

  it('ResponseProcessing_DOE_2gaps_correct_2', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/2gaps-result-correct-2.xml', '30/ResponseProcessing/2gaps.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, '_2gaps', 'SCORE');
    expect(scoreValue).toBe('1');
  });

  it('ResponseProcessing_DOE_2gaps_workaround_correct_2', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/2gaps-result-correct-2.xml', '30/ResponseProcessing/2gaps-workaround.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, '_2gaps', 'SCORE');
    expect(scoreValue).toBe('1');
  });

  it('ResponseProcessing_DOE_2gaps_incorrect_1', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/2gaps-result-incorrect-1.xml', '30/ResponseProcessing/2gaps.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, '_2gaps', 'SCORE');
    expect(scoreValue).toBe('0');
  });

  it('ResponseProcessing_DOE_2gaps_workaround_incorrect_1', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/2gaps-result-incorrect-1.xml', '30/ResponseProcessing/2gaps-workaround.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, '_2gaps', 'SCORE');
    expect(scoreValue).toBe('0');
  });

  it('ResponseProcessing_DOE_2gaps_incorrect_2', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/2gaps-result-incorrect-2.xml', '30/ResponseProcessing/2gaps.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, '_2gaps', 'SCORE');
    expect(scoreValue).toBe('0');
  });

  it('ResponseProcessing_DOE_2gaps_workaround_incorrect_2', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/2gaps-result-incorrect-2.xml', '30/ResponseProcessing/2gaps-workaround.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, '_2gaps', 'SCORE');
    expect(scoreValue).toBe('0');
  });

  it('ResponseProcessing_DOE_2gaps_incorrect_3', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/2gaps-result-incorrect-3.xml', '30/ResponseProcessing/2gaps.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, '_2gaps', 'SCORE');
    expect(scoreValue).toBe('0');
  });

  it('ResponseProcessing_DOE_2gaps_workaround_incorrect_3', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/2gaps-result-incorrect-3.xml', '30/ResponseProcessing/2gaps-workaround.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, '_2gaps', 'SCORE');
    expect(scoreValue).toBe('0');
  });

  it('ResponseProcessing_DOE_gapMatch_fout', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/gap-match-result-fout.xml', '30/ResponseProcessing/gap-match-item.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, '_gap_match', 'SCORE');
    const rawScore = getScoreForItem(assessmentResult, '_gap_match', 'RAWSCORE');
    // variable should be untouched when human scored
    expect(scoreValue).toBe('0');
    expect(rawScore).toBe('0');
  });

  it('ResponseProcessing_DOE_sum_all_correct', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/sum_result.xml', '30/ResponseProcessing/sum_item.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, '_sum', 'SCORE');
    expect(scoreValue).toBe('1');
  });

  it('ResponseProcessing_DOE_sum_3_correct', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/sum_result.xml', '30/ResponseProcessing/sum_item.xml');
    changeResponse(assessmentResult, '_sum', 'RESPONSE_1', 'fout');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, '_sum', 'SCORE');
    expect(scoreValue).toBe('0');
  });

  it('ResponseProcessing_DOE_sum_2_correct_different_result_file', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/sum_result_2.xml', '30/ResponseProcessing/sum_item.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, '_sum', 'SCORE');
    expect(scoreValue).toBe('0');
  });

  it('ResponseProcessing_DOE_sum_0_correct', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/sum_result.xml', '30/ResponseProcessing/sum_item.xml');
    changeResponse(assessmentResult, '_sum', 'RESPONSE_1', 'fout');
    changeResponse(assessmentResult, '_sum', 'RESPONSE_2', 'fout');
    changeResponse(assessmentResult, '_sum', 'RESPONSE_3', 'fout');
    changeResponse(assessmentResult, '_sum', 'RESPONSE_4', 'fout');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, '_sum', 'SCORE');
    expect(scoreValue).toBe('0');
  });

  it('ResponseProcessing_DOE_numeric_correct', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/result_numeric.xml', '30/ResponseProcessing/e726a093-a5dd-456e-8cc4-fd987cd05438.xml');
    processResponses(assessmentItem, assessmentResult, logger);
    const textScore = getScoreForItem(assessmentResult, '_e726a093-a5dd-456e-8cc4-fd987cd05438', 'RAWSCORE_RESPONSE1');
    const intScore = getScoreForItem(assessmentResult, '_e726a093-a5dd-456e-8cc4-fd987cd05438', 'RAWSCORE_RESPONSE2');
    const floatScore = getScoreForItem(assessmentResult, '_e726a093-a5dd-456e-8cc4-fd987cd05438', 'RAWSCORE_RESPONSE3');
    expect(textScore).toBe('1');
    expect(intScore).toBe('1');
    expect(floatScore).toBe('1');
  });

  it('ResponseProcessing_DOE_numeric_incorrect', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/result_numeric.xml', '30/ResponseProcessing/e726a093-a5dd-456e-8cc4-fd987cd05438.xml');
    changeResponse(assessmentResult, '_e726a093-a5dd-456e-8cc4-fd987cd05438', 'RESPONSE_1', 'fout!');
    changeResponse(assessmentResult, '_e726a093-a5dd-456e-8cc4-fd987cd05438', 'RESPONSE_2', '100cm');
    changeResponse(assessmentResult, '_e726a093-a5dd-456e-8cc4-fd987cd05438', 'RESPONSE_3', '2,14 denk ik');
    processResponses(assessmentItem, assessmentResult, logger);
    const textScore = getScoreForItem(assessmentResult, '_e726a093-a5dd-456e-8cc4-fd987cd05438', 'RAWSCORE_RESPONSE1');
    const intScore = getScoreForItem(assessmentResult, '_e726a093-a5dd-456e-8cc4-fd987cd05438', 'RAWSCORE_RESPONSE2');
    const floatScore = getScoreForItem(assessmentResult, '_e726a093-a5dd-456e-8cc4-fd987cd05438', 'RAWSCORE_RESPONSE3');
    expect(textScore).toBe('0');
    expect(intScore).toBe('0');
    expect(floatScore).toBe('0');
  });

  it('ResponseProcessing_DOE_numeric_as_string', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/result_numeric.xml', '30/ResponseProcessing/e726a093-a5dd-456e-8cc4-fd987cd05438.xml');
    changeResponse(assessmentResult, '_e726a093-a5dd-456e-8cc4-fd987cd05438', 'RESPONSE_3', '03,14');
    processResponses(assessmentItem, assessmentResult, logger);
    const floatScore = getScoreForItem(assessmentResult, '_e726a093-a5dd-456e-8cc4-fd987cd05438', 'RAWSCORE_RESPONSE3');
    expect(floatScore).toBe('1');
  });

  it('ResponseProcessing_DOE_numeric_without_removeAplhaNumerics', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/result_numeric.xml', '30/ResponseProcessing/e726a093-a5dd-456e-8cc4-fd987cd05438.xml');
    changeResponse(assessmentResult, '_e726a093-a5dd-456e-8cc4-fd987cd05438', 'RESPONSE_2', '100cm');
    changeResponse(assessmentResult, '_e726a093-a5dd-456e-8cc4-fd987cd05438', 'RESPONSE_3', '3,14 denk ik');
    processResponses(assessmentItem, assessmentResult, logger);
    const intScore = getScoreForItem(assessmentResult, '_e726a093-a5dd-456e-8cc4-fd987cd05438', 'RAWSCORE_RESPONSE2');
    const floatScore = getScoreForItem(assessmentResult, '_e726a093-a5dd-456e-8cc4-fd987cd05438', 'RAWSCORE_RESPONSE3');
    expect(intScore).toBe('0');
    expect(floatScore).toBe('0');
  });

  it('ResponseProcessing_DOE_numeric_with_removeAplhaNumerics', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/result_numeric.xml', '30/ResponseProcessing/e726a093-a5dd-456e-8cc4-fd987cd05438.xml');
    changeResponse(assessmentResult, '_e726a093-a5dd-456e-8cc4-fd987cd05438', 'RESPONSE_2', '100cm');
    changeResponse(assessmentResult, '_e726a093-a5dd-456e-8cc4-fd987cd05438', 'RESPONSE_3', '3,14 denk ik');
    const options: ResponseProcessingOptions = { stripAlphanumericsFromNumericResponses: true };
    processResponses(assessmentItem, assessmentResult, logger, options);
    const intScore = getScoreForItem(assessmentResult, '_e726a093-a5dd-456e-8cc4-fd987cd05438', 'RAWSCORE_RESPONSE2');
    const floatScore = getScoreForItem(assessmentResult, '_e726a093-a5dd-456e-8cc4-fd987cd05438', 'RAWSCORE_RESPONSE3');
    expect(intScore).toBe('1');
    expect(floatScore).toBe('1');
  });

  it('ResponseProcessing_DST_Raw_score_correct', () => {
    const { logger, assessmentResult, assessmentItem } = load('30/ResponseProcessing/assessmentresult_DOE.xml', '30/ResponseProcessing/d3fc4cde-5dc0-451c-b2a5-3df3ba554e3e.xml');
    changeResponse(assessmentResult, '_d3fc4cde-5dc0-451c-b2a5-3df3ba554e3e', 'RESPONSE', '_a65fab45-67d1-4bbd-92e0-47a8eef2d72b');
    processResponses(assessmentItem, assessmentResult, logger);
    const scoreValue = getScoreForItem(assessmentResult, '_d3fc4cde-5dc0-451c-b2a5-3df3ba554e3e', 'SCORE');
    const rawScore = getScoreForItem(assessmentResult, '_d3fc4cde-5dc0-451c-b2a5-3df3ba554e3e', 'RAWSCORE');
    // variable should be untouched when human scored
    expect(scoreValue).toBe('1');
    expect(rawScore).toBe('1');
  });

  it.each([
    ['30/ResponseProcessing/IMS-examples/assessment_result_external_machine.xml', '30/ResponseProcessing/IMS-examples/text-entry-qti3.xml'],
    ['2x/ResponseProcessing/AssessmentResult_Update_OutcomeVariable.xml', '2x/ResponseProcessing/ITM-50066.xml'],
  ])('ResponseProcessing_Should_Keep_Local_Namespace(%s, %s)', (assessmentResultFile, assessmentItemFile) => {
    const { logger, assessmentResult, assessmentItem } = load(assessmentResultFile, assessmentItemFile);

    const result = processResponses(assessmentItem, assessmentResult, logger);

    expect(result).not.toBeNull();

    // Empty xmlns check is done on the written XML, read back: //*[namespace-uri() = '' and local-name() != '']
    const rawXml = serialize(result.document);
    const xmlDoc = parseXml(rawXml);
    const nodesWithEmptyXmlns = descendants(xmlDoc).filter((element) => !element.namespaceURI);

    // No empty xmlns should be found
    expect(nodesWithEmptyXmlns).toHaveLength(0);
  });
});
