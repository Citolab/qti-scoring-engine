import type { EngineLogger } from '../logger.js';
import type { CustomOperator, ProcessingType } from '../model/types.js';
import { findParentElement, localName } from '../xml.js';
import type { ConditionExpression, ExpressionBase, ExpressionFactory, ValueExpression } from './base.js';
import { builtInCustomOperators, conditionExpressions, valueExpressions } from './registry.js';

/**
 * Which processing an element sits in, read from its ancestors - the same test
 * VariableProcessing uses to pick its implementation.
 */
export function getProcessingType(element: Element): ProcessingType {
  return findParentElement(element, 'qti-outcome-processing') ? 'outcomeProcessing' : 'responseProcessing';
}

export class DefaultExpressionFactory implements ExpressionFactory {
  private readonly customOperators: Map<string, CustomOperator>;

  /**
   * Each factory gets its own registry of custom operators: the built-in ones overlaid with
   * the caller's, so operators passed to one call never leak into another.
   */
  constructor(
    addedCustomOperators: Record<string, CustomOperator> | Map<string, CustomOperator> | null | undefined,
    private readonly logger: EngineLogger,
  ) {
    this.customOperators = new Map(builtInCustomOperators);
    const added = addedCustomOperators instanceof Map ? addedCustomOperators : Object.entries(addedCustomOperators ?? {});
    for (const [key, customOperator] of added) {
      // an added operator overrides a built-in one with the same key
      this.customOperators.set(key, customOperator);
    }
  }

  /** Expressions declare the processing they do not work in; there they are skipped, with an error. */
  private isSupportedIn(expression: ExpressionBase, element: Element): boolean {
    const processingType = getProcessingType(element);
    if (expression.unsupportedProcessingTypes.includes(processingType)) {
      this.logger.error(`${localName(element)} is not supported in ${processingType} and is skipped.`);
      return false;
    }
    return true;
  }

  getConditionExpression(element: Element, logErrorIfNotFound: boolean): ConditionExpression | null {
    const name = localName(element);
    const Expression = conditionExpressions.get(name);
    if (!Expression) {
      if (logErrorIfNotFound) {
        this.logger.error(`Cannot find condition expression with key: ${name}`);
      }
      return null;
    }
    const expression = new Expression();
    if (!this.isSupportedIn(expression, element)) {
      return null;
    }
    this.logger.info(`Setting up ${name}`);
    expression.init(element, this);
    return expression;
  }

  getValueExpression(element: Element, logErrorIfNotFound: boolean): ValueExpression | null {
    const name = localName(element);
    const Expression = valueExpressions.get(name);
    if (!Expression) {
      if (logErrorIfNotFound) {
        this.logger.error(`Cannot find value expression with key: ${name}`);
      }
      return null;
    }
    const expression = new Expression();
    if (!this.isSupportedIn(expression, element)) {
      return null;
    }
    this.logger.info(`Setting up ${name}`);
    expression.init(element, this);
    return expression;
  }

  getCustomOperator(definition: string): CustomOperator | null {
    const customOperator = this.customOperators.get(definition);
    if (customOperator) {
      return customOperator;
    }
    this.logger.error(`Cannot find customOperator with key: ${definition}`);
    return null;
  }
}
