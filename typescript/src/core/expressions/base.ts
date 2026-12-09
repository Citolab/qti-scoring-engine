import type { ProcessingContext } from '../processing/context.js';
import type { BaseValue, CustomOperator, ProcessingType } from '../model/types.js';
import { attributeMap, elements } from '../xml.js';

/** Builds the expression for an element, as ExpressionFactory does in the C# engine. */
export interface ExpressionFactory {
  getConditionExpression(element: Element, logErrorIfNotFound: boolean): ConditionExpression | null;
  getValueExpression(element: Element, logErrorIfNotFound: boolean): ValueExpression | null;
  getCustomOperator(definition: string): CustomOperator | null;
}

export interface ExpressionBase {
  init(element: Element, factory: ExpressionFactory): void;
  /** The processing this expression does not work in; the factory skips it there. */
  readonly unsupportedProcessingTypes: readonly ProcessingType[];
}

/** A rule or a condition: something that runs and answers true or false. */
export interface ConditionExpression extends ExpressionBase {
  execute(ctx: ProcessingContext): boolean;
}

/** An expression that results in a value; null is NULL. */
export interface ValueExpression extends ExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null;
}

export type ConditionExpressionConstructor = new () => ConditionExpression;
export type ValueExpressionConstructor = new () => ValueExpression;

/**
 * The base of rules and conditions. Its children are built twice, once as conditions and once
 * as values, and each list keeps the ones that are of that kind - an element can only be one.
 */
export abstract class ConditionExpressionBase implements ConditionExpression {
  get unsupportedProcessingTypes(): readonly ProcessingType[] {
    return [];
  }

  protected expressions: ValueExpression[] = [];
  protected conditionalExpressions: ConditionExpression[] = [];
  protected attributes = new Map<string, string>();

  abstract execute(ctx: ProcessingContext): boolean;

  init(element: Element, factory: ExpressionFactory): void {
    const children = elements(element);
    this.conditionalExpressions = children
      .map((child) => factory.getConditionExpression(child, false))
      .filter((expression): expression is ConditionExpression => expression !== null);
    this.expressions = children
      .map((child) => factory.getValueExpression(child, false))
      .filter((expression): expression is ValueExpression => expression !== null);
    this.attributes = attributeMap(element);
  }

  /** The value of an attribute by its exact local name; '' when it is not there. */
  getAttributeValue(name: string): string {
    return this.attributes.get(name) ?? '';
  }
}

/** The base of expressions that result in a value. */
export abstract class ValueExpressionBase implements ValueExpression {
  get unsupportedProcessingTypes(): readonly ProcessingType[] {
    return [];
  }

  protected expressions: ValueExpression[] = [];
  protected attributes = new Map<string, string>();

  abstract apply(ctx: ProcessingContext): BaseValue | null;

  init(element: Element, factory: ExpressionFactory): void {
    this.expressions = elements(element)
      .map((child) => factory.getValueExpression(child, true))
      .filter((expression): expression is ValueExpression => expression !== null);
    this.attributes = attributeMap(element);
  }

  /** The value of an attribute by its exact local name; '' when it is not there. */
  getAttributeValue(name: string): string {
    return this.attributes.get(name) ?? '';
  }
}
