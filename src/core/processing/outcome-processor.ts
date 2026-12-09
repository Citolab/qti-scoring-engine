import type { EngineLogger } from '../logger.js';
import type { AssessmentResult, TestResult } from '../model/assessment-result.js';
import type { AssessmentTest } from '../model/assessment-test.js';
import type { BaseValue } from '../model/types.js';
import { floatToBaseValue, outcomeVariableToBaseValue } from '../model/variables.js';
import { float32ToString, tryParseFloat } from '../numbers.js';
import { ProcessorContextBase } from './context.js';

export class OutcomeProcessorContext extends ProcessorContextBase {
  readonly assessmentTest: AssessmentTest;
  testResult: TestResult;

  constructor(assessmentResult: AssessmentResult, assessmentTest: AssessmentTest, logger: EngineLogger) {
    super(logger, assessmentResult);
    this.sessionIdentifier = `${assessmentTest?.identifier} - ${assessmentResult?.sourcedId}`;
    this.assessmentTest = assessmentTest;
    // Response declarations and variables stay empty: outcome and response processing share
    // the expressions, and so the shape of the context.
    // Copied rather than shared: resetOutcomes writes to it and the test is shared by every result.
    this.outcomeDeclarations = new Map(assessmentTest.outcomeDeclarations);
    if (!assessmentResult.testResults.has(assessmentTest.identifier)) {
      assessmentResult.addTestResult(assessmentTest.identifier);
    }
    this.testResult = assessmentResult.testResults.get(assessmentTest.identifier)!;
    this.outcomeVariables = this.testResult.outcomeVariables;
    this.calculatedOutcomes = new Set(assessmentTest.calculatedOutcomes);
    // the base class reads this from the result, which has no testResult yet on a first run
    this.setQtiContextField('testIdentifier', assessmentTest.identifier);

    this.resetOutcomes();
  }

  itemResultExists(itemIdentifier: string): boolean {
    return this.assessmentResult.itemResults.has(itemIdentifier);
  }

  /** An outcome of an item, weighted when a weight identifier is given. 0 when there is none. */
  getItemResultBaseValue(itemIdentifier: string, outcomeIdentifier: string, weightIdentifier: string): BaseValue | null {
    const itemResult = this.assessmentResult.itemResults.get(itemIdentifier);
    if (!itemResult) {
      this.logInformation(`Cannot find itemResult: ${itemIdentifier}`);
      return floatToBaseValue(0);
    }
    const outcome = itemResult.outcomeVariables.get(outcomeIdentifier);
    if (!outcome) {
      this.logInformation(`Cannot find outcome: ${outcomeIdentifier} in itemResult ${itemIdentifier}`);
      return floatToBaseValue(0);
    }
    const baseValue = outcomeVariableToBaseValue(outcome);
    // NULL (an empty container) has nothing to weigh
    if (baseValue && weightIdentifier) {
      const itemRef = this.assessmentTest.assessmentItemRefs.get(itemIdentifier);
      if (!itemRef) {
        this.logError(`Cannot find itemRef: ${itemIdentifier} to get weight`);
      } else if (!itemRef.weights.has(weightIdentifier)) {
        this.logError(`Cannot find weight: ${weightIdentifier} for item: ${itemIdentifier}`);
      } else {
        const weight = itemRef.weights.get(weightIdentifier)!;
        const value = tryParseFloat(baseValue.value);
        if (value !== null) {
          // float * float in C#
          baseValue.value = float32ToString(Math.fround(value * weight));
        }
      }
    }
    return baseValue;
  }
}

export function processOutcomes(
  assessmentTest: AssessmentTest,
  assessmentResult: AssessmentResult,
  logger: EngineLogger,
): AssessmentResult {
  const ctx = new OutcomeProcessorContext(assessmentResult, assessmentTest, logger);
  // reset everything that is recalculated
  for (const [identifier, outcome] of ctx.testResult.outcomeVariables) {
    if (ctx.calculatedOutcomes.has(identifier)) {
      outcome.value = 0;
    }
  }
  if (assessmentTest.expressions.length > 0) {
    for (const expression of assessmentTest.expressions) {
      expression.execute(ctx);
    }
    for (const outcomeIdentifier of [...ctx.calculatedOutcomes]) {
      assessmentResult.persistTestResultOutcome(assessmentTest.identifier, outcomeIdentifier);
    }
  } else {
    ctx.logInformation('No qti-outcome-processing found');
  }
  return ctx.assessmentResult;
}
