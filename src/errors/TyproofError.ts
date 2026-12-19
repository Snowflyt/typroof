/**
 * Error thrown for a problem with the project Typroof runs on, e.g., its config file, its test
 * files or its plugins. The command line prints the message of such an error without a stack
 * trace.
 */
export class TyproofError extends Error {
  constructor(
    message?: string,
    ...restArgs: ConstructorParameters<ErrorConstructor> extends [string?, ...infer RestArgs] ?
      RestArgs
    : []
  ) {
    super(message, ...restArgs);
    this.name = 'TyproofError';
  }
}
