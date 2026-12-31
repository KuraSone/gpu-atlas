import { execFileSync, type ExecFileSyncOptions } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dryRun = process.argv.includes('--dry-run')
const node = process.execPath

function run(cmd: string, args: string[], options: ExecFileSyncOptions = {}) {
  return execFileSync(cmd, args, { stdio: 'inherit', ...options })
}

function gitOutput(args: string[], options: ExecFileSyncOptions = {}) {
  return execFileSync('git', args, { ...options, encoding: 'utf8' }).trim()
}

function gitIdentity() {
  try {
    const name = gitOutput(['config', 'user.name'])
    const email = gitOutput(['config', 'user.email'])
    if (name && email) return { name, email }
  } catch {
    // Fall back to the latest commit author when local/global git identity is unset.
  }
  const [name, email] = gitOutput(['log', '-1', '--format=%an|%ae']).split('|')
  return { name: name || 'deploy', email: email || 'deploy@localhost' }
}

run(node, ['scripts/check.mts'])
run(node, ['node_modules/vite/bin/vite.js', 'build'])
run(node, ['node_modules/@playwright/test/cli.js', 'test', '--trace', 'off'])
writeFileSync('dist/.nojekyll', '')

if (dryRun) {
  console.log('Dry run complete: checks and build passed.')
  process.exit(0)
}

const tempDir = mkdtempSync(join(tmpdir(), 'gpu-atlas-gh-pages-'))
const env = { ...process.env, GIT_INDEX_FILE: join(tempDir, 'index') }

try {
  run('git', ['--work-tree=dist', 'add', '-A'], { env })
  const tree = gitOutput(['write-tree'], { env })
  const { name, email } = gitIdentity()
  // `commit-tree` runs no hooks.
  const message = join(tempDir, 'message')
  const source = gitOutput(['rev-parse', '--short', 'HEAD'])
  writeFileSync(message, 'chore(deploy): 发布网站\n\n由 main 的 ' + source + ' 构建。\n')
  run('.githooks/commit-msg', [message])
  const commit = gitOutput(
    ['-c', `user.name=${name}`, '-c', `user.email=${email}`, 'commit-tree', tree, '-F', message],
    { env },
  )
  run('git', ['update-ref', 'refs/heads/gh-pages', commit])
  run('git', ['push', '-f', 'origin', 'gh-pages'])
  console.log('Deployed dist/ to origin/gh-pages (' + commit.slice(0, 7) + ').')
} finally {
  rmSync(tempDir, { recursive: true, force: true })
}
