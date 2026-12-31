import type { ManagedPane } from '@/lib/pane-manager/pane-manager-types'
import type { TerminalPaneAgentIdCopy } from './terminal-pane-context-menu-types'
import type { PaneCwdMap } from '../layout/split/resolve-split-cwd'
import { copyAgentSessionContextFromPane } from '../clipboard/terminal-agent-session-context-copy'
import {
  prepareAgentSessionForkFromPane,
  type PreparedAgentSessionFork
} from '../session-fork/terminal-agent-session-fork'
import { prepareAgentSessionContinuationFromPane } from '../session-continuation/terminal-agent-session-continuation'
import { openSideConversationFromPane } from '../terminal-pane-side-conversation'
import type { AgentSessionContinuationRequest } from '#shared/agent-session/conversation-context/agent-session-continuation'

type TerminalPaneMenuAgentSessionContext = {
  paneCwdRef: React.RefObject<PaneCwdMap>
  tabId: string
  worktreeId: string
  groupId: string | null
  fallbackCwd: string
  onAgentSessionForkReady: (fork: PreparedAgentSessionFork) => void
  onAgentSessionContinuationReady: (request: AgentSessionContinuationRequest) => void
}

const forkAgentSessionFromMenuPane = async (
  context: TerminalPaneMenuAgentSessionContext,
  pane: ManagedPane | null
): Promise<void> => {
  if (!pane) {
    return
  }
  const { tabId, worktreeId, groupId } = context
  const fork = prepareAgentSessionForkFromPane({ pane, tabId, worktreeId, groupId })
  if (fork) {
    context.onAgentSessionForkReady(fork)
  }
}

let latestContinuationRequestId = 0

const continueAgentSessionFromMenuPane = async (
  context: TerminalPaneMenuAgentSessionContext,
  pane: ManagedPane | null
): Promise<void> => {
  if (!pane) {
    return
  }
  const requestId = ++latestContinuationRequestId
  const { tabId, worktreeId, groupId, fallbackCwd } = context
  const initialCwd = context.paneCwdRef.current.get(pane.id)?.cwd || fallbackCwd
  const request = await prepareAgentSessionContinuationFromPane({
    pane,
    tabId,
    worktreeId,
    groupId,
    workspacePath: fallbackCwd,
    initialCwd
  })
  // A closed pane or a newer hand-off click makes this lookup's result stale.
  const isCurrent =
    requestId === latestContinuationRequestId && context.paneCwdRef.current.has(pane.id)
  if (request && isCurrent) {
    context.onAgentSessionContinuationReady(request)
  }
}

// FORK: side conversation forks the pane into a split without opening the fork dialog (§5.1).
export const openSideConversationFromMenuPane = (
  context: Pick<TerminalPaneMenuAgentSessionContext, 'tabId' | 'worktreeId'>,
  pane: ManagedPane | null
): void => {
  if (pane) {
    openSideConversationFromPane({ pane, tabId: context.tabId, worktreeId: context.worktreeId })
  }
}

// Copy standalone bounded context without fork framing or opening the fork dialog (#5020).
const copyAgentSessionContextFromMenuPane = async (pane: ManagedPane | null): Promise<void> => {
  if (!pane) {
    return
  }
  await copyAgentSessionContextFromPane(pane)
}

export function createTerminalPaneMenuAgentSessionActions({
  agentSessionContext,
  resolveMenuPane
}: {
  agentSessionContext: TerminalPaneMenuAgentSessionContext
  resolveMenuPane: () => ManagedPane | null
}) {
  const onForkAgentSession = async (): Promise<void> =>
    forkAgentSessionFromMenuPane(agentSessionContext, resolveMenuPane())

  const onContinueAgentSessionInNewSession = (): void =>
    void continueAgentSessionFromMenuPane(agentSessionContext, resolveMenuPane())

  const onCopyAgentSessionContext = async (): Promise<void> =>
    copyAgentSessionContextFromMenuPane(resolveMenuPane())

  // FORK: side conversation forks the pane into a split without opening the fork dialog.
  const onOpenSideConversation = (): void =>
    openSideConversationFromMenuPane(agentSessionContext, resolveMenuPane())

  return {
    onForkAgentSession,
    onContinueAgentSessionInNewSession,
    onCopyAgentSessionContext,
    onOpenSideConversation
  }
}

/** Copy Session ID shows whenever the pane names a provider session; Copy Orca Session ID only where
 *  the pane's host can answer (see `canPaneOfferAgentId`). */
export function terminalPaneMenuAgentIdProps(
  contextMenu: {
    onCopyAgentSessionId: () => Promise<void>
    agentIdCopy: TerminalPaneAgentIdCopy
  },
  menuAgentIds: { sessionId: string | null; agentIdAvailable: boolean }
): {
  canCopyAgentSessionId: boolean
  onCopyAgentSessionId: () => void
  agentIdCopy?: TerminalPaneAgentIdCopy
} {
  return {
    canCopyAgentSessionId: menuAgentIds.sessionId !== null,
    onCopyAgentSessionId: () => void contextMenu.onCopyAgentSessionId(),
    ...(menuAgentIds.agentIdAvailable ? { agentIdCopy: contextMenu.agentIdCopy } : {})
  }
}
