import type { EngineLogger } from '../logger.js';
import type { ProcessingContext } from '../processing/context.js';
import {
  cloneDocument,
  createElement,
  defaultNamespace,
  findElementByName,
  findElementsByElementAndAttributeValue,
  findElementsByName,
  getAttributeValue,
  identifier,
  removeXData,
  replaceWith,
  rootElement,
  textValue,
  type ElementSpec,
} from '../xml.js';
import { toRecordFields } from './records.js';
import { toBaseType, toCardinality } from './types.js';
import {
  outcomeValueToString,
  outcomeVariableToElement,
  toVariable,
  type OutcomeVariable,
  type ResponseVariable,
} from './variables.js';

/** An itemResult or a testResult. */
export interface QtiResult {
  identifier: string;
  responseVariables: Map<string, ResponseVariable>;
  outcomeVariables: Map<string, OutcomeVariable>;
  /**
   * The element this result was read from, kept so writing an outcome back does not have to
   * rescan the whole assessmentResult document to find it again.
   */
  sourceElement?: Element | null;
}

export type ItemResult = QtiResult;
export type TestResult = QtiResult;

/** UTC now, as DateTime.UtcNow.ToString("s"): 2026-12-09T13:20:36. */
function datestamp(): string {
  return new Date().toISOString().slice(0, 19);
}

function resultElement(name: 'itemResult' | 'testResult', resultIdentifier: string): ElementSpec {
  return {
    name,
    attributes: { identifier: resultIdentifier ?? '', sessionStatus: 'final', datestamp: datestamp() },
  };
}

/**
 * An assessmentResult being scored. It works on a copy: the document handed in is never
 * changed. `document` is the copy, with the outcomes the engine wrote.
 */
export class AssessmentResult {
  readonly document: Document;
  testResults = new Map<string, TestResult>();
  itemResults = new Map<string, ItemResult>();
  sourcedId: string | null;

  constructor(
    private readonly logger: EngineLogger,
    assessmentResult: Document,
  ) {
    this.document = cloneDocument(assessmentResult);
    const context = findElementByName(this.document, 'context');
    this.sourcedId = context ? getAttributeValue(context, 'sourcedId') : null;
    this.initItemResults();
    this.initTestResults();
  }

  get root(): Element {
    return rootElement(this.document);
  }

  private get namespace(): string | null {
    return defaultNamespace(this.document);
  }

  initItemResults(): void {
    this.itemResults = this.readResults('itemResult');
  }

  initTestResults(): void {
    this.testResults = this.readResults('testResult');
  }

  private readResults(name: string): Map<string, QtiResult> {
    const results = new Map<string, QtiResult>();
    for (const element of findElementsByName(this.root, name)) {
      const result = this.getResult(element);
      if (results.has(result.identifier)) {
        this.logger.warn(`${this.sourcedId}: more than one ${name} has identifier: ${result.identifier}. Using the first.`);
        continue;
      }
      results.set(result.identifier, result);
    }
    return results;
  }

  addItemResult(itemIdentifier: string): void {
    const element = createElement(this.document, resultElement('itemResult', itemIdentifier), this.namespace);
    this.itemResults.set(itemIdentifier, {
      identifier: itemIdentifier,
      outcomeVariables: new Map(),
      responseVariables: new Map(),
      sourceElement: element,
    });
    this.root.appendChild(element);
  }

  addTestResult(testIdentifier: string): void {
    const element = createElement(this.document, resultElement('testResult', testIdentifier), this.namespace);
    this.testResults.set(testIdentifier, {
      identifier: testIdentifier,
      outcomeVariables: new Map(),
      responseVariables: new Map(),
      sourceElement: element,
    });
    this.root.appendChild(element);
  }

  /**
   * The element of a result. Results built by a caller rather than read from the document have
   * none yet, so it is looked up once and then kept.
   */
  private getResultElement(result: QtiResult, name: string): Element | null {
    if (!result.sourceElement) {
      result.sourceElement = findElementsByElementAndAttributeValue(this.document, name, 'identifier', result.identifier)[0] ?? null;
    }
    return result.sourceElement;
  }

  private outcomeElement(outcome: OutcomeVariable): Element {
    return createElement(this.document, outcomeVariableToElement(outcome), this.namespace);
  }

