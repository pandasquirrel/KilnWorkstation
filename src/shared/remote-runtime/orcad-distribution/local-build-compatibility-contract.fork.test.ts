import { describe, expect, it } from 'vitest'
// FORK: upstream removed the suite that pinned this contract to runtime constants
// (they are now static values in this directory). Keep the JSON/TS parity check and
// the fork bundle identity assertion; daemon protocol 62 and state schema 1 are
// literal contract values upstream, no longer imported constants.
import compatibilityContract from './local-build-compatibility-contract.json'
import { LOCAL_BUILD_COMPATIBILITY_CONTRACT } from './local-build-compatibility-contract'

describe('packaged local build compatibility contract', () => {
  it('stays aligned between the TS module and JSON, and keeps the fork appId', () => {
    expect(LOCAL_BUILD_COMPATIBILITY_CONTRACT).toEqual(compatibilityContract)
    expect(compatibilityContract).toMatchObject({
      // FORK: fork bundle identity.
      appId: 'com.kilnworkstation.kiln',
      stateSchemaVersion: 1,
      readableStateSchemaVersions: [1],
      daemonProtocolVersion: 62
    })
    expect(compatibilityContract.attachableDaemonProtocolVersions).toContain(62)
  })
})
