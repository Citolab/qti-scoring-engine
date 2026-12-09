import { describe, expect, it } from 'vitest';
import { createScoringEngine } from '../../src/core/engine.js';
import type { AssessmentResult } from '../../src/core/model/assessment-result.js';
import type { BaseValue, CustomOperator } from '../../src/core/model/types.js';
import { findElementByName, findElementsByName, getAttributeValue, identifier, rootElement } from '../../src/core/xml.js';
import {
  addCandidateResponse,
  engine,
  getBasicAssessmentResult,
  getDocument,
  getScoreForItem,
  loadResource,
  loggedTimes,
  parseXml,
  platform,
  removeItemResult,
  serialize,
  spyLogger,
} from '../helpers.js';

/**
 * The AssessmentItem/AssessmentTest and the expression tree built from them are shared by
 * every result being scored. These cover that one result's processing cannot change what
 * another result scores.
 *
 * The C# engine could also score in parallel (ProcessParallel). The TS engine has no such
 * option: the parallel tests are ported as sequential ones that check the same results and
 * the same isolation.
 */
describe('ConcurrencyAndIsolationTests', () => {
  const PackageFolder = '2x/QTI-Packages/RW';
  const ExpectedScores = ['1', '1', '1', '1'];

  // The item files of the package, as the C# test lists the folder: sorted by name.
  const itemFiles = Object.keys(
    import.meta.glob('../../../fixtures/2x/QTI-Packages/RW/Items/*.xml', { query: '?raw', import: 'default' }),
  )
    .map((key) => key.replace(/^.*\/Items\//, ''))
    .sort();

  const Items = (): Document[] => itemFiles.map((file) => getDocument(`${PackageFolder}/Items/${file}`));

  /** One result document per candidate, each tagged with its own sourcedId. */
  const Results = (count: number): Document[] => {
    const source = loadResource(`${PackageFolder}/AssessmentResults/result1.xml`);
    return Array.from({ length: count }, (_, i) => {
      const doc = parseXml(source);
      findElementByName(doc, 'context')!.setAttribute('sourcedId', `candidate-${String(i).padStart(3, '0')}`);
      return doc;
    });
  };

  const ScoresOf = (result: Document, items: Document[]): Array<string | null> =>
    items.map((item) => getScoreForItem(result, identifier(rootElement(item)), 'SCORE'));

  const SourcedIdOf = (result: Document): string => getAttributeValue(findElementByName(result, 'context')!, 'sourcedId');

  it('ParallelProcessingKeepsTheOrderItWasGiven', () => {
    const items = Items();
    const results = Results(50);
    const expectedOrder = results.map(SourcedIdOf);

    // no ProcessParallel in TS: the order of a (sequential) run is checked instead
    const scored = engine.processResponses({
      assessmentItems: items,
      assessmentResults: results,
      logger: spyLogger(),
    });

    expect(scored.map(SourcedIdOf)).toEqual(expectedOrder);
  });

  it('ParallelProcessingScoresTheSameAsSerial', () => {
    const logger = spyLogger();

    // no ProcessParallel in TS: two separate runs over fresh documents must score the same
    const serial = engine.processResponses({
      assessmentItems: Items(),
      assessmentResults: Results(50),
      logger,
    });
    const parallel = engine.processResponses({
      assessmentItems: Items(),
      assessmentResults: Results(50),
      logger,
    });

    const items = Items();
    expect(parallel.length).toBe(serial.length);
    for (let i = 0; i < serial.length; i++) {
      expect(ScoresOf(serial[i]!, items)).toEqual(ExpectedScores);
      expect(ScoresOf(parallel[i]!, items)).toEqual(ScoresOf(serial[i]!, items));
    }
  });

  it('EveryResultIsScoredIndependentlyOfTheOnesBeforeIt', () => {
    // the expression tree is reused across results; a value cached or mutated inside it
    // would show up as the later results drifting away from the first.
    const items = Items();
    const scored = engine.processResponses({
      assessmentItems: items,
      assessmentResults: Results(25),
      logger: spyLogger(),
    });

    for (const result of scored) {
      expect(ScoresOf(result, items)).toEqual(ExpectedScores);
    }
  });

  /** Replaces whatever it is registered for with a value that will never match. */
  const NeverMatches: CustomOperator = (values: Array<BaseValue | null>): BaseValue | null => {
    const value = values[0] ?? null;
    if (value !== null) {
      value.value = 'this-will-never-match';
    }
    return value;
  };

  it('CustomOperatorsDoNotLeakIntoAnotherEngine', () => {
    const logger = spyLogger();
    const item = getDocument('2x/ResponseProcessing/CustomOperators.xml');

    const WithResponse = (): AssessmentResult => {
      const result = getBasicAssessmentResult();
      addCandidateResponse(result, 'ITM-1', 'RESPONSE', 'tést', 'string', 'single');
      return result;
    };

    // engine A overrides a built-in operator so its answer is wrong on purpose
    const overridden = createScoringEngine(platform).processResponses({
      assessmentItems: [parseXml(serialize(item))],
      assessmentResults: [WithResponse().document],
      logger,
      customOperators: { 'depcp:ToAscii': NeverMatches },
    });
    expect(getScoreForItem(overridden[0]!, 'ITM-1', 'SCORE')).toBe('0');

    // engine B registers nothing, so it must still see the built-in operator
    const builtIn = createScoringEngine(platform).processResponses({
      assessmentItems: [parseXml(serialize(item))],
      assessmentResults: [WithResponse().document],
      logger,
    });
    expect(getScoreForItem(builtIn[0]!, 'ITM-1', 'SCORE')).toBe('1');
  });

  it('OnlyItemsTheCandidateAnsweredAreProcessed', () => {
    // Response processing is driven from the result's itemResults rather than from the
    // full item list; an item with no itemResult must still be left completely alone.
    const items = Items();
    const answered = identifier(rootElement(items[0]!));
    const skipped = identifier(rootElement(items[1]!));

    const results = Results(1);
    expect(results).toHaveLength(1);
    const result = results[0]!;
    removeItemResult(result, skipped);

    const scored = engine.processResponses({
      assessmentItems: items,
      assessmentResults: [result],
      logger: spyLogger(),
    });

    expect(getScoreForItem(scored[0]!, answered, 'SCORE')).toBe('1');
    expect(getScoreForItem(scored[0]!, skipped, 'SCORE')).toBeNull();
    // and no empty itemResult was invented for it
    expect(findElementsByName(scored[0]!, 'itemResult').some((e) => identifier(e) === skipped)).toBe(false);
  });

  it('DuplicateItemIdentifiersAreReportedAndTheFirstIsUsed', () => {
    const items = Items();
    const duplicated = [...items, parseXml(serialize(items[0]!))];
    const log = spyLogger();

    const scored = engine.processResponses({
      assessmentItems: duplicated,
      assessmentResults: Results(1),
      logger: log,
    });

    expect(ScoresOf(scored[0]!, items)).toEqual(ExpectedScores);
    expect(loggedTimes(log.warn)).toBeGreaterThanOrEqual(1);
  });

  /**
   * Sets an outcome that has no outcomeDeclaration. ResetOutcomes then has to add the
   * declaration, which is the write that used to land in the shared AssessmentItem.
   */
  const ItemSettingAnUndeclaredOutcome = `<assessmentItem xmlns="http://www.imsglobal.org/xsd/imsqti_v2p2" identifier="ITM-RACE" title="race" timeDependent="false">
  <responseDeclaration identifier="RESPONSE" cardinality="single" baseType="string">
    <correctResponse><value>test</value></correctResponse>
  </responseDeclaration>
  <outcomeDeclaration identifier="SCORE" cardinality="single" baseType="float">
    <defaultValue><value>0</value></defaultValue>
  </outcomeDeclaration>
  <responseProcessing>
    <responseCondition>
      <responseIf>
        <match><variable identifier="RESPONSE"/><correct identifier="RESPONSE"/></match>
        <setOutcomeValue identifier="SCORE"><baseValue baseType="float">1</baseValue></setOutcomeValue>
        <setOutcomeValue identifier="UNDECLARED"><baseValue baseType="float">7</baseValue></setOutcomeValue>
      </responseIf>
    </responseCondition>
  </responseProcessing>
</assessmentItem>`;

  it('AnUndeclaredOutcomeIsAddedPerResultNotToTheSharedItem', () => {
    // The AssessmentItem is built once and shared by every result. Adding the missing
    // declaration to it changed it for the results after the first.
    // (C# ran this with ProcessParallel = true; the TS engine runs it sequentially.)
    const results = Array.from({ length: 200 }, () => {
      const result = getBasicAssessmentResult();
      addCandidateResponse(result, 'ITM-RACE', 'RESPONSE', 'test', 'string', 'single');
      return result.document;
    });

    const scored = engine.processResponses({
      assessmentItems: [parseXml(ItemSettingAnUndeclaredOutcome)],
      assessmentResults: results,
      logger: spyLogger(),
    });

    for (const result of scored) {
      expect(getScoreForItem(result, 'ITM-RACE', 'SCORE')).toBe('1');
      expect(getScoreForItem(result, 'ITM-RACE', 'UNDECLARED')).toBe('7');
    }
  });

  it('CustomOperatorsPassedOnALaterCallAreNotIgnored', () => {
    const logger = spyLogger();
    const item = getDocument('2x/ResponseProcessing/CustomOperators.xml');
    const sameEngine = createScoringEngine(platform);

    const Run = (operators: Record<string, CustomOperator>): Document[] => {
      const result = getBasicAssessmentResult();
      addCandidateResponse(result, 'ITM-1', 'RESPONSE', 'tést', 'string', 'single');
      return sameEngine.processResponses({
        assessmentItems: [parseXml(serialize(item))],
        assessmentResults: [result.document],
        logger,
        customOperators: operators,
      });
    };

    // the same engine instance, first without an override and then with one
    expect(getScoreForItem(Run({})[0]!, 'ITM-1', 'SCORE')).toBe('1');
    expect(getScoreForItem(Run({ 'depcp:ToAscii': NeverMatches })[0]!, 'ITM-1', 'SCORE')).toBe('0');
  });
});
