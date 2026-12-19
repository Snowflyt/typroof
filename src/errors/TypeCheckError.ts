import { TyproofError } from './TyproofError.ts';

/**
 * Error thrown when the files to check have type errors, listed in `messages`.
 */
export class TypeCheckError extends TyproofError {
  declare readonly messages: readonly string[];

  constructor(
    messages: readonly string[],
    ...restArgs: ConstructorParameters<ErrorConstructor> extends [string?, ...infer RestArgs] ?
      RestArgs
    : []
  ) {
    super('Type check failed:\n' + messages.map((m) => `  * ${m}`).join('\n'), ...restArgs);
    this.name = 'TypeCheckError';
    this.messages = messages;
  }
}
