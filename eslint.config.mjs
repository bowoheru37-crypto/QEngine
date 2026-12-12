import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'engine/**/*', 'apps/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
