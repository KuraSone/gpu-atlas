import { spawn } from 'node:child_process'

// The checks only read files, so they run side by side.
const checks: Record<string, [file: string, ...args: string[]]> = {
  format: [
    'prettier',
    '--check',
    'src/**/*.{ts,tsx,css}',
    '{scripts,tests}/**/*.{ts,mts}',
    '*.{ts,mts,html}',
    'data/{messages,sources/specs}/**/*.json',
    'data/**/*.ts',
  ],
  lint: ['eslint', '.', '--max-warnings', '0'],
  types: ['tsc'],
  'script types': ['tsc', '--project', 'scripts'],
  data: ['scripts/check-data.mts'],
  tests: ['vitest', 'run', '--reporter', 'agent'],
  unused: ['knip', '--no-progress'],
  styles: ['scripts/check-styles.mts'],
}
const bins: Record<string, string> = {
  prettier: 'node_modules/prettier/bin/prettier.cjs',
  eslint: 'node_modules/eslint/bin/eslint.js',
  tsc: 'node_modules/typescript/bin/tsc',
  vitest: 'node_modules/vitest/vitest.mjs',
  knip: 'node_modules/knip/bin/knip.js',
}
const results = await Promise.all(
  Object.entries(checks).map(
    ([name, [file, ...args]]) =>
      new Promise<boolean>((resolve) => {
        const child = spawn(process.execPath, [bins[file] ?? file, ...args])
        let output = ''
        child.stdout.on('data', (chunk) => (output += chunk))
        child.stderr.on('data', (chunk) => (output += chunk))
        child.on('close', (code) => {
          console.log((code === 0 ? '✓ ' : '✗ ') + name)
          if (code !== 0) console.log(output)
          resolve(code === 0)
        })
      }),
  ),
)
if (!results.every(Boolean)) process.exit(1)
