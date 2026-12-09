import type { EngineLogger } from '../logger.js';
import type { AssessmentResult } from '../model/assessment-result.js';
import type { BaseValue } from '../model/types.js';
import {
  toVariable,
  type OutcomeDeclaration,
  type OutcomeVariable,
  type ResponseDeclaration,
  type ResponseVariable,
} from '../model/variables.js';
import { findElementByName, getAttributeValue } from '../xml.js';

/** What an expression can read and write while it runs. */
export interface ProcessingContext {
  responseDeclarations: Map<string, ResponseDeclaration>;
  outcomeDeclarations: Map<string, OutcomeDeclaration>;
  responseVariables: Map<string, ResponseVariable>;
  outcomeVariables: Map<string, OutcomeVariable>;
  /**
   * Variables the delivery engine provides rather than the result, QTI_CONTEXT above all.
   * qti-variable falls back to these when a response or outcome variable does not match.
   */
  contextVariables: Map<string, BaseValue>;
  calculatedOutcomes: Set<string>;

  logInformation(message: string): void;
  logWarning(message: string): void;
  logError(message: string): void;
}

export const QTI_CONTEXT_IDENTIFIER = 'QTI_CONTEXT';

export abstract class ProcessorContextBase implements ProcessingContext {
  protected sessionIdentifier = '';

  responseDeclarations = new Map<string, ResponseDeclaration>();
  outcomeDeclarations = new Map<string, OutcomeDeclaration>();
  responseVariables = new Map<string, ResponseVariable>();
  outcomeVariables = new Map<string, OutcomeVariable>();
  contextVariables = new Map<string, BaseValue>();
  calculatedOutcomes = new Set<string>();

  constructor(
    protected readonly logger: EngineLogger,
    readonly assessmentResult: AssessmentResult,
  ) {
    this.initQtiContext();
  }

  /**
   * QTI_CONTEXT is the record the delivery engine is expected to provide. What is known of it
   * here comes from the assessmentResult: the candidate it is of and the test it belongs to.
   * Fields that are unknown are left out, so qti-field-value returns NULL for them rather than
   * an empty string.
   */
  private initQtiContext(): void {
    const fields = new Map<string, BaseValue>();
    setField(fields, 'candidateIdentifier', this.assessmentResult?.sourcedId);
    setField(fields, 'testIdentifier', this.assessmentResult?.testResults.keys().next().value);
    const contextElement = this.assessmentResult ? findElementByName(this.assessmentResult.document, 'context') : null;
    setField(
      fields,
      'environmentIdentifier',
      contextElement ? getAttributeValue(contextElement, 'environmentIdentifier', 'environment-identifier') : null,
    );
    this.contextVariables.set(QTI_CONTEXT_IDENTIFIER, {
      identifier: QTI_CONTEXT_IDENTIFIER,
      baseType: 'identifier',
      cardinality: 'record',
      fields,
    });
  }

  /**
   * Adds or replaces a field of QTI_CONTEXT. An empty value removes the field, because a field
   * that is not there is NULL and a field that is there but empty is not.
   */
  protected setQtiContextField(fieldIdentifier: string, value: string | null | undefined): void {
    const qtiContext = this.contextVariables.get(QTI_CONTEXT_IDENTIFIER);
    if (qtiContext?.fields) {
      setField(qtiContext.fields, fieldIdentifier, value);
    }
  }

  protected resetOutcomes(): void {
    for (const calculatedOutcome of this.calculatedOutcomes) {
      this.outcomeVariables.delete(calculatedOutcome);
      if (!this.outcomeDeclarations.has(calculatedOutcome)) {
        // this is tricky but probably is ok in most cases. Therefore log a warning.
        this.logWarning(`outcome declaration: ${calculatedOutcome} does not exist. Adding value and continue`);
        this.outcomeDeclarations.set(calculatedOutcome, {
          identifier: calculatedOutcome,
          baseType: 'float',
          cardinality: 'single',
        });
      }
      const variable = toVariable(this.outcomeDeclarations.get(calculatedOutcome)!);
      this.outcomeVariables.set(variable.identifier, variable);
    }
  }

  logInformation(message: string): void {
    this.logger.info(`${this.sessionIdentifier}: ${message}`);
  }

  logWarning(message: string): void {
    this.logger.warn(`${this.sessionIdentifier}: ${message}`);
  }

  logError(message: string): void {
    this.logger.error(`${this.sessionIdentifier}: ${message}`);
  }
}

function setField(fields: Map<string, BaseValue>, fieldIdentifier: string, value: string | null | undefined): void {
  if (!value) {
    fields.delete(fieldIdentifier);
    return;
  }
  fields.set(fieldIdentifier, {
    identifier: fieldIdentifier,
    baseType: 'identifier',
    cardinality: 'single',
    value,
  });
}
