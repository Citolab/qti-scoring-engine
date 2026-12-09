import { describe, expect, it } from 'vitest';
import { identifier, rootElement } from '../src/core/xml.js';
import { changeResponse, engine, getDocument, getScoreForItem, removeItemResult, spyLogger } from './helpers.js';

const packageFolder = '2x/QTI-Packages/RW';

// DirectoryInfo.GetFiles("*.xml") of each folder, in order; listed here because the specs also
// run in browsers, where there is no file system.
const assessmentResultFiles = ['result1.xml'];
const assessmentItemFiles = ['72757.xml', '72759.xml', '72784.xml', '72833.xml'];
const assessmentTestFiles = ['RW_E7_4ITM.xml'];

function loadPackage() {
  const assessmentResults = assessmentResultFiles.map((file) => getDocument(`${packageFolder}/AssessmentResults/${file}`));
  const assessmentItems = assessmentItemFiles.map((file) => getDocument(`${packageFolder}/Items/${file}`));
  const assessmentTest = assessmentTestFiles.map((file) => getDocument(`${packageFolder}/Test/${file}`))[0]!;
  return { assessmentResults, assessmentItems, assessmentTest };
}

const itemIdentifier = (doc: Document | undefined): string => identifier(rootElement(doc!));

describe('InterfaceTest', () => {
  it('ResponseProcessingTest', () => {
    const logger = spyLogger();
    const { assessmentResults, assessmentItems } = loadPackage();

    const scoredAssessmentResults = engine.processResponses({
      assessmentItems,
      assessmentResults,
      logger,
    });

    const result1 = getScoreForItem(scoredAssessmentResults[0]!, itemIdentifier(assessmentItems[0]), 'SCORE');
    const result2 = getScoreForItem(scoredAssessmentResults[0]!, itemIdentifier(assessmentItems[1]), 'SCORE');
    const result3 = getScoreForItem(scoredAssessmentResults[0]!, itemIdentifier(assessmentItems[2]), 'SCORE');
    const result4 = getScoreForItem(scoredAssessmentResults[0]!, itemIdentifier(assessmentItems[3]), 'SCORE');

    expect(result1).toBe('1');
    expect(result2).toBe('1');
    expect(result3).toBe('1');
    expect(result4).toBe('1');
  });

  it('ResponseProcessingTest2Incorrect', () => {
    const logger = spyLogger();
    const { assessmentResults, assessmentItems } = loadPackage();

    // make first response incorrect
    changeResponse(assessmentResults[0]!, itemIdentifier(assessmentItems[0]), 'RESPONSE', '1');
    // remove itemResult from second
    removeItemResult(assessmentResults[0]!, itemIdentifier(assessmentItems[1]));

    const scoredAssessmentResults = engine.processResponses({
      assessmentItems,
      assessmentResults,
      logger,
    });

    const result1 = getScoreForItem(scoredAssessmentResults[0]!, itemIdentifier(assessmentItems[0]), 'SCORE');
    const result2 = getScoreForItem(scoredAssessmentResults[0]!, itemIdentifier(assessmentItems[1]), 'SCORE');
    const result3 = getScoreForItem(scoredAssessmentResults[0]!, itemIdentifier(assessmentItems[2]), 'SCORE');
    const result4 = getScoreForItem(scoredAssessmentResults[0]!, itemIdentifier(assessmentItems[3]), 'SCORE');

    expect(result1).toBe('0');
    expect(result2).toBeNull();
    expect(result3).toBe('1');
    expect(result4).toBe('1');
  });

  it('OutcomeProcessingTest', () => {
    const logger = spyLogger();
    const { assessmentResults, assessmentTest } = loadPackage();

    engine.processOutcomes({
      assessmentTest,
      assessmentResults,
      logger,
    });
  });
});
