/**
 * Ensure node-pty's native module and spawn-helper are ready.
 *
 * node-pty ships prebuilts only for darwin/win32.  On Linux the install
 * script must compile from source (node-gyp rebuild).  If that failed or
 * was skipped (e.g. npx isolated cache), we retry here so the shell can
 * actually start a PTY.
 */

import { chmodSync, existsSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const entry = fileURLToPath(import.meta.resolve('node-pty'))
const packageRoot = dirname(dirname(entry))

// --- 1. Ensure spawn-helper is executable -----------------------------------

const helperCandidates = [
  join(packageRoot, 'prebuilds', `${process.platform}-${process.arch}`, 'spawn-helper'),
  join(packageRoot, 'build', 'Release', 'spawn-helper'),
]

for (const helper of helperCandidates) {
  if (existsSync(helper)) chmodSync(helper, 0o755)
}

// --- 2. Ensure pty.node native binding exists --------------------------------

const arch = `${process.platform}-${process.arch}`
const ptyPrebuilt = join(packageRoot, 'prebuilds', arch, 'pty.node')
const ptyBuild = join(packageRoot, 'build', 'Release', 'pty.node')
const ptyDebug = join(packageRoot, 'build', 'Debug', 'pty.node')

if (!existsSync(ptyPrebuilt) && !existsSync(ptyBuild) && !existsSync(ptyDebug)) {
  // node-pty 1.1.0 only ships prebuilts for darwin-*, win32-*.  On linux
  // (and any other unsupported platform) try to compile from source.
  console.info(
    `[dsh-subprocess-local] no pty.node prebuilt for ${arch}; attempting node-gyp rebuild …`,
  )
  try {
    execSync('npx --yes node-gyp rebuild', {
      cwd: packageRoot,
      stdio: 'inherit',
      timeout: 120_000,
    })
    console.info(`[dsh-subprocess-local] node-gyp rebuild succeeded for ${arch}`)
  } catch (err) {
    console.error(
      `[dsh-subprocess-local] node-gyp rebuild failed — PTY support will be unavailable.\n` +
      `Install build tools (python3, make, g++) or use a platform with prebuilt binaries (darwin-*, win32-*).\n` +
      `Error: ${err instanceof Error ? err.message : err}`,
    )
  }
}
