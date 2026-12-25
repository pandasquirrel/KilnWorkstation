import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { isOrcaSilencedByFocus } from './notification-focus-state'
import { getWindowsNotificationAppUserModelId } from './windows-notification-app-user-model-id'

const { readPriorityOnlyProfile } = vi.hoisted(() => ({
  readPriorityOnlyProfile: vi.fn<() => number[]>()
}))

vi.mock('electron', () => ({ app: { isPackaged: true } }))
// Priority only, as @orca/windows-notifications reports it.
vi.mock('node:module', () => ({ createRequire: () => () => ({ getFocusAssistState: () => 1 }) }))
vi.mock('../windows/windows-native-registry', () => ({
  loadWindowsNativeRegistry: () => ({
    HK: { CU: 0x80000001, LM: 0x80000002 },
    getRegistryKey: () => ({ Data: { name: 'Data', type: 3, value: readPriorityOnlyProfile() } })
  })
}))

// Data values Windows 11 25H2 wrote when the app was added to, then removed from, the Priority
// only list through the shell's QuietHours service. The capture named the upstream AUMID; the fork
// registers its own (docs/fork/customizations.md §2), so the listed case splices the fork id into
// the captured frame using the same encoding the shell writes: varint UTF-16 length + UTF-16LE text.
const PRIORITY_LIST_BEFORE_APP_ENTRY =
  '43 42 01 00 0A 02 01 00 2A 06 FB 8A 91 D9 06 2A 2B 0E 3E 43 42 01 00 C2 0A 01 CD 14 06 02 05 ' +
  '00 01 01 01 02 01 03 01 04 00 CC 28 12 01'
// Trailing null padding the shell left after the set.
const PRIORITY_LIST_TAIL = '00 00 00 00 00'
const LISTS_NO_APPS =
  '43 42 01 00 0A 02 01 00 2A 06 AC 8B 91 D9 06 2A 2B 0E 17 43 42 01 00 C2 0A 01 CD 14 06 02 05 ' +
  '00 01 01 01 02 01 03 01 04 00 00 00 00 00'

const bytes = (hex: string): number[] => hex.split(' ').map((byte) => Number.parseInt(byte, 16))

// Mirrors isOnPriorityList's encoding so the fixture stays honest if the id length changes.
function priorityListWithApp(appUserModelId: string): number[] {
  const lengthBytes: number[] = []
  for (let rest = appUserModelId.length; rest >= 0x80; rest >>>= 7) {
    lengthBytes.push((rest & 0x7f) | 0x80)
  }
  lengthBytes.push(appUserModelId.length)
  return [
    ...bytes(PRIORITY_LIST_BEFORE_APP_ENTRY),
    ...lengthBytes,
    ...Buffer.from(appUserModelId, 'utf16le'),
    ...bytes(PRIORITY_LIST_TAIL)
  ]
}

describe('Windows Focus Assist Priority only', () => {
  const platform = process.platform
  beforeAll(() => Object.defineProperty(process, 'platform', { value: 'win32' }))
  afterAll(() => Object.defineProperty(process, 'platform', { value: platform }))

  it('lets the sound play when the priority list names the fork app', async () => {
    const listed = priorityListWithApp(getWindowsNotificationAppUserModelId())
    readPriorityOnlyProfile.mockReturnValue(listed)
    await expect(isOrcaSilencedByFocus()).resolves.toBe(false)
  })

  it('keeps the sound muted when the priority list names only another app', async () => {
    // A real foreign entry (the upstream AUMID from the original capture) must not unmute the fork.
    readPriorityOnlyProfile.mockReturnValue(priorityListWithApp('com.stablyai.orca'))
    await expect(isOrcaSilencedByFocus()).resolves.toBe(true)
  })

  it('keeps the sound muted when the priority list omits the app', async () => {
    readPriorityOnlyProfile.mockReturnValue(bytes(LISTS_NO_APPS))
    await expect(isOrcaSilencedByFocus()).resolves.toBe(true)
  })

  it('keeps the sound muted when the priority list cannot be read', async () => {
    readPriorityOnlyProfile.mockImplementation(() => {
      throw new Error('RegOpenKeyExW failed with status 5')
    })
    await expect(isOrcaSilencedByFocus()).resolves.toBe(true)
  })
})
