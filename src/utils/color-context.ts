import { AsyncLocalStorage } from 'node:async_hooks';
import tty from 'node:tty';

// eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
export const terminalHasColors = tty?.WriteStream?.prototype?.hasColors?.() ?? false;

export const colorScope = new AsyncLocalStorage<boolean>();

export const withColors = <T>(enabled: boolean, fn: () => T): T => colorScope.run(enabled, fn);
