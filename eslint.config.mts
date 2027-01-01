import js from '@eslint/js'
import { defineConfig } from 'eslint/config'
import hooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'

export default defineConfig([
  { ignores: ['dist/**', 'outputs/**', 'work/**'] },
  {
    files: ['**/*.{ts,tsx,mts}'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    rules: {
      'no-restricted-syntax': [
        'error',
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
          selector:
            ':matches(BinaryExpression[operator=/^[!=]==$/], SwitchCase) > Literal[value=/[\\u4e00-\\u9fff]/]',
          message: 'Compare an id. Labels are only for display.',
        },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [hooks.configs.flat.recommended],
    rules: { 'max-lines': ['error', { max: 320, skipBlankLines: true, skipComments: true }] },
  },
])
