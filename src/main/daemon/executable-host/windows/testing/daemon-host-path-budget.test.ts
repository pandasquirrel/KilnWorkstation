import { existsSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync } from 'node:fs'
import os from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setAppEnvironment } from '../../../../../shared/app-lifecycle/app-environment'
import { DAEMON_HOST_NATIVE_PATH_BUDGET } from '../daemon-host-manifest'
import { buildInstallFixture } from './daemon-host-relocation.test-fixture'
import { getRelocatedDaemonHost, materializeRelocatedDaemonHost } from '../daemon-host-relocation'

let tempDir: string
let installDir: string
let localAppDataDir: string
const version = '9.9.9'
const originalPlatform = process.platform
const originalExecPath = process.execPath
const originalResourcesPath = process.resourcesPath
const originalLocalAppData = process.env.LOCALAPPDATA

function setProcessProp(key: string, value: unknown): void {
  Object.defineProperty(process, key, { value, configurable: true, writable: true })
}

// FORK: Windows antivirus can briefly lock freshly written fixture files, so a rename that
// is legal (and passes in CI on Linux) intermittently fails EPERM.
function renameWithRetry(from: string, to: string): void {
  for (let attempt = 0; ; attempt++) {
    try {
      renameSync(from, to)
      return
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (attempt >= 20 || (code !== 'EPERM' && code !== 'EBUSY')) {
        throw error
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100)
    }
  }
}

function useLocalAppData(dir: string): void {
  localAppDataDir = dir
  mkdirSync(dir, { recursive: true })
  process.env.LOCALAPPDATA = dir
}

async function materializedHostRoot(): Promise<string> {
  const host = await materializeRelocatedDaemonHost()
  if (!host) {
    throw new Error('fixture host was not materialized')
  }
  return dirname(host.execPath)
}

function publishedBuilds(): string[] {
  // FORK: relocated daemon hosts live under the fork's root.
  const versionRoot = join(localAppDataDir, 'Kiln', 'daemon-host-profiles')
  return readdirSync(versionRoot).flatMap((profile) => {
    const dir = join(versionRoot, profile, version)
    return existsSync(dir) ? readdirSync(dir).filter((name) => name.startsWith('build-')) : []
  })
}

beforeEach(() => {
  tempDir = mkdtempSync(join(os.tmpdir(), 'daemon-host-path-budget-'))
  installDir = join(tempDir, 'app')
  const userDataDir = join(tempDir, 'userData')
  mkdirSync(userDataDir, { recursive: true })
  useLocalAppData(join(tempDir, 'localAppData'))
  buildInstallFixture(installDir)
  setAppEnvironment({
    getPath: () => userDataDir,
    getAppPath: () => join(installDir, 'resources', 'app.asar'),
    getVersion: () => version,
    isPackaged: () => true,
    onWillQuit: () => {},
    exit: () => {},
    getAppMetrics: () => []
  })
  setProcessProp('platform', 'win32')
  setProcessProp('execPath', join(installDir, 'Orca.exe'))
  setProcessProp('resourcesPath', join(installDir, 'resources'))
})

afterEach(() => {
  vi.restoreAllMocks()
  setProcessProp('platform', originalPlatform)
  setProcessProp('execPath', originalExecPath)
  setProcessProp('resourcesPath', originalResourcesPath)
  if (originalLocalAppData === undefined) {
    delete process.env.LOCALAPPDATA
  } else {
    process.env.LOCALAPPDATA = originalLocalAppData
  }
  rmSync(tempDir, { recursive: true, force: true })
})

// FORK: retained after upstream deleted this Windows suite (docs/fork/customizations.md §7.5).
// The fixture renames trees through the `\\?\` extended-length prefix and depends on Windows
// MAX_PATH semantics, which the host filesystem — not the simulated process.platform — decides,
// so the suite only runs on a Windows runner.
describe.skipIf(process.platform !== 'win32')('relocated daemon host path budget', () => {
  it('falls back to the install-dir host instead of copying a host conpty cannot load from', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    useLocalAppData(join(tempDir, 'l'.repeat(DAEMON_HOST_NATIVE_PATH_BUDGET - tempDir.length)))
    expect(await materializeRelocatedDaemonHost()).toBeNull()
    expect(existsSync(join(localAppDataDir, 'Kiln'))).toBe(false)
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('too deep for conpty.dll'))
  })

  it('replaces a published build whose name pushes conpty over the limit', async () => {
    const hostRoot = await materializedHostRoot()
    const overBudget = join(dirname(hostRoot), `build-${'x'.repeat(200)}`)
    // The fixture deliberately exceeds MAX_PATH, so rename through the extended-length prefix.
    renameWithRetry(`\\\\?\\${hostRoot}`, `\\\\?\\${overBudget}`)
    // FORK: upstream #57347 made the reader async; await it so the assertion sees the host, not a Promise.
    await expect(getRelocatedDaemonHost()).resolves.toBeNull()

    expect(await materializedHostRoot()).not.toBe(overBudget)
    expect(publishedBuilds()).toHaveLength(2)
  })
})
