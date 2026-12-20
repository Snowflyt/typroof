export default {
  testFiles: 'pass.proof.ts',
  check: true,
  checkFiles: 'type-error.ts',
  plugins: [{ name: 'typroof-plugin-foo', analyzers: { beFoo: () => {} } }],
};
