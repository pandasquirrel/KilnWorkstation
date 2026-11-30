import { describe, expect, it } from 'vitest'
// FORK: upstream removed the legacy suite (and its test harness) in a low-value-test
// cleanup; this slim replacement keeps the fork's bundle-path assertions alive.
import { installedElectronCandidates } from './orcad-browser-provider'
import { orcadAgentBrowserNativeName } from '../../../shared/remote-runtime/orcad-distribution/orcad-agent-browser-name'

describe('fork browser provider bundle identities', () => {
  // FORK: the installed desktop app is the fork's own bundle, not a stock Orca install.
  it('resolves installed Electron launchers on macOS, Linux, and Windows', () => {
    expect(installedElectronCandidates('darwin', '/Users/test', {})).toContain(
      '/Users/test/Applications/Kiln.app/Contents/MacOS/Kiln'
    )
    expect(installedElectronCandidates('linux', '/home/test', {})).toContain(
      '/home/test/.local/bin/orca-ide'
    )
    expect(
      installedElectronCandidates('win32', 'C:\\Users\\test', {
        LOCALAPPDATA: 'C:\\Users\\test\\AppData\\Local'
      })
    ).toContain('C:\\Users\\test\\AppData\\Local\\Programs\\Kiln\\Kiln.exe')
  })

  it('uses platform-specific bundled agent-browser names', () => {
    expect(orcadAgentBrowserNativeName('darwin', 'arm64')).toBe('agent-browser-darwin-arm64')
    expect(orcadAgentBrowserNativeName('linux', 'x64')).toBe('agent-browser-linux-x64')
    expect(orcadAgentBrowserNativeName('win32', 'x64')).toBe('agent-browser-win32-x64.exe')
  })
})
