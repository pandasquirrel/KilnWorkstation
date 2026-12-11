// FORK: must match the packaged bundle id in electron-builder.config.cjs.
const MACOS_PACKAGED_BUNDLE_ID = 'com.kilnworkstation.kiln'

// Dev launches run a rebranded Electron.app whose bundle ID the launcher exports.
export function getMacosNotificationBundleId(): string {
  return process.env.ORCA_DEV_MACOS_BUNDLE_ID ?? MACOS_PACKAGED_BUNDLE_ID
}
