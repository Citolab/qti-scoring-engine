import { describe, expect, it } from 'vitest';
import type { BaseValue } from '../src/core/model/types.js';
import type { ResponseProcessingOptions } from '../src/core/options.js';
import { elements, getAttributeValue, localName, rootElement, textValue } from '../src/core/xml.js';
import {
  createAssessmentItem,
  engine,
  getDefaultResponseProcessingContext,
  getExpressionFactory,
  loadResource,
  parseElement,
  parseXml,
} from './helpers.js';
import { addTotalAndCategoryScores } from '../src/core/model/assessment-test.js';

/**
 * The conformance cases at the root of the repository, shared with the C# and Python packages.
 * The C# engine wrote their expected values (dotnet/Conformance); this engine must score every
 * case the same. See conformance/README.md.
 */
interface ScoringCase {
  description: string;
  processing: 'responses' | 'outcomes' | 'both';
  items?: string[];
  test?: string;
  /** Adds SCORE_TOTAL and the category scores to the test before scoring. */
  addTotalAndCategoryScores?: boolean;
  /** Result files to score, or candidates whose responses are in the case. */
  results?: string[];
  candidates?: Candidate[];
  options?: ResponseProcessingOptions;
  expected?: Record<string, unknown>;
}

interface ResponseJson {
  baseType: string;
  cardinality: string;
  value?: string | null;
  values?: string[];
}

/** A candidate's responses by item and response identifier, with the outcome values they score. */
interface Candidate {
  description: string;
  responses: Record<string, Record<string, ResponseJson>>;
  expected?: unknown;
}

/** Expressions on their own, with their results: see conformance/README.md. */
interface ExpressionCase {
  description: string;
  processing: 'expressions';
  expressions: { description: string; expression: string; expected?: unknown }[];
}

type ConformanceCase = ScoringCase | ExpressionCase;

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

/** A value as the C# generator writes it: base type, cardinality, then value, values or fields. */
function valueJson(value: BaseValue | null): unknown {
  if (!value) return null;
  const json: Record<string, unknown> = { baseType: value.baseType };
  if (value.cardinality != null) json.cardinality = value.cardinality;
  if (value.value != null) json.value = value.value;
  if (value.values != null) json.values = value.values;
  if (value.fields != null) {
    json.fields = Object.fromEntries(
      [...value.fields.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([key, field]) => [key, valueJson(field)]),
    );
  }
  return json;
}

/** An expression on its own, in the response processing of an item without declarations. */
function evaluate(expressionXml: string): unknown {
  const context = getDefaultResponseProcessingContext(createAssessmentItem([], null, 'ITM-EXPRESSION'));
  const factory = getExpressionFactory();
  const element = parseElement(expressionXml);
  const condition = factory.getConditionExpression(element, false);
  if (condition) return condition.execute(context);
  const expression = factory.getValueExpression(element, false);
  if (!expression) throw new Error(`Not an expression: ${localName(element)}`);
  return valueJson(expression.apply(context));
}

function escapeXml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** The assessment result of a candidate, as the C# generator builds it (CandidateResult). */
function candidateResult(responses: Candidate['responses']): string {
  const itemResults = Object.entries(responses).map(([item, variables]) => {
    const responseVariables = Object.entries(variables).map(([identifier, variable]) => {
      const values = variable.values ?? (variable.value != null ? [variable.value] : []);
      const valueElements = values.map((value) => `<value>${escapeXml(value)}</value>`).join('');
      return `<responseVariable identifier="${identifier}" cardinality="${variable.cardinality}" baseType="${variable.baseType}"><candidateResponse>${valueElements}</candidateResponse></responseVariable>`;
    });
    return `<itemResult identifier="${item}" sessionStatus="final">${responseVariables.join('')}</itemResult>`;
  });
  return `<assessmentResult xmlns="http://www.imsglobal.org/xsd/imsqti_result_v2p2"><context sourcedId="900001"/>${itemResults.join('')}</assessmentResult>`;
}

function run(conformanceCase: ScoringCase, results?: string[]): Document[] {
  // the fixtures as text, the way most callers pass them
  const assessmentResults = results ?? (conformanceCase.results ?? []).map(loadResource);
  const assessmentItems = (conformanceCase.items ?? []).map(loadResource);
  let assessmentTest: string | Document | null = conformanceCase.test ? loadResource(conformanceCase.test) : null;
  if (assessmentTest && conformanceCase.addTotalAndCategoryScores) {
    assessmentTest = addTotalAndCategoryScores(parseXml(assessmentTest));
  }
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
  const scoringCases = entries.filter((entry): entry is [string, ScoringCase] => entry[1].processing !== 'expressions');
  const scoring = scoringCases.filter(([, c]) => !c.candidates);
  const candidates = scoringCases.flatMap(([name, c]) =>
    (c.candidates ?? []).map((candidate) => [`${name}: ${candidate.description}`, c, candidate] as const),
  );
  const expressions = entries
    .filter((entry): entry is [string, ExpressionCase] => entry[1].processing === 'expressions')
    .flatMap(([name, c]) => c.expressions.map((e) => [`${name}: ${e.description}`, e] as const));

  it('finds the cases', () => {
    expect(scoring.length).toBeGreaterThan(0);
    expect(expressions.length).toBeGreaterThan(0);
    expect(candidates.length).toBeGreaterThan(0);
  });

  it.each(candidates)('%s', (_name, conformanceCase, candidate) => {
    expect(candidate).toHaveProperty('expected');
    const [scored] = run(conformanceCase, [candidateResult(candidate.responses)]);
    expect(outcomes(scored!)).toEqual(candidate.expected);
  });

  it.each(expressions)('%s', (_name, entry) => {
    expect(entry).toHaveProperty('expected');
    expect(evaluate(entry.expression)).toEqual(entry.expected);
  });

  it.each(scoring)('%s', (_name, conformanceCase) => {
    const scored = run(conformanceCase);
    const actual = Object.fromEntries((conformanceCase.results ?? []).map((path, i) => [path, outcomes(scored[i]!)]));
    expect(actual).toEqual(conformanceCase.expected);
  });
});
