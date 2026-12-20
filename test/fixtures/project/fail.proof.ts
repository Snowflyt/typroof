import { equal, expect, it } from 'typroof';

it('fails', () => {
  expect<'foo'>().to(equal<'bar'>);
});
