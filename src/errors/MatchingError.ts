/**
 * Error thrown when a matcher has no analyzer registered.
 */
export class MatchingError extends Error {
  constructor(
    message?: string,
    ...restArgs: ConstructorParameters<ErrorConstructor> extends [string?, ...infer RestArgs] ?
      RestArgs
    : []
  ) {
    super(message, ...restArgs);
    this.name = 'MatchingError';
  }
}
