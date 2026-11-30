import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PROTOCOL_VERSION } from '../../../protocol/daemon-protocol-version'
import { macDaemonJobLabel } from '../macos-daemon-job-label'

// FORK: upstream deleted the full launchd suite in a low-value-test cleanup, and the
// retained mock-based tests no longer match the refactored launchd source. Keep only
// the fork identity guard: launchd labels must carry the Kiln bundle prefix so a Kiln
// daemon never shares a job name with a stock Orca install on the same Mac.
// AssociatedBundleIdentifiers is guarded separately by
// local-build-compatibility-contract.fork.test.ts (appId === com.kilnworkstation.kiln).
describe('macDaemonJobLabel fork identity', () => {
  it('namespaces every label under the fork bundle id', () => {
    const label = macDaemonJobLabel('/Users/a/Library/Application Support/Kiln')
    expect(label).toMatch(
      new RegExp(`^com\\.kilnworkstation\\.kiln\\.terminal\\.[0-9a-f]{16}\\.v${PROTOCOL_VERSION}$`)
    )
  })

  it('derives a stable 16-char profile key from the resolved user data path', () => {
    const path = '/Users/a/Library/Application Support/Kiln'
    const expectedKey = createHash('sha256').update(resolve(path)).digest('hex').slice(0, 16)
    expect(macDaemonJobLabel(path)).toBe(
      `com.kilnworkstation.kiln.terminal.${expectedKey}.v${PROTOCOL_VERSION}`
    )
    // Trailing slash must not change the resolved profile key.
    expect(macDaemonJobLabel(`${path}/`)).toBe(macDaemonJobLabel(path))
  })

  it('keeps distinct profiles on distinct labels', () => {
    expect(macDaemonJobLabel('/Users/a/Library/Application Support/Kiln')).not.toBe(
      macDaemonJobLabel('/Users/a/Library/Application Support/Kiln-dev')
    )
  })
})
