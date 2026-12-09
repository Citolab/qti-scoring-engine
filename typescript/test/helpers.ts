/**
 * The test helpers of the C# suite (TestHelper.cs and Extensions.cs), ported. The same specs
 * run in Node, where XML goes through @xmldom/xmldom, and in browsers, where the browser's own
 * DOMParser is used: `platform` picks the one that fits.
 */
import { vi, type Mock } from 'vitest';
import { browserPlatform } from '../src/browser.js';
import { universalPlatform } from '../src/universal.js';
import { createScoringEngine } from '../src/core/engine.js';
import { ConditionExpressionBase } from '../src/core/expressions/base.js';
import { DefaultExpressionFactory } from '../src/core/expressions/factory.js';
import { conditionExpressions } from '../src/core/expressions/registry.js';
import type { EngineLogger } from '../src/core/logger.js';
import { AssessmentItem } from '../src/core/model/assessment-item.js';
import { AssessmentResult, type ItemResult } from '../src/core/model/assessment-result.js';
import { AssessmentTest, addTotalAndCategoryScores } from '../src/core/model/assessment-test.js';
import type { BaseType, Cardinality } from '../src/core/model/types.js';
import {
  createVariable,
  outcomeVariableToElement,
  toVariable,
  type OutcomeDeclaration,
  type OutcomeVariable,
  type ResponseDeclaration,
  type ResponseVariable,
} from '../src/core/model/variables.js';
import { float32ToString } from '../src/core/numbers.js';
import type { ResponseProcessingOptions } from '../src/core/options.js';
import type { ProcessingContext } from '../src/core/processing/context.js';
import { OutcomeProcessorContext, processOutcomes } from '../src/core/processing/outcome-processor.js';
import { ResponseProcessorContext } from '../src/core/processing/response-processor.js';
import {
  createElement,
  defaultNamespace,
  findElementsByElementAndAttributeValue,
  findElementsByName,
  removeElement,
  rootElement,
  textValue,
  type XmlPlatform,
} from '../src/core/xml.js';

/** The XML platform of the environment the tests run in. */
export const platform: XmlPlatform =
  typeof window !== 'undefined' && typeof DOMParser !== 'undefined' ? browserPlatform : universalPlatform;

export const isBrowser = platform === browserPlatform;

/** The engine, bound to the platform of the environment. */
export const engine = createScoringEngine(platform);

