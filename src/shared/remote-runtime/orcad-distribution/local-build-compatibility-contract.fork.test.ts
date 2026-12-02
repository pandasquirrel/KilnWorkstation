import { describe, expect, it } from 'vitest'
// FORK: upstream removed the suite that pinned this contract to runtime constants
// (they are now static values in this directory). Keep the JSON/TS parity check and
// the fork bundle identity assertion. The daemon protocol number is intentionally NOT
// pinned: upstream bumps it most absorbs (62 -> 67 by v1.4.284) and a hard-coded pin
// just re-reddens on every bump, while the toEqual parity check above already catches
// any TS/JSON drift and the attachable-window assertion guards backward compatibility.
// State schema 1 stays pinned until upstream actually moves it.
import compatibilityContract from './local-build-compatibility-contract.json'
import { LOCAL_BUILD_COMPATIBILITY_CONTRACT } from './local-build-compatibility-contract'

describe('packaged local build compatibility contract', () => {
  it('stays aligned between the TS module and JSON, and keeps the fork appId', () => {
    expect(LOCAL_BUILD_COMPATIBILITY_CONTRACT).toEqual(compatibilityContract)
    expect(compatibilityContract).toMatchObject({
      // FORK: fork bundle identity.
      appId: 'com.kilnworkstation.kiln',
      stateSchemaVersion: 1,
      readableStateSchemaVersions: [1]
    })
    expect(compatibilityContract.attachableDaemonProtocolVersions).toContain(62)
  })
})
