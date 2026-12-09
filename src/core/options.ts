/** Options for response processing. */
export interface ResponseProcessingOptions {
  /**
   * A best effort to compare a response like "12 euro" as the number 12: everything that is
   * not a digit or the first dot is dropped before an integer or float is compared.
   */
  stripAlphanumericsFromNumericResponses?: boolean;
  /**
   * Fields for the QTI_CONTEXT record, by field identifier. The engine fills
   * candidateIdentifier and testIdentifier from the assessmentResult itself; everything else,
   * environmentIdentifier above all, is only known to the delivery engine. A field given here
   * overrides the one the engine worked out.
   */
  qtiContextFields?: Record<string, string> | null;
}
