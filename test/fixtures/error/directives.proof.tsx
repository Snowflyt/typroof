import { error, expect, it } from 'typroof';

// Every test passes when `@ts-expect-error` is recognized exactly where TypeScript recognizes it

it('ignores a regular expression that looks like a comment', () => {
  expect(/[//] @ts-expect-error/).not.to(error);
});

it('ignores a string that looks like a comment', () => {
  expect('// @ts-expect-error').not.to(error);
});

it('ignores a template literal that looks like a comment', () => {
  const value = 1;
  expect(`${`${value}`}
  // @ts-expect-error
  `).not.to(error);
});

it('ignores JSX text that looks like a comment', () => {
  expect(<>{/* ignored */}// @ts-expect-error</>).not.to(error);
});

it('ignores a comment that does not start with the directive', () => {
  expect(/* not @ts-expect-error */ 1).not.to(error);
});

it('finds a directive on the line before the statement', () => {
  // @ts-expect-error
  expect(missing).to(error);
});

it('ignores a directive that suppresses nothing', () => {
  // @ts-expect-error
  expect(1).not.to(error);
});

// The directive applies to the next line, so `missing` must not be on the line of the comment
it('finds a directive in a block comment after a token', () => {
  // prettier-ignore
  expect(/* @ts-expect-error */
    missing,
  ).to(error);
});

it('finds a directive on the last line of a multi-line comment', () => {
  expect([
    /*
     * @ts-expect-error */
    missing,
  ]).to(error);
});

it('finds a directive after a regular expression with a backtick', () => {
  expect([
    /`/,
    // @ts-expect-error
    missing,
  ]).to(error);
});
