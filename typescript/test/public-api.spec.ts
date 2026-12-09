import { describe, expect, it } from 'vitest';
import * as browserEntry from '../src/browser.js';
import * as universalEntry from '../src/universal.js';
import { getDocument, getScoreForItem, isBrowser, loadResource } from './helpers.js';

const item = '2x/ResponseProcessing/ITM-50066_Multiple_Keys.xml';
const result = '2x/ResponseProcessing/AssessmentResult_Multiple_Responses_01.xml';

// In a browser both entries work; in Node only the universal one has a parser.
const entries = isBrowser
  ? ([
      ['browser', browserEntry],
      ['universal', universalEntry],
    ] as const)
  : ([['universal', universalEntry]] as const);

describe.each(entries)('the %s entry', (_name, api) => {
  it('scores results handed in as strings', () => {
    const [scored] = api.processResponses({
      assessmentItems: [loadResource(item)],
      assessmentResults: [loadResource(result)],
    });
    expect(getScoreForItem(scored!, 'ITM-50066', 'SCORE')).toBe('1');
  });

  it('scores results handed in as documents, and leaves those alone', () => {
    const assessmentResult = getDocument(result);
    const before = api.serialize(assessmentResult);
    const [scored] = api.processResponses({
      assessmentItems: [getDocument(item)],
      assessmentResults: [assessmentResult],
    });
    expect(getScoreForItem(scored!, 'ITM-50066', 'SCORE')).toBe('1');
    expect(api.serialize(assessmentResult)).toBe(before);
  });

  it('writes the scored result back to XML', () => {
    const [scored] = api.processResponses({
      assessmentItems: [loadResource(item)],
      assessmentResults: [loadResource(result)],
    });
    const xml = api.serialize(scored!);
    const reparsed = api.parse(xml);
    expect(getScoreForItem(reparsed, 'ITM-50066', 'SCORE')).toBe('1');
  });

  it('throws a ScoringEngineError on XML that does not parse', () => {
    expect(() => api.parse('<assessmentResult><itemResult></assessmentResult>')).toThrow(api.ScoringEngineError);
  });

  it('throws a ScoringEngineError when the items are missing', () => {
    expect(() =>
      api.processResponses({ assessmentResults: [] } as unknown as Parameters<typeof api.processResponses>[0]),
    ).toThrow(api.ScoringEngineError);
  });
});