  persistItemResultOutcome(itemIdentifier: string, outcomeIdentifier: string, ctx: ProcessingContext): void {
    // add an itemResult if there is no result yet.
    if (!this.itemResults.has(itemIdentifier)) {
      this.addItemResult(itemIdentifier);
    }
    const itemResult = this.itemResults.get(itemIdentifier)!;
    const itemResultElement = this.getResultElement(itemResult, 'itemResult');
    const outcome = itemResult.outcomeVariables.get(outcomeIdentifier);
    if (!outcome) {
      // there is no outcome for this variable: add one
      const outcomeDeclaration = ctx.outcomeDeclarations.get(outcomeIdentifier);
      if (!outcomeDeclaration) {
        this.logger.error(`${this.sourcedId}: cannot find outcome declaration: ${outcomeIdentifier} to write`);
        return;
      }
      const newOutcomeVariable = toVariable(outcomeDeclaration);
      if (outcomeDeclaration.cardinality === 'single') {
        const defaultValue = outcomeValueToString(outcomeDeclaration.defaultValue);
        newOutcomeVariable.value = !defaultValue?.trim() ? '0' : defaultValue;
      }
      itemResult.outcomeVariables.set(outcomeIdentifier, newOutcomeVariable);
      itemResultElement?.appendChild(this.outcomeElement(newOutcomeVariable));
      return;
    }
    const outcomeVariableElement = itemResultElement
      ? findElementsByElementAndAttributeValue(itemResultElement, 'outcomeVariable', 'identifier', outcome.identifier)[0]
      : undefined;
    if (!outcomeVariableElement) {
      itemResultElement?.appendChild(this.outcomeElement(outcome));
    } else if (getAttributeValue(outcomeVariableElement, 'external-scored') === 'human') {
      // leave human scored outcomes alone
    } else {
      replaceWith(outcomeVariableElement, this.outcomeElement(outcome));
    }
  }

  persistTestResultOutcome(testIdentifier: string, outcomeIdentifier: string): void {
    const testResult = this.testResults.get(testIdentifier);
    const outcome = testResult?.outcomeVariables.get(outcomeIdentifier);
    if (!testResult || !outcome) {
      this.logger.error(`${this.sourcedId}: - Cannot find testresult: ${testIdentifier} outcome: ${outcomeIdentifier} `);
      return;
    }
    const testResultElement = this.getResultElement(testResult, 'testResult');
    if (!testResultElement) {
      this.logger.error(
        `${this.sourcedId}: - testResult: ${testIdentifier} has no element to write outcome: ${outcomeIdentifier} to.`,
      );
      return;
    }
    const outcomeVariableElement = findElementsByElementAndAttributeValue(
      testResultElement,
      'outcomeVariable',
      'identifier',
      outcome.identifier,
    )[0];
    if (outcomeVariableElement) {
      replaceWith(outcomeVariableElement, this.outcomeElement(outcome));
    } else {
      testResultElement.appendChild(this.outcomeElement(outcome));
    }
  }

  private getResult(element: Element): QtiResult {
    const warn = (message: string) => this.logger.warn(message);
    const outcomeVariables = new Map<string, OutcomeVariable>();
    for (const outcomeVariable of findElementsByName(element, 'outcomeVariable')) {
      const cardinality = toCardinality(getAttributeValue(outcomeVariable, 'cardinality'));
      const isRecord = cardinality === 'record';
      const isContainer = cardinality === 'multiple' || cardinality === 'ordered';
      const valueElements = findElementsByName(outcomeVariable, 'value');
      const variable: OutcomeVariable = {
        identifier: identifier(outcomeVariable),
        baseType: toBaseType(getAttributeValue(outcomeVariable, 'baseType'), warn),
        cardinality,
        fields: isRecord ? toRecordFields(valueElements, this.logger) : null,
        // a container has one value element per member
        values: isContainer ? valueElements.map((v) => removeXData(textValue(v))) : null,
        value: isRecord || isContainer ? null : valueElements[0] ? removeXData(textValue(valueElements[0])) : null,
      };
      if (!outcomeVariables.has(variable.identifier)) {
        outcomeVariables.set(variable.identifier, variable);
      }
    }
    const responseVariables = new Map<string, ResponseVariable>();
    for (const responseVariable of findElementsByName(element, 'responseVariable')) {
      const valueElements = findElementsByName(responseVariable, 'value');
      const values = valueElements.map((v) => removeXData(textValue(v)));
      const cardinality = toCardinality(getAttributeValue(responseVariable, 'cardinality'));
      const isRecord = cardinality === 'record';
      const variable: ResponseVariable = {
        identifier: identifier(responseVariable),
        baseType: toBaseType(getAttributeValue(responseVariable, 'baseType'), warn),
        cardinality,
        fields: isRecord ? toRecordFields(valueElements, this.logger) : null,
        value: isRecord ? null : values.join('&'),
        values: isRecord ? null : values,
      };
      if (!responseVariables.has(variable.identifier)) {
        responseVariables.set(variable.identifier, variable);
      }
    }
    return { identifier: identifier(element), sourceElement: element, outcomeVariables, responseVariables };
  }
}
