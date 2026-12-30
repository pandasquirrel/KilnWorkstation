import { useCallback, useMemo, useState, type ComponentProps } from 'react'
import { AgentLaunchDefaultsFields } from '@/components/agent/AgentLaunchDefaultsFields'
import { useAppStoreWithHostStatuses } from '@/store/slices/runtime-status/views/use-runtime-status-view'
import { AgentLaunchPicker } from '@/components/agent/AgentLaunchPicker'
import { useAgentPickerDraftScope } from '@/components/agent/agent-launch-picker-drafts'
import { useAgentLaunchPickerInventory } from '@/components/agent/use-agent-launch-picker-inventory'
import { useAgentMenuObservation } from '@/components/agent/launch-menu/use-new-tab-agent-menu-rows'
import {
  buildAgentLaunchRouteInput,
  selectAgentLaunchRouteView,
  resolveHostCapabilities,
  type ProspectiveWorkspace
} from '@/lib/agent-session/launch/routing/agent-launch-route-input'
import type { AgentCatalogEntry } from '@/lib/agent-catalog/agent-catalog'
import { parseExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import { AUTOMATION_LAUNCH_SETUP_RUNTIME_CAPABILITY } from '../../../../../shared/automations/automation-runtime-capabilities'
import { automationLegacyArguments } from '../../../../../shared/automations/launch/automation-legacy-arguments'
import type { AutomationAuthorityRef } from '../../../../../shared/automations/ownership/automation-owner-ref'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { draftExtraAgentArgsNeedFreshSession } from './automation-draft-model'
import { agentDetectionTargetForHost } from '@/lib/agent-session/launch/inventory/useAgentDetectionTarget'
import type { AgentPickerEntry } from '../../../../../shared/agent-launch/picker/agent-launch-picker'
import type { NewTabAgentMenuModel } from '@/lib/agent-session/launch/new-tab/new-tab-agent-menu-model'
import { useAutomationAgentPickerEntries } from './use-automation-agent-picker-entries'
import { AutomationExtraAgentArgsField } from './AutomationExtraAgentArgsField'
import { AutomationModelField } from './AutomationModelField'
import { AutomationSurfaceField } from './AutomationSurfaceField'
import type { AutomationDraft } from './AutomationEditorDialog'
import {
  pickAutomationLaunch,
  editAutomationLegacyDraft,
  editsSupplementalArguments
} from './automation-launch-draft'
import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import { isTuiAgent } from '#shared/agent-launch/catalog/tui-agent-config'

function legacyArgumentsDraft(draft: AutomationDraft): AutomationDraft {
  return {
    ...draft,
    extraAgentArgs:
      draft.launchArgumentsInput?.kind === 'legacy'
        ? draft.launchArgumentsInput.value
        : isTuiAgent(draft.agentId)
          ? (automationLegacyArguments(draft.agentId, draft) ?? '')
          : ''
  }
}

export function AutomationAgentLaunchPicker({
  draft,
  workspace,
  authority,
  visibleAgents,
  settings,
  surface,
  chatSupported,
  pickerTriggerClassName,
  onDraftChange
}: {
  draft: AutomationDraft
  workspace: ProspectiveWorkspace
  authority?: AutomationAuthorityRef
  visibleAgents: AgentCatalogEntry[]
  settings: GlobalSettings | null
  surface: 'chat' | 'terminal'
  chatSupported: boolean | null
  pickerTriggerClassName?: string
  onDraftChange: (updater: (current: AutomationDraft) => AutomationDraft) => void
}) {
  const t = useTranslate()
  const state = useAppStoreWithHostStatuses(selectAgentLaunchRouteView)
  const [menuOpen, setMenuOpen] = useState(false)
  const [catalogAgent, setCatalogAgent] = useState<AgentPickerEntry['agent']>()
  const route = buildAgentLaunchRouteInput(state, { agent: draft.agentId, workspace })
  const host = parseExecutionHostId(route.executionHostId)
  const detectionTarget = useMemo(
    () => agentDetectionTargetForHost(route.executionHostId, workspace.worktreeId),
    [route.executionHostId, workspace.worktreeId]
  )
  const capabilities =
    authority?.kind === 'desktop'
      ? [AUTOMATION_LAUNCH_SETUP_RUNTIME_CAPABILITY]
      : authority?.kind === 'runtime'
        ? resolveHostCapabilities(state, `runtime:${authority.environmentId}`)
        : null
  const modern = capabilities?.includes(AUTOMATION_LAUNCH_SETUP_RUNTIME_CAPABILITY) === true
  // Launch setup's Permissions and Arguments fields read the agents while the menu is closed.
  const observation = useAgentMenuObservation({ workspace }, menuOpen || modern, detectionTarget)
  const supplemental = editsSupplementalArguments(draft, modern)
  const legacyDraft = supplemental
    ? {
        ...draft,
        extraAgentArgs:
          draft.launchArgumentsInput?.kind === 'supplemental'
            ? draft.launchArgumentsInput.value
            : draft.extraAgentArgs
      }
    : legacyArgumentsDraft(draft)
  const showLegacyArguments =
    surface === 'terminal' &&
    (!modern || Boolean(draft.extraAgentArgs || draft.launchArgumentsInput))
  const model: NewTabAgentMenuModel = useMemo(() => {
    if (observation.model.state === 'loading') {
      return observation.model
    }
    const visibleIds = new Set<string>(visibleAgents.map((agent) => agent.id))
    const observedRows = observation.model.rows.filter((row) => visibleIds.has(row.agent))
    const observedAgents = new Set(observedRows.map((row) => row.agent))
    const unreadyReason =
      observation.model.detection.detectedIds === null
        ? ('check-failed' as const)
        : ('not-installed' as const)
    const unreadyRows = visibleAgents
      .filter(({ id }) => !observedAgents.has(id))
      .map(({ id }) => ({
        kind: 'chat-unavailable' as const,
        agent: id,
        reason: unreadyReason,
        executionHostId: host?.id
      }))
    return {
      ...observation.model,
      rows: [...observedRows, ...unreadyRows]
    }
  }, [observation.model, visibleAgents, host?.id])

  const observed = useAgentLaunchPickerInventory(
    workspace.worktreeId,
    model,
    modern,
    catalogAgent ?? (isTuiAgent(draft.agentId) ? draft.agentId : undefined)
  )
  // Why a second, one-row inventory: the menu only lists live models while it is open, so a field
  // outside it would fall back to the built-in seed (fable/opus) instead of the host's real list.
  const fieldModel: NewTabAgentMenuModel = useMemo(
    () =>
      // FORK: the upstream model became a loading/settled union (#68184-era reshaping);
      // keep the loading shape as-is and narrow to the drafted agent once settled.
      model.state === 'settled'
        ? { ...model, rows: model.rows.filter((row) => row.agent === draft.agentId) }
        : model,
    [model, draft.agentId]
  )
  const fieldObserved = useAgentLaunchPickerInventory(
    workspace.worktreeId,
    fieldModel,
    modern,
    // The draft's agent id widened upstream to a catalog id union; the inventory hook still
    // takes a TuiAgent, so narrow with the same guard this file already uses above.
    isTuiAgent(draft.agentId) ? draft.agentId : undefined
  )
  const fieldEntry = fieldObserved.find((entry) => entry.agent === draft.agentId)
  const { entries, draftForEntry } = useAutomationAgentPickerEntries(
    observed,
    state,
    draft,
    workspace,
    visibleAgents,
    surface
  )
  const scope = useAgentPickerDraftScope(JSON.stringify([workspace, authority, draft.agentId]))
  const onPick = useCallback<ComponentProps<typeof AgentLaunchPicker>['onPick']>(
    (agentId, accepted, _entry, pickedSurface) =>
      onDraftChange((current) =>
        pickAutomationLaunch(current, agentId, accepted, pickedSurface, modern, surface)
      ),
    [onDraftChange, modern, surface]
  )
  return (
    <>
      <AgentLaunchPicker
        model={model}
        entries={entries}
        agent={draft.agentId}
        draftScope={scope}
        triggerLabel={
          visibleAgents.find((agent) => agent.id === draft.agentId)?.label ?? draft.agentId
        }
        setupDisabled={!modern}
        launchDefaults={modern ? AgentLaunchDefaultsFields : undefined}
        draftForEntry={draftForEntry}
        onOpenChange={setMenuOpen}
        onCatalogOpen={setCatalogAgent}
        onPick={onPick}
      />
      {modern ? (
        // FORK: 自动化表单显式展示/选择模型（上游只在行内二级菜单里选）。
        <AutomationModelField
          entry={fieldEntry}
          draft={draft}
          surface={surface}
          triggerClassName={pickerTriggerClassName}
          onDraftChange={onDraftChange}
        />
      ) : null}
      {!modern ? (
        <AutomationSurfaceField
          draft={draft}
          settings={settings}
          supported={capabilities === null ? null : chatSupported}
          onDraftChange={onDraftChange}
        />
      ) : null}
      {showLegacyArguments ? (
        <AutomationExtraAgentArgsField
          draft={legacyDraft}
          onDraftChange={(update) =>
            onDraftChange((current) => {
              const supplemental = editsSupplementalArguments(current, modern)
              const visible = supplemental
                ? {
                    ...current,
                    extraAgentArgs:
                      current.launchArgumentsInput?.kind === 'supplemental'
                        ? current.launchArgumentsInput.value
                        : current.extraAgentArgs
                  }
                : legacyArgumentsDraft(current)
              const next = update(visible)
              if (next.extraAgentArgs === visible.extraAgentArgs) {
                return { ...current, reuseSession: next.reuseSession }
              }
              return {
                ...editAutomationLegacyDraft(current, next.extraAgentArgs, supplemental),
                reuseSession: next.reuseSession
              }
            })
          }
        />
      ) : modern && draftExtraAgentArgsNeedFreshSession({ ...draft, surface }) ? (
        <div className="mt-2 flex items-center justify-between gap-2">
          <p className="text-xs text-destructive">
            {t(
              'auto.components.automations.launchSettings.needsFreshSession',
              'Agent launch settings require a fresh session for every run.'
            )}
          </p>
          <Button
            type="button"
            variant="outline"
            size="xs"
            className="shrink-0"
            onClick={() => onDraftChange((current) => ({ ...current, reuseSession: false }))}
          >
            {t('auto.components.automations.extraAgentArgs.useFreshSessions', 'Use fresh sessions')}
          </Button>
        </div>
      ) : null}
    </>
  )
}
