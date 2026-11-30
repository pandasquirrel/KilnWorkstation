import type { AgentStatusEntry } from '../../../../../shared/agent-status/contracts/agent-status-types'
import type {
  AgentProviderSessionMetadata,
  SleepingAgentSessionRecord
} from '../../../../../shared/agent-session/lifecycle/agent-session-resume'
import type { PaneForegroundAgentEntry } from '../../../store/slices/agent-status/pane-authority/pane-foreground-agent'

export type PaneAgentSessionIdState = {
  agentStatusByPaneKey: ReadonlyMap<string, AgentStatusEntry | undefined>
  sleepingAgentSessionsByPaneKey: Record<string, SleepingAgentSessionRecord | undefined>
  paneForegroundAgentByPaneKey: Record<string, PaneForegroundAgentEntry | undefined>
}

// FORK: the side-conversation fork needs the agent beside the session; id-only callers keep resolvePaneAgentSessionId.
export type PaneAgentSession = {
  agent: string | undefined
  providerSession: AgentProviderSessionMetadata
}

/** Resolves the agent and provider session owned by one exact terminal pane. */
export function resolvePaneAgentSession(
  state: PaneAgentSessionIdState,
  paneKey: string
): PaneAgentSession | null {
  // Gate durable resume records on shell return too; they intentionally outlive the agent for cold restore.
  if (state.paneForegroundAgentByPaneKey[paneKey]?.shellForeground === true) {
    return null
  }
  const live = state.agentStatusByPaneKey.get(paneKey)
  if (live && live.restoredUnconfirmed !== true) {
    return live.providerSession
      ? { agent: live.agentType, providerSession: live.providerSession }
      : null
  }
  const sleeping = state.sleepingAgentSessionsByPaneKey[paneKey]
  return sleeping ? { agent: sleeping.agent, providerSession: sleeping.providerSession } : null
}

/** Resolves the provider session owned by one exact terminal pane, while its agent is still live. */
export function resolvePaneAgentSessionId(
  state: PaneAgentSessionIdState,
  paneKey: string
): string | null {
  return resolvePaneAgentSession(state, paneKey)?.providerSession.id ?? null
}

/** Copy Orca Session ID's gate. A trusted live row offers it only when its host stamped the field (an id,
 *  or null while unresolved), which older hosts never do; a sleeping record only when this app owns the pane on a non-Windows
 *  host, the one place its saved provider key resolves. */
export function canPaneOfferAgentId(
  state: PaneAgentSessionIdState,
  paneKey: string,
  /** Read only for a sleeping record, so live rows never consult the owner. */
  ownerResolvesSleeping: () => boolean
): boolean {
  if (state.paneForegroundAgentByPaneKey[paneKey]?.shellForeground === true) {
    return false
  }
  const live = state.agentStatusByPaneKey.get(paneKey)
  if (live && live.restoredUnconfirmed !== true) {
    // Null: the host can name it but its first link failed; the click retries there.
    return live.orcaSessionId !== undefined
  }
  const record = state.sleepingAgentSessionsByPaneKey[paneKey]
  return Boolean(record?.providerSession.id) && !record?.connectionId && ownerResolvesSleeping()
}
