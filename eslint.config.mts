import js from '@eslint/js'
import { defineConfig } from 'eslint/config'
import hooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'

const restricted = [
  {
    selector: 'TSAsExpression > TSAsExpression',
    message: 'Type the source instead. A JSON file takes a .d.json.ts next to it.',
  },
  {
    selector:
      "CallExpression[callee.property.name=/^(sort|reverse)$/][callee.object.callee.property.name='slice']",
    message: 'Use toSorted() or toReversed().',
  },
  {
    selector: "CallExpression[callee.property.name='waitForTimeout']",
    message: 'Wait for a state with expect() or still(). pause() is for a test about time itself.',
  },
  {
    selector:
      ':matches(BinaryExpression[operator=/^[!=]==$/], SwitchCase) > Literal[value=/[\\u4e00-\\u9fff]/]',
    message: 'Compare an id. Labels are only for display.',
  },
  {
    selector:
      "CallExpression[callee.property.name='set'] SpreadElement CallExpression[callee.property.name='get']",
    message: 'Use groupBy().',
  },
]

export default defineConfig([
  { ignores: ['dist/**', 'outputs/**', 'work/**'] },
  {
    files: ['**/*.{ts,tsx,mts}'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    rules: {
      'no-restricted-syntax': ['error', ...restricted],
      'no-nested-ternary': 'error',
      // More belong in an object, where each has a name.
      'max-params': ['error', 5],
      'max-depth': ['error', 4],
    },
  },
  {
    files: ['src/catalog/**'],
    // It strips what floating point adds.
    ignores: ['src/catalog/specWriter.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...restricted,
        {
          selector: 'CallExpression[callee.property.name=/^(toFixed|toPrecision)$/]',
          message: 'Keep every digit of a calculated value. Only the page rounds, with src/lib/round.ts.',
        },
      ],
    },
  },
  {
    // One topic per file.
    files: ['tests/**/*.ts'],
    rules: { 'max-lines': ['error', { max: 450, skipBlankLines: true, skipComments: true }] },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [hooks.configs.flat.recommended],
    rules: {
      'max-lines': ['error', { max: 320, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 210, skipBlankLines: true, skipComments: true }],
    },
  },
])
