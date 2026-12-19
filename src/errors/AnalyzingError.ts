import { TyproofError } from './TyproofError.ts';

/**
 * Error thrown when a test file is not written in a way Typroof can analyze.
 */
export class AnalyzingError extends TyproofError {
  constructor(
    message?: string,
    ...restArgs: ConstructorParameters<ErrorConstructor> extends [string?, ...infer RestArgs] ?
      RestArgs
    : []
  ) {
    super(message, ...restArgs);
    this.name = 'AnalyzingError';
  }
}
