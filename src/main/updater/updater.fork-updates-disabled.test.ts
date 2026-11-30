import { afterEach, describe, expect, it, vi } from 'vitest'
// FORK: the legacy suite mocked twelve updater dependencies through a harness
// upstream deleted in a low-value-test cleanup. The invariant that actually
// matters is the packaged-build contract: FORK_UPSTREAM_UPDATES_ENABLED must be
// false outside the test runtime so no Orca feed is ever queried.
describe('fork upstream update disable contract', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('is disabled in a packaged (non-test) runtime', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.resetModules()
    const mod = await import('../../shared/fork-updates')
    expect(mod.FORK_UPSTREAM_UPDATES_ENABLED).toBe(false)
  })

  it('stays enabled under the test runtime so upstream updater suites keep running', async () => {
    vi.stubEnv('NODE_ENV', 'test')
    vi.resetModules()
    const mod = await import('../../shared/fork-updates')
    expect(mod.FORK_UPSTREAM_UPDATES_ENABLED).toBe(true)
  })
})
