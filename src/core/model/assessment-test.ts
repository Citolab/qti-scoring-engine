import type { ConditionExpression, ExpressionFactory } from '../expressions/base.js';
import type { EngineLogger } from '../logger.js';
import { tryParseFloat } from '../numbers.js';
import {
  createElement,
  defaultNamespace,
  elements,
  findElementByName,
  findElementsByElementAndAttributeValue,
  findElementsByName,
  getAttributeValue,
  identifier,
  localName,
  rootElement,
  type ElementSpec,
} from '../xml.js';
import { QtiDocument, upgradeToQti3 } from './qti-document.js';
import { outcomeDeclarationToElement, toOutcomeDeclaration, type OutcomeDeclaration } from './variables.js';

export interface AssessmentItemRef {
  identifier: string;
  weights: Map<string, number>;
  categories: Set<string>;
}

export class AssessmentTest extends QtiDocument {
  outcomeDeclarations = new Map<string, OutcomeDeclaration>();
  assessmentItemRefs = new Map<string, AssessmentItemRef>();
  categories: string[] = [];
  calculatedOutcomes = new Set<string>();
  readonly expressions: ConditionExpression[] = [];

  get outcomeProcessingElement(): Element | null {
    return findElementByName(this.content, 'qti-outcome-processing');
  }

  constructor(logger: EngineLogger, assessmentTest: Document, expressionFactory: ExpressionFactory) {
    super(logger, assessmentTest);
    this.init(expressionFactory);
  }

  init(expressionFactory: ExpressionFactory): void {
    this.outcomeDeclarations = new Map();
    for (const element of findElementsByName(this.content, 'qti-outcome-declaration')) {
      const declaration = this.getOutcomeDeclaration(element);
      if (declaration && !this.outcomeDeclarations.has(declaration.identifier)) {
        this.outcomeDeclarations.set(declaration.identifier, declaration);
      }
    }

    this.assessmentItemRefs = new Map();
    for (const itemRefElement of findElementsByName(this.content, 'qti-assessment-item-ref')) {
      const weights = new Map<string, number>();
      for (const weight of findElementsByName(itemRefElement, 'qti-weight')) {
        const weightString = getAttributeValue(weight, 'value');
        // parse weight to float with invariant culture
        const weightValue = tryParseFloat(weightString);
        if (weightValue === null) {
          this.logger.error(`sourceId weight: ${weightString} cannot be parsed to int.`);
        } else if (!weights.has(identifier(weight))) {
          weights.set(identifier(weight), weightValue);
        }
      }
      const itemRef: AssessmentItemRef = {
        identifier: identifier(itemRefElement),
        weights,
        categories: new Set(getAttributeValue(itemRefElement, 'category').split(' ')),
      };
      if (!this.assessmentItemRefs.has(itemRef.identifier)) {
        this.assessmentItemRefs.set(itemRef.identifier, itemRef);
      }
    }
    this.categories = [...new Set([...this.assessmentItemRefs.values()].flatMap((itemRef) => [...itemRef.categories]))];

    const outcomeProcessing = this.outcomeProcessingElement;
    this.calculatedOutcomes = new Set(
      outcomeProcessing
        ? findElementsByName(outcomeProcessing, 'qti-set-outcome-value').map((element) => identifier(element))
        : [],
    );
    if (outcomeProcessing) {
      for (const child of elements(outcomeProcessing)) {
        // an unknown or unsupported rule comes back null; it is already logged
        const expression = expressionFactory.getConditionExpression(child, true);
        if (expression) {
          this.expressions.push(expression);
        }
      }
    }
  }

  /** Upgrades a document that is not wrapped in an AssessmentTest yet. */
  static upgrade(doc: Document): void {
    upgradeToQti3(doc);
  }
}

/** A qti-set-outcome-value that sums an outcome of the items, optionally weighted and by category. */
export interface SumTestVariables {
  identifier?: string;
  itemIdentifier?: string;
  weightIdentifier?: string | null;
  includedCategories?: string[] | null;
  excludedCategories?: string[] | null;
}

export function toSummedSetOutcomeElement(sum: SumTestVariables): ElementSpec {
  const attributes: Record<string, string> = { 'variable-identifier': sum.itemIdentifier ?? 'SCORE' };
  if (sum.includedCategories && sum.includedCategories.length > 0) {
    attributes['include-category'] = sum.includedCategories.join(' ');
  }
  if (sum.excludedCategories && sum.excludedCategories.length > 0) {
    attributes['exclude-category'] = sum.excludedCategories.join(' ');
  }
  if (sum.weightIdentifier) {
    attributes['weight-identifier'] = sum.weightIdentifier;
  }
  return {
    name: 'qti-set-outcome-value',
    attributes: { identifier: sum.identifier ?? 'SCORE' },
    children: [{ name: 'qti-sum', children: [{ name: 'qti-test-variables', attributes }] }],
  };
}

function addTestOutcome(
  assessmentTest: Document,
  outcomeIdentifier: string,
  weightIdentifier: string,
  includedCategories: string[] | null,
): void {
  let outcomeProcessing = findElementByName(assessmentTest, 'qti-outcome-processing');
  if (
    outcomeProcessing &&
    findElementsByElementAndAttributeValue(outcomeProcessing, 'qti-set-outcome-value', 'identifier', outcomeIdentifier)
      .length > 0
  ) {
    // the outcome already exists
    return;
  }
  const namespace = defaultNamespace(assessmentTest);
  const root = rootElement(assessmentTest);
  const sum: SumTestVariables = {
    identifier: outcomeIdentifier,
    weightIdentifier,
    includedCategories,
  };
  root.appendChild(
    createElement(assessmentTest, outcomeDeclarationToElement(toOutcomeDeclaration(0, outcomeIdentifier)), namespace),
  );
  if (!outcomeProcessing) {
    outcomeProcessing = createElement(assessmentTest, { name: 'qti-outcome-processing' }, namespace);
    root.appendChild(outcomeProcessing);
  }
  outcomeProcessing.appendChild(createElement(assessmentTest, toSummedSetOutcomeElement(sum), namespace));
}

/**
 * Adds a total and a weighted score of all items to a test, and the same per category:
 * SCORE_TOTAL, SCORE_TOTAL_WEIGHTED, SCORE_TOTAL_{category} and SCORE_TOTAL_WEIGHTED_{category}.
 * Outcomes the test already sets are left alone. Changes the document it is given, which is
 * upgraded to QTI 3 first when it is 2.x.
 */
export function addTotalAndCategoryScores(assessmentTest: Document): Document {
  if (localName(rootElement(assessmentTest)) === 'assessmentTest') {
    AssessmentTest.upgrade(assessmentTest);
  }
  addTestOutcome(assessmentTest, 'SCORE_TOTAL', '', null);
  addTestOutcome(assessmentTest, 'SCORE_TOTAL_WEIGHTED', 'WEIGHT', null);
  const categories = [
    ...new Set(
      findElementsByName(assessmentTest, 'qti-assessment-item-ref').flatMap((itemRef) =>
        getAttributeValue(itemRef, 'category').split(' '),
      ),
    ),
  ];
  for (const [prefix, weightIdentifier] of [
    ['SCORE_TOTAL', ''],
    ['SCORE_TOTAL_WEIGHTED', 'WEIGHT'],
  ] as const) {
    for (const category of categories) {
      addTestOutcome(assessmentTest, `${prefix}_${category}`, weightIdentifier, [category]);
    }
  }
  return assessmentTest;
}
