import { equal, expect, it } from 'typroof';

it('sees the global declared in global.d.ts', () => {
  expect<typeof fixtureGlobal>().to(equal<'global'>);
});
