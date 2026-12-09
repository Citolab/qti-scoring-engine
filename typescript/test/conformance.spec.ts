import { describe, expect, it } from 'vitest';
import type { ResponseProcessingOptions } from '../src/core/options.js';
import { elements, getAttributeValue, localName, rootElement, textValue } from '../src/core/xml.js';
import { engine, loadResource } from './helpers.js';

/**
 * The conformance cases at the root of the repository, shared with the C# and Python packages.
 * The C# engine wrote their expected values (dotnet/Conformance); this engine must score every
 * case the same. See conformance/README.md.
 */
interface ConformanceCase {
  description: string;
  processing: 'responses' | 'outcomes' | 'both';
  items?: string[];
  test?: string;
  results: string[];
  options?: ResponseProcessingOptions;
  expected: Record<string, unknown>;
}

const cases = import.meta.glob<ConformanceCase>('../../conformance/cases/*.json', {
  eager: true,
  import: 'default',
});

type JsonValue = string | string[] | Record<string, string> | null;

/** The value of an outcome variable, as the C# generator writes it. */
function outcomeValue(outcomeVariable: Element): JsonValue {
  const values = elements(outcomeVariable).filter((el) => localName(el) === 'value');
  switch (outcomeVariable.getAttribute('cardinality')) {
    case 'record':
      return Object.fromEntries(values.map((value) => [getAttributeValue(value, 'fieldIdentifier'), textValue(value)]));
    case 'multiple':
    case 'ordered':
      return values.map(textValue);
    default:
      if (values.length === 0) return null;
      return values.length === 1 ? textValue(values[0]!) : values.map(textValue);
  }
}

/** The outcome variables of every item and test result, by identifier. */
function outcomes(assessmentResult: Document) {
  const collect = (name: string) => {
    const byIdentifier: Record<string, Record<string, JsonValue>> = {};
    for (const result of elements(rootElement(assessmentResult)).filter((el) => localName(el) === name)) {
      const values: Record<string, JsonValue> = {};
      for (const outcome of elements(result).filter((el) => localName(el) === 'outcomeVariable')) {
        values[outcome.getAttribute('identifier') ?? ''] = outcomeValue(outcome);
      }
      byIdentifier[result.getAttribute('identifier') ?? ''] = values;
    }
    return byIdentifier;
  };
  const testResults = collect('testResult');
  return {
    itemResults: collect('itemResult'),
    ...(Object.keys(testResults).length > 0 ? { testResults } : {}),
  };
}

function run(conformanceCase: ConformanceCase): Document[] {
  // the fixtures as text, the way most callers pass them
  const assessmentResults = conformanceCase.results.map(loadResource);
  const assessmentItems = (conformanceCase.items ?? []).map(loadResource);
  const assessmentTest = conformanceCase.test ? loadResource(conformanceCase.test) : null;
  const options = conformanceCase.options ?? null;
  switch (conformanceCase.processing) {
    case 'responses':
      return engine.processResponses({ assessmentItems, assessmentResults }, options);
    case 'outcomes':
      return engine.processOutcomes({ assessmentTest: assessmentTest!, assessmentResults });
    default:
      return engine.processResponsesAndOutcomes({ assessmentItems, assessmentTest: assessmentTest!, assessmentResults }, options);
  }
}

describe('conformance', () => {
  const entries = Object.entries(cases).map(([path, c]) => [path.replace(/^.*\/|\.json$/g, ''), c] as const);

  it('finds the cases', () => {
    expect(entries.length).toBeGreaterThan(0);
  });

  it.each(entries)('%s', (_name, conformanceCase) => {
    const scored = run(conformanceCase);
    const actual = Object.fromEntries(conformanceCase.results.map((path, i) => [path, outcomes(scored[i]!)]));
    expect(actual).toEqual(conformanceCase.expected);
  });
});
