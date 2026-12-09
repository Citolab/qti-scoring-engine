import type { ProcessingContext } from '../../processing/context.js';
import { ConditionExpressionBase, type ExpressionFactory } from '../base.js';

/**
 * qti-pattern-match: whether a string matches the regular expression in the pattern
 * attribute. The pattern has to match the whole value, as XML Schema patterns do.
 */
export class PatternMatch extends ConditionExpressionBase {
  // the pattern comes from the item, so it is built once. The C# engine also guards against a
  // pattern that backtracks forever with a match timeout; JavaScript regular expressions have
  // no timeout, so that guard (and its log message) is dropped here.
  private regex: RegExp | null = null;
  private pattern = '';

  override init(element: Element, factory: ExpressionFactory): void {
    super.init(element, factory);
    this.pattern = this.getAttributeValue('pattern');
    if (this.pattern) {
      this.regex = buildRegex(this.pattern);
    }
  }

  execute(ctx: ProcessingContext): boolean {
    if (!this.regex) {
      ctx.logError(`qti-pattern-match has a missing or invalid pattern attribute: '${this.pattern}'`);
      return false;
    }
    if (this.expressions.length !== 1) {
      ctx.logError(`qti-pattern-match should have exactly one child expression, found: ${this.expressions.length}`);
      return false;
    }
    const baseValue = this.expressions[0]!.apply(ctx);
    if (baseValue?.value === null || baseValue?.value === undefined) {
      return false;
    }
    return this.regex.test(baseValue.value);
  }
}

/**
 * The pattern anchored at both ends. Unicode mode first, as .NET reads \p{..} classes; a
 * pattern that is only valid without it (such as an escaped character Unicode mode rejects)
 * is tried without flags. Null when it is not a valid pattern either way.
 */
function buildRegex(pattern: string): RegExp | null {
  try {
    return new RegExp(`^(?:${pattern})$`, 'u');
  } catch {
    try {
      return new RegExp(`^(?:${pattern})$`);
    } catch {
      return null;
    }
  }
}
