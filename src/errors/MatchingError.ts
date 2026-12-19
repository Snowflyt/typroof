import { TyproofError } from './TyproofError.ts';

/**
 * Error thrown when a test file uses a matcher that has no analyzer, e.g., a matcher of a plugin
 * that the config does not list.
 */
export class MatchingError extends TyproofError {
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
