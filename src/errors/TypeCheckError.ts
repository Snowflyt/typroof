export class TypeCheckError extends Error {
  public readonly messages: readonly string[];

  constructor(messages: readonly string[]) {
    super('Type check failed:\n' + messages.map((m) => `  * ${m}`).join('\n'));
    this.name = 'TypeCheckError';
    this.messages = messages;
  }
}