// the fixtures folder at the root of the repository, shared with the C# and Python tests
const resources = import.meta.glob<string>('../../fixtures/**/*.xml', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** The text of a test resource, by its path below fixtures/: "2x/ResponseProcessing/1004.xml". */
export function loadResource(path: string): string {
  const key = `../../fixtures/${path.replace(/^Resources\//, '')}`;
  const text = resources[key];
  if (text === undefined) {
    throw new Error(`Test resource not found: ${path}`);
  }
  return text;
}

/**
 * Removes the text nodes that are only white space, as XDocument.Load and XDocument.Parse do
 * without LoadOptions.PreserveWhitespace. The C# tests read outcomes the engine left alone
 * (human scored ones) with XElement.Value, which then has no indentation in it.
 */
function dropWhitespaceNodes(node: Node): void {
  for (const child of [...Array.from(node.childNodes)]) {
    if (child.nodeType === 3 && !(child.nodeValue ?? '').trim()) {
      node.removeChild(child);
    } else if (child.nodeType === 1) {
      dropWhitespaceNodes(child);
    }
  }
}

function loadLikeXDocument(xml: string): Document {
  const doc = platform.parse(xml);
  dropWhitespaceNodes(doc);
  return doc;
}

/** A test resource, parsed: XDocument.Load(File.OpenRead(...)) in the C# tests. */
export function getDocument(path: string): Document {
  return loadLikeXDocument(loadResource(path));
}

/** XDocument.Parse. */
export function parseXml(xml: string): Document {
  return loadLikeXDocument(xml);
}

/** XElement.Parse: the root element of a fragment. */
export function parseElement(xml: string): Element {
  return rootElement(platform.parse(xml));
}

export function serialize(node: Node): string {
  return platform.serialize(node);
}

export type SpyLogger = EngineLogger & {
  info: Mock<(message: string) => void>;
  warn: Mock<(message: string) => void>;
  error: Mock<(message: string) => void>;
};

/** A logger to check what was logged: new Mock<ILogger>() in the C# tests. */
export function spyLogger(): SpyLogger {
  return { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
}

/** How many times a message containing `part` was logged by this method: mockLog.VerifyLog(...). */
export function loggedTimes(method: Mock<(message: string) => void>, part?: string): number {
  return method.mock.calls.filter(([message]) => part === undefined || String(message).includes(part)).length;
}

export function getExpressionFactory(logger: EngineLogger = spyLogger()): DefaultExpressionFactory {
  return new DefaultExpressionFactory(null, logger);
}

export function getBasicAssessmentResult(logger: EngineLogger = spyLogger()): AssessmentResult {
  return new AssessmentResult(
    logger,
    parseXml(
      '<assessmentResult xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns="http://www.imsglobal.org/xsd/imsqti_result_v2p2"><context sourcedId="900001" /></assessmentResult>',
    ),
  );
}

export function getDefaultResponseProcessingContextAndLogger(
  assessmentItem: AssessmentItem | null,
  options?: ResponseProcessingOptions | null,
): { context: ResponseProcessorContext; logger: SpyLogger } {
  const logger = spyLogger();
  const assessmentResult = getBasicAssessmentResult();
  if (assessmentItem) {
    const itemResult: ItemResult = {
      identifier: assessmentItem.identifier,
      outcomeVariables: new Map(),
      responseVariables: new Map(),
    };
    for (const outcomeDeclaration of assessmentItem.outcomeDeclarations.values()) {
      itemResult.outcomeVariables.set(outcomeDeclaration.identifier, toVariable(outcomeDeclaration));
    }
    assessmentResult.itemResults.set(itemResult.identifier, itemResult);
  }
  const context = new ResponseProcessorContext(logger, assessmentResult, assessmentItem, options);
  return { context, logger };
}

export function getDefaultResponseProcessingContext(assessmentItem: AssessmentItem | null): ResponseProcessorContext {
  return getDefaultResponseProcessingContextAndLogger(assessmentItem).context;
}

export function getDefaultOutcomeProcessingContext(assessmentTest: AssessmentTest): OutcomeProcessorContext {
  const context = new OutcomeProcessorContext(getBasicAssessmentResult(), assessmentTest, spyLogger());
  for (const outcomeDeclaration of assessmentTest.outcomeDeclarations.values()) {
    const outcome = createVariable(outcomeDeclaration);
    context.testResult.outcomeVariables.set(outcome.identifier, outcome);
  }
  return context;
}

export function createAssessmentItem(
  outcomes: OutcomeDeclaration[],
  responseDeclarations: ResponseDeclaration[] | null = null,
  itemIdentifier = 'ITM-12345',
): AssessmentItem {
  const logger = spyLogger();
  const doc = parseXml(
    `<assessmentItem xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xsi:schemaLocation="http://www.imsglobal.org/xsd/imsqti_v2p2 ../controlxsds/imsqti_v2p2p1.xsd" title="test" identifier="${itemIdentifier}" label="32fyz6" timeDependent="false" xmlns="http://www.imsglobal.org/xsd/imsqti_v2p2">\n<responseProcessing>\n</responseProcessing>\n</assessmentItem>`,
  );
  const assessmentItem = new AssessmentItem(logger, doc, new DefaultExpressionFactory(null, logger));
  assessmentItem.outcomeDeclarations = new Map(outcomes.map((o) => [o.identifier, o]));
  assessmentItem.responseDeclarations = new Map((responseDeclarations ?? []).map((r) => [r.identifier, r]));
  return assessmentItem;
}

export function createAssessmentTest(testIdentifier: string, outcomes: OutcomeDeclaration[]): AssessmentTest {
  const logger = spyLogger();
  const doc = parseXml(`<assessmentTest identifier="${testIdentifier}"><outcomeProcessing></outcomeProcessing></assessmentTest>`);
  const assessmentTest = new AssessmentTest(logger, doc, new DefaultExpressionFactory(null, logger));
  assessmentTest.outcomeDeclarations = new Map(outcomes.map((o) => [o.identifier, o]));
  return assessmentTest;
}

/** Runs the outcome processing of a test in Resources/2x/OutcomeProcessing on a result there. */
export function startOutcomeProcessing(
  assessmentTestName: string,
  assessmentResultName: string,
  logger: SpyLogger = spyLogger(),
  addVariables = false,
): AssessmentResult {
  const assessmentDoc = getDocument(`2x/OutcomeProcessing/${assessmentTestName}.xml`);
  // add total and category scores if they are not in the test already
  if (addVariables) {
    addTotalAndCategoryScores(assessmentDoc);
  }
  const assessmentTest = new AssessmentTest(logger, assessmentDoc, new DefaultExpressionFactory(null, logger));
  const assessmentResult = new AssessmentResult(logger, getDocument(`2x/OutcomeProcessing/${assessmentResultName}.xml`));
  return processOutcomes(assessmentTest, assessmentResult, logger);
}

export function addVariablesAndStartOutcomeProcessing(
  assessmentTestName: string,
  assessmentResultName: string,
  logger?: SpyLogger,
): AssessmentResult {
  return startOutcomeProcessing(assessmentTestName, assessmentResultName, logger, true);
}

/** A rule that always answers false, registered as "returnFalse". */
export class ReturnFalse extends ConditionExpressionBase {
  static init(): void {
    conditionExpressions.set('returnFalse', ReturnFalse);
  }
  execute(_ctx: ProcessingContext): boolean {
    return false;
  }
}

/** A rule that always answers true, registered as "returnTrue". */
export class ReturnTrue extends ConditionExpressionBase {
  static init(): void {
    conditionExpressions.set('returnTrue', ReturnTrue);
  }
  execute(_ctx: ProcessingContext): boolean {
    return true;
  }
}

// ---- Extensions.cs ----

function documentOf(result: AssessmentResult | Document): Document {
  return result instanceof AssessmentResult ? result.document : result;
}

function firstValueText(element: Element | undefined): string | null {
  return element ? textValue(element) : null;
}

/** The text of an outcome of an itemResult; null when there is none. */
export function getScoreForItem(
  assessmentResult: AssessmentResult | Document,
  itemIdentifier: string,
  outcomeIdentifier: string,
): string | null {
  const itemResult = findElementsByElementAndAttributeValue(documentOf(assessmentResult), 'itemResult', 'identifier', itemIdentifier)[0];
  const outcomeVariable = itemResult
    ? findElementsByElementAndAttributeValue(itemResult, 'outcomeVariable', 'identifier', outcomeIdentifier)[0]
    : undefined;
  return firstValueText(outcomeVariable);
}

/** The text of an outcome of a testResult; null when there is none. */
export function getScoreForTest(
  assessmentResult: AssessmentResult | Document,
  testIdentifier: string,
  outcomeIdentifier: string,
): string | null {
  const testResult = findElementsByElementAndAttributeValue(documentOf(assessmentResult), 'testResult', 'identifier', testIdentifier)[0];
  const outcomeVariable = testResult
    ? findElementsByElementAndAttributeValue(testResult, 'outcomeVariable', 'identifier', outcomeIdentifier)[0]
    : undefined;
  return firstValueText(outcomeVariable);
}

function setText(element: Element, text: string): void {
  while (element.firstChild) {
    element.removeChild(element.firstChild);
  }
  element.appendChild(element.ownerDocument.createTextNode(text));
}

/** Changes the first value of a response, in the document and, for an AssessmentResult, in its model. */
export function changeResponse(
  assessmentResult: AssessmentResult | Document,
  itemId: string,
  responseIdentifier: string,
  newValue: string,
): void {
  const itemResult = findElementsByElementAndAttributeValue(documentOf(assessmentResult), 'itemResult', 'identifier', itemId)[0];
  if (!itemResult) {
    return;
  }
  const responseVariable = findElementsByElementAndAttributeValue(itemResult, 'responseVariable', 'identifier', responseIdentifier)[0];
  const value = responseVariable ? findElementsByName(responseVariable, 'value')[0] : undefined;
  if (value) {
    setText(value, newValue);
  }
  if (assessmentResult instanceof AssessmentResult) {
    const variable = assessmentResult.itemResults.get(itemId)?.responseVariables.get(responseIdentifier);
    if (variable) {
      variable.value = newValue;
    }
  }
}

export function removeItemResult(assessmentResult: Document, itemId: string): void {
  const itemResult = findElementsByElementAndAttributeValue(assessmentResult, 'itemResult', 'identifier', itemId)[0];
  if (itemResult) {
    removeElement(itemResult);
  }
}

/** Sets an outcome of an itemResult and writes the itemResult again. */
export function changeItemResult(
  result: AssessmentResult,
  itemIdentifier: string,
  value: string,
  outcomeIdentifier = 'SCORE',
): AssessmentResult {
  const itemResult = result.itemResults.get(itemIdentifier);
  if (itemResult) {
    const currentOutcome = itemResult.outcomeVariables.get(outcomeIdentifier);
    if (currentOutcome) {
      currentOutcome.value = value;
    }
    const currentItemResult = findElementsByElementAndAttributeValue(result.document, 'itemResult', 'identifier', itemIdentifier)[0];
    if (currentItemResult) {
      removeElement(currentItemResult);
    }
    result.root.appendChild(itemResultToElement(result, itemResult));
  }
  return result;
}

/** The itemResult element of the C# ItemResult.ToElement(): identifier, sessionStatus and datestamp only. */
function itemResultToElement(result: AssessmentResult, itemResult: ItemResult): Element {
  return createElement(
    result.document,
    {
      name: 'itemResult',
      attributes: {
        identifier: itemResult.identifier,
        sessionStatus: 'final',
        datestamp: new Date().toISOString().slice(0, 19),
      },
    },
    defaultNamespace(result.document),
  );
}

/** A qti-response-if (or else-if/else) whose condition is `result`, setting `identifier` to `value`. */
export function getElementWithValue(result: boolean, value: string, identifier: string): Element {
  const gte1 = result ? 1 : 0;
  return parseElement(
    `<qti-response-if><qti-gte><qti-base-value base-type="float">${gte1}</qti-base-value><qti-base-value base-type="float">1</qti-base-value></qti-gte><qti-set-outcome-value identifier="${identifier}"><qti-base-value base-type="string">${value}</qti-base-value></qti-set-outcome-value></qti-response-if>`,
  );
}

export function toResponseVariable(value: string, identifier = 'RESPONSE'): ResponseVariable {
  return { identifier, baseType: 'float', cardinality: 'single', value };
}

export function toOutcomeVariable(value: number, identifier = 'SCORE'): OutcomeVariable {
  return { identifier, baseType: 'float', cardinality: 'single', value: float32ToString(value) };
}

export function addItemResult(assessmentResult: AssessmentResult, itemIdentifier: string): AssessmentResult {
  if (!assessmentResult.itemResults.has(itemIdentifier)) {
    assessmentResult.itemResults.set(itemIdentifier, {
      identifier: itemIdentifier,
      outcomeVariables: new Map(),
      responseVariables: new Map(),
    });
  }
  return assessmentResult;
}

export function addCandidateResponse(
  assessmentResult: AssessmentResult,
  itemIdentifier: string,
  responseIdentifier: string,
  value: string,
  baseType: BaseType,
  cardinality: Cardinality,
): AssessmentResult {
  return addCandidateResponses(assessmentResult, itemIdentifier, responseIdentifier, [value], baseType, cardinality);
}

export function addCandidateResponses(
  assessmentResult: AssessmentResult,
  itemIdentifier: string,
  responseIdentifier: string,
  values: string[],
  baseType: BaseType,
  cardinality: Cardinality,
): AssessmentResult {
  addItemResult(assessmentResult, itemIdentifier);
  const itemResult = assessmentResult.itemResults.get(itemIdentifier)!;
  const existing = itemResult.responseVariables.get(responseIdentifier);
  if (!existing) {
    itemResult.responseVariables.set(
      responseIdentifier,
      cardinality === 'single'
        ? { baseType, cardinality, identifier: responseIdentifier, value: values[0] ?? null }
        : { baseType, cardinality, identifier: responseIdentifier, values },
    );
  } else if (values.length === 1) {
    existing.value = values[0] ?? null;
  } else {
    existing.values = values;
  }
  const doc = assessmentResult.document;
  const namespace = defaultNamespace(doc);
  const oldElement = findElementsByElementAndAttributeValue(doc, 'itemResult', 'identifier', itemIdentifier)[0];
  if (oldElement) {
    removeElement(oldElement);
  }
  const itemResultElement = itemResultToElement(assessmentResult, itemResult);
  const responseVariable = createElement(
    doc,
    {
      name: 'responseVariable',
      attributes: { identifier: responseIdentifier, cardinality, baseType },
      children: [{ name: 'candidateResponse', children: values.map((value) => ({ name: 'value', text: value })) }],
    },
    namespace,
  );
  itemResultElement.appendChild(responseVariable);
  assessmentResult.root.appendChild(itemResultElement);
  // this replaces the element the itemResult was pointing at, so re-register it
  itemResult.sourceElement = itemResultElement;
  return assessmentResult;
}

export { outcomeVariableToElement };
