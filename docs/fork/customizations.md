# Kiln 定制地图与决策记录

本文件是 KilnWorkstation（`stablyai/orca` 的非官方衍生版）相对上游
**全部架构级定制与决策的唯一仓库级索引**。代码里的 `// FORK:` 注释解释
"这行为什么不同"，本文件解释**整体方案、选型理由、吸收风险和挂起项**。

> **维护规则（强制）**：凡是架构变动、方案选型、关键决策——包括"决定不做
> 什么"和挂起项——必须在**同一个 PR** 内更新本文件（对应章节 + 文末决策
> 日志）。仅写代码注释不算落地。此规则随仓库走，换机、换人、换 agent
> 均生效。例行跟随上游的吸收不需要新决策日志，但暴露了新的吸收高风险触点
> 时要补第 7 节。

最后更新：2026-12-08（恢复并更新 §5.3 super-agent 纲领：上游 Bots 已吸收，评审群组工作流资产立项；版本号跟随基线 tag 见 §8、§9 的 12-07 条）

## 1. 总览

| #   | 区域                            | 性质                       | 触点规模                                        |
| --- | ------------------------------- | -------------------------- | ----------------------------------------------- |
| 1   | 品牌与身份（Kiln / 海狸）       | 产品个性化                 | 最大，~25 文件                                  |
| 2   | 终端侧会话（Side Conversation） | 自有产品功能之一           | 3 源文件 + 测试                                 |
| 3   | 与官方 Orca 共存的隔离层        | 安装/运行时基建            | ~15 文件                                        |
| 4   | 更新策略                        | 禁用官方更新，预留自建通道 | 4 文件                                          |
| 5   | vendor 跟随机制                 | 每日吸收上游的自动化       | `.github/workflows/vendor-*`、`scripts/vendor/` |
| 6   | 测试守护                        | 保留/新增的 FORK 测试      | 19 个测试文件                                   |
| 7   | 自动化编辑器（显式模型字段）    | 自有产品功能               | 1 新文件 + 2 上游文件 + i18n                    |
| 8   | Super-agent 工作流资产          | 仓库外资产（零 vendor 改动） | `G:/orca/kiln-superagent/`，不进 src 树         |

深改点统一标 `// FORK: <原因>`（NSIS 用 `; FORK:`，YAML/Markdown 用
`<!-- FORK: -->`），每月用 `git grep -n "FORK:"` 审计，footprint 目标只减不增。

## 2. 品牌与身份

### 2.1 运行时改名（核心架构决策）

**方案：上游 i18n catalog 一字不改，品牌名在翻译收口统一替换。**

- 收口位置：`src/shared/orca-i18n-instance.ts` 工厂的 `translate()`
  （2026-11-03 上游把 main/renderer 两套 i18n 收敛成这个共享工厂；**不要再
  去旧的 main-i18n.ts / renderer i18n.ts 挂改写**）。
- 改写器：`src/shared/fork-brand.ts` 的 `rebrandProductName()`。
- 测试与 e2e 构建用构建常量 `KILN_BRAND_RENAME_DISABLED` 编译掉改写
  （vitest 与 Playwright 断言的是上游原文）；define 在 `electron.vite.config.ts`
  里按 `--mode e2e` 注入，main 与 renderer 两个 build 都要注入。

**为什么这样选**：catalog 与上游逐字一致 → 吸收时新增/修改文案零冲突；
品牌词表只维护 `fork-brand.ts` 一处。代价：品牌逻辑依赖收口位置，上游若
再次重构 i18n 实例，需要重新挂载（见第 7 节）。

### 2.2 身份矩阵

| 维度                           | 值 / 处理                                                                                  | 文件                                                                                                                                                  |
| ------------------------------ | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| appId（Win）/ bundle id（mac） | `com.kilnworkstation.kiln`（dev: `.dev` 等）                                               | `config/electron-builder.config.cjs`、`src/main/startup/profile-startup/dev-instance-identity.ts`                                                     |
| Windows AUMID                  | `com.kilnworkstation.kiln`，dev 应用名 `Kiln Dev`                                          | `dev-instance-identity.ts`（含守护测试，上游 #36600 删过，我们保留）                                                                                  |
| 窗口默认标题                   | `Kiln`                                                                                     | `src/main/window/createMainWindow.ts`                                                                                                                 |
| Linux WM class                 | 跟随产品名                                                                                 | 身份/窗口相关文件                                                                                                                                     |
| 托盘                           | 文案/tooltip 用 Kiln；glyph 为 22×22 方形海狸（不是上游 22×14 wordmark），角标布局相应调整 | `src/main/tray/system-tray.ts`、`tray-dev-badge.ts`                                                                                                   |
| 通知标题（含 mobile push）     | Kiln                                                                                       | `src/main/ipc/notification-system-settings-link.ts`、`src/main/runtime/push/push-dispatcher.ts`、`config/scripts/build-notification-status-macos.mjs` |
| macOS 隐私用途描述             | "Kiln allows …" 全套                                                                       | `electron-builder.config.cjs`                                                                                                                         |
| helper / 终端 host bundle      | 带 fork 名（隐私弹窗用户可见）                                                             | `config/scripts/macos-terminal-host-bundle.cjs`、`dev-electron-bundle-identity.mjs`                                                                   |
| launchd 标签                   | fork bundle 身份，与官方 Orca 不互踩                                                       | `src/main/daemon/macos-daemon-job-label.ts`                                                                                                           |
| 图标                           | 海狸：全平台应用图标 + 应用内标志（全彩，不套 invert 滤镜）                                | `src/shared/app-icon.ts`、settings/onboarding/sidebar 等渲染组件、`src/renderer/src/assets/main.css`                                                  |

### 2.3 有意保留的上游身份

- **`orca:` 深度链接协议不改**：已有链接与 OAuth 回调依赖它
  （`src/shared/external-conversation-link.ts` 等按此假设工作）。
- **package.json 的 `name` 保持 `orca`**：安装期差异由 NSIS 钩子收口
  （见 3.1），避免牵动大量以上游包名为前提的脚本与缓存逻辑。
- 文档关联 ProgID `Orca.Markdown` / `Orca.Tabular` 暂不改（见第 8 节挂起项）。

## 3. 与官方 Orca 共存的隔离层

目标：同一台 Windows 机器上，Kiln 与正式版 Orca 可同时安装、同时运行、
数据与窗口互不干扰。2026-11-04 安装实测全项通过。

| 维度                             | Kiln 落点                                    | 实现文件                                                                                                                                                   |
| -------------------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 安装目录                         | `%LOCALAPPDATA%\Programs\Kiln`               | `config/nsis/orca-installer-hooks.nsh` 顶部 `!undef` 重定义 `APP_FILENAME`/`APP_PACKAGE_NAME`（守护测试 `config/scripts/nsis-install-isolation.test.mjs`） |
| 更新器下载缓存                   | `%LOCALAPPDATA%\Kiln-updater\installer.exe`  | 同上，重定义 `APP_INSTALLER_STORE_FILE`                                                                                                                    |
| userData / 单实例锁              | `%APPDATA%\Kiln`                             | `src/main/startup/configure-process.ts` 打包分支 `app.setPath('userData', …)`，**必须在请求单实例锁之前**                                                  |
| daemon host（Win）               | `%LOCALAPPDATA%\Kiln\daemon-host{-profiles}` | `src/main/daemon/daemon-host-relocation.ts`；NSIS 卸载只 RMDir 自己这两个，绝不删官方 Orca 的副本                                                          |
| daemon 数据根 / XDG（mac/Linux） | fork 自己的根、`~/.kiln`                     | `src/main/orcad/orcad-app-paths.ts`（守护测试是上游 #36894 删掉后我们加回的）                                                                              |
| profiles                         | fork 自己的根                                | orcad 相关                                                                                                                                                 |
| 语音模型共享缓存（Win）          | `%PROGRAMDATA%\Kiln\speech-models`           | `src/main/speech/model-cache-path.ts`（含 ASCII 路径守护测试）                                                                                             |
| 日志目录                         | fork 名称                                    | `src/main/observability/logs-directory.ts`                                                                                                                 |
| macOS TCC 监听                   | 只监听自己的 bundle id 集合                  | `src/main/macos-permissions/macos-tcc-prompt-watch.ts`（含守护测试）                                                                                       |
| CLI 启动器回收                   | `/opt/Kiln` 加入识别列表（旧变体保留）       | `src/main/cli/cli-command-inspection.ts`                                                                                                                   |
| CLI dev 路径（Win）              | `Programs\Kiln Dev\bin`                      | `src/main/cli/cli-install-location.ts`                                                                                                                     |

**单实例隔离原理**：Electron 单实例锁按 userData 路径加锁。两边 userData
分离后，双击 Orca 时官方 Orca 拿自己的锁、开自己的窗口，Kiln 收不到
second-instance 事件。2026-11-04 实测：Kiln 运行中启动 Orca，前台窗口属
`Programs\orca\Orca.exe`；二次启动 Kiln 仅出现瞬时交接 PID。

**打包/安装验收红线**（源于 2026-11-03 的覆盖事故）：只看 exe 名/元数据
不够，必须实际安装后核对安装目录、更新缓存目录、两个 appData 根、锁文件、
快捷方式目标。electron-builder 26 oneClick 的这些路径取 **package.json
`name` 的 sanitizedName**，不看 productName/executableName。

## 4. 更新策略

**决策：Kiln 没有自己的签名发布通道之前，彻底不查询官方更新。**

接受官方"更新"会下载/安装官方 Orca（早期还会直接覆盖 Kiln 安装）。

- 总开关：`src/shared/fork-updates.ts` 的 `FORK_UPSTREAM_UPDATES_ENABLED`
  ——生产 `false`；测试运行时 `true`（上游更新逻辑的测试覆盖保持有效）。
- 后台检查总闸（2026-12-28 上游重组后）：`updater/lifecycle/updater-settings.ts` 的
  `areBackgroundChecksEnabled()` —— `FORK_UPSTREAM_UPDATES_ENABLED && effectiveMode() !== 'off'`。
  上游把调度/监控拆进 `updater/checks/`（`update-checks.ts`、`update-check-monitors.ts`、
  `update-check-schedule.ts`）后，全部调用点都经这一个方法，故一处守护覆盖整片；旧的
  `updater-scheduling.ts`、`updater-menu-checks.ts` 已被上游删除。
- 其余短路：`updater/lifecycle/updater-setup.ts`（dev-channel 构建列表返回空、release feed
  指向 fork）。守护测试：`src/main/updater/updater.fork-updates-disabled.test.ts`。
- 打包 `publish` 指向 `pandasquirrel/KilnWorkstation`
  （`config/electron-builder.config.cjs`）。
- 重新启用的前提：Kiln 自己的签名发布产物 + feed 就绪；届时翻转开关并处理
  挂起项（第 8 节）。

## 5. 自有产品功能

### 5.1 终端侧会话（Side Conversation）

终端面板里把当前 agent 会话**分叉到分屏新 pane 继续对话**；源 pane 保持
原会话唯一写入者（CLI fork 出新 agent id 保证安全）。

- 渲染侧：`src/renderer/src/lib/agent-side-conversation-fork.ts`、
  `src/renderer/src/components/terminal-pane/pane-agent-session-id.ts`、
  `use-terminal-pane-projection.ts`（右键菜单入口 + 不可分叉提示）。
- argv 构造：`src/shared/agent-launch/startup/agent-resume-argv.ts`
  （2026-11-04 起的新路径；上游目录重组频繁，import 路径是吸收高风险点）。
- 新增 i18n 键直接进 en.json（`sideConversation.*` 等），非品牌词不经
  运行时改写。

### 5.2 自动化编辑器：显式模型字段

上游自动化创建/编辑的智能体选择器只把模型放在行内二级菜单（行右侧的
`›` 子面板），且触发器带固定 `triggerLabel`，表单上看不到、也无法直接
选择已运行模型。FORK 在智能体字段下新增独立「模型」下拉：回显当前生效
模型、可直接修改、首项为「跟随智能体默认」，创建任务前即可看清运行环境。

- 写入不新增字段：仍复用 `pickAutomationLaunch` →
  `foldAutomationSourceEdit` 的既有调和链路，落到
  `launchPreferences.model`（与选择器内部同一路径，`--model` 参数同步）。
- 新文件 `src/renderer/src/components/automations/authoring/
  AutomationModelField.tsx`（上游无对应文件，吸收冲突面小）。
- 上游文件只加挂载点：`AutomationAgentLaunchPicker.tsx`（import + 渲染）
  与 `AutomationEditorSettingsSidebar.tsx`（传入 `pickerTriggerClassName`）。
- i18n 新键 `auto.components.automations.AutomationModelField.*`
  （en.json 由 `sync:localization-catalog` 生成，zh.json 手补）。
- 上游若实现同类字段，吸收时删除本定制并在决策日志标 superseded。

### 5.3 Super-agent 建设纲领（2026-11-26 立项，2026-12-08 恢复并修订）

**定位：建设跑在上游编排引擎之上的工作流资产（场景配方、护栏、授权
边界），不建设引擎本身。** 上游已把 super-agent 立为正式设计目标
（stablyai/orca#37407）；编排子系统 churn 极高（30 天 2239 次文件变更），
且插件 API 对编排运行时全盲（hook 只见 prompt 文本，不见
run/gate/dispatch），私改引擎等于永久冲突税且无逃生通道。资产全部放在
仓库外 `G:/orca/kiln-superagent/`，本仓库零 src 改动、零 FORK 标记。

**六阶段闭环（业内三流派的统一形态，即自适应自治）及当前载体：**

| 阶段 | 内容 | 当前载体 |
| ---- | ---- | -------- |
| ① 共议 | 人与 AI 共同讨论、AI 补信息/挑漏洞 | Orca Bots 群（v1.4.278 起吸收）、群内 @ |
| ② 授权 | 人拍板，形成无歧义指令与边界 | bot 权限模式 Ask for approval、Needs you |
| ③ 执行 | AI 自主拆解、调度 worker、端到端干完 | `orchestration worker-start`（new-child worktree） |
| ④ 升级 | 超出授权边界时暂停交还人类 | `orchestration ask`、decision gate |
| ⑤ 验收 | 人评估结果，合并/驳回 | worker_done 后人审、PR review、群内复核 |
| ⑥ 留痕 | 决策依据、过程、验收结论可回放 | `kiln-superagent/records/`、bot memory、本文件 §9 |

> 实测修正（2026-11-27，trial-001）：gate 在 1.4.214 无人类通知通道、无
> 专属 UI，只是编排库 pending 行，消费者是 agent；人机拍板的实际载体是
> 对话呈递 + coordinator 代 gate-resolve。Bots 落地后改用 Needs you 作为
> 人机接缝，真刹车必须建在执行路径上（权限模式/worker 任务书护栏）。

**评审群组（2026-12-08 立项，4 bot + 1 group，资产：
`G:/orca/kiln-superagent/bots/`）：**

| 席位 | 内部名 | 职责 | 裁决权 |
| ---- | ------ | ---- | ------ |
| B0 协调记录员 | `b0-scribe` | 主持共议、收口、维护 records 四件套、呈递拍板项 | 无技术裁决权 |
| B1 需求方案分析员 | `b1-analyst` | 澄清/复现/方案设计/头脑风暴，五段式输出 | 方案推荐权 |
| B2 安全漏洞审查员 | `b2-sentry` | 安全风险 + 代码漏洞检测 | 安全独立否决 |
| B3 架构合规守护者 | `b3-gatekeeper` | 合规性 + 结构符合度 + 破坏性/FORK 边界 | 结构独立否决 |

人是唯一拍板者；`absorb-coordinator` 为特邀不常设（带 GitHub 写权限，
仅 vendor 吸收议题临时入群）。B2/B3 并行独立评审防附和，分歧原文上报。
群规、编号规则（REQ/BUG/Q/DEC/IDEA）、动作风险矩阵见
`bots/group-charter.md`；SOUL 红线与本文件禁令逐条对齐。

**成熟度路线（每级驻留 ≥2 周，以"节省的人工注意力"为毕业证据，
不许越级）：**

- M0 单自动化定时跑、只读护栏（分诊 issue，现状）。
- M1 单闭环：automation → worker（独立 worktree）→ 阻塞点拦人审 →
  worker_done。trial-001（FORK 标记只读审计，2026-11-27）已完成首次
  闭环、零越权；trial-002（含 `orchestration ask` 真阻塞验证）任务书
  已备待演；群组首次手动演练是 M1 第二次闭环。
- M2 监督层：外部脚本汇总全部"等人"会话，一条消息看全局；命令面以
  立项当时 `--help` 实测为准（1.4.293 候选：`orca bot chats`、
  `orchestration inbox`、`gate-list`；旧文档的 `orca chat list/read`
  已失效，该版本 `orca chat` 仅余 `rename`）。
- M3 多 worker DAG + webhook 事件驱动 + token 预算硬封顶；须先有一次
  被围栏成功拦住的故障演练。
- ~~M4 上游 bot 原语 GA 后配方迁入官方容器~~：**前提已提前到位**——
  Bots 域随 v1.4.278（4603 commits）吸收，`src/main/bots/` 当前零 FORK
  标记；群组直接建在官方原语上，M4 剩余内容仅为外部脚本退役与 footprint
  复核。

**动作风险矩阵（三档；每次放权先改本表与 group-charter 第 6 节）：**

| 档 | 动作 |
| -- | ---- |
| 自动 | 只读调研、群内发言、bot memory 与 records/ 写入、已授权连接器内评论打标签 |
| 审批（人对本事项明确同意后） | 隔离 worktree 内 worker 改动、建 PR/push 特性分支、对外发言、新增 automation/连接器 |
| 永久禁止 | merge/push main、rebase/squash、关 issue、仓库设置/分支保护/可见性、启停 workflow、改 `AGENTS.md` 与 `docs/agents-md-refs/`、编排引擎私改 |

token 花费：M0–M1 用量日报，M3 起单运行硬上限 + 月度预算，依托
ai-usage 插件计量。webhook 占位符未替换前不启用任何 webhook 自动化。

**上下文载体（①→②接缝）：** 共议结论沉淀为 design doc（背景/已确认
条款/决策日志/开放问题/落盘决定五段式），先以 skill 工作流与
records/ 文档落地（零 vendor 改动）；产品化的会话内决策面板走插件，
待上游 bot/编排表面稳定后再评估，不在 native-chat 高 churn 区私改。

**硬性禁令：** 禁止改 `src/main/runtime/orchestration`、
`src/shared/orchestration`、`src/cli/orchestration`（2026-12-08 核实：
旧 `src/cli/handlers/orchestration` 路径已不存在）及 orchestration.db
schema；发现的引擎缺口一律向上游提 issue/PR（已有外部贡献被合入的先例：
chat CLI 经 stablyai/orca#40836 合入）。上游发送者认证（#17557）未定稿
前，外部 supervisor 只持最小权限 token。

## 6. vendor 跟随机制

详见 `scripts/vendor/README.md`（分支拓扑、secret、CI 分片、吸收 SOP、
冲突红线、术语表）。要点：每日机器人镜像+开吸收 PR；冲突开
`vendor-conflict` issue；只 merge 不 rebase；吸收 PR 的质量门禁只审 fork
footprint；main 推送跑 4 分片全量 + cross-version；吸收带进来的上游
workflow 自动禁用（只留 vendor-ci/vendor-sync）。

## 7. 吸收高风险触点 checklist

每次解吸收冲突时按此走查（都是实际踩过的）：

1. **i18n 收口**：确认 `rebrandProductName` 仍挂在共享 translate 工厂。
2. **目录重组 + 我方文件**：上游按"owner"重组目录（updater→lifecycle/
   releases/…，browser→guest-lifecycle/…，shared/agent-launch/…）时：
   - 函数体内的 FORK 改动通常被 git 自动保留（rename+modify 三方合并），
     冲突多在 import 段——跟随新路径、修正相对深度即可；
   - **我方新增的测试/文件也要一起搬家并更新 mock 路径**（本次 fork
     updater 测试从 `src/main/` 搬进 `src/main/updater/`）；
   - **fork 自有文件不在上游 rename 集合里，import 不会被自动改**：
     2026-11-05 吸收 v1.4.249 时 `shared/agent-status-types`
     →`agent-status/contracts/…`、`shared/stable-pane-id`
     →`workspace-layout/stable-pane-id`、`shared/ai-vault-types`
     →`ai-vault/contracts/…`，两个侧会话文件的旧路径 import 全靠完整
     `pnpm tc` 才抓到（grep `from '…shared/<旧模块名>` 可提前定位）。
   - **2026-11-11 吸收 v1.4.256 的 owner 重组**：terminal-pane 拆成
     `context-menu/`、`controller/`、`chat/`、`session-fork/`、
     `session-continuation/`、`layout/split/`，`pane-agent-session-id`
     → `lib/agent-session/identity/`；daemon host 模块
     → `daemon/executable-host/windows/`；CI/打包脚本
     → `config/scripts/ci/unit-selection/dependency-graph/`、
     `config/scripts/desktop-distribution/macos/`。侧会话的
     `use-terminal-pane-context-menu`/`use-terminal-pane-projection`
     改动过大，没被识别成 rename（旧文件被上游删除、我方修改留在原地）：
     要把 fork 改动手工并进新 owner 路径（菜单 hook 的
     `onOpenSideConversation`、`chat/use-terminal-pane-chat-projection.ts`
     的菜单 gate）后再删旧文件。
3. **本地验证必须跑完整 `pnpm tc`**（含 renderer 项目），`tc:node` 会漏掉
   渲染侧定制文件的坏 import；随后跑受影响目标测试。
4. **merge commit 前必须 `git add -A`**：index 快照早于后续修复会造成
   "本地绿、CI 红"。
5. **上游"低价值测试清理"删除的文件**：若承载我方身份/路径断言，按
   FORK 保留并加注释（已有先例：dev-instance-identity、orcad-app-paths、
   macos-tcc-prompt-watch）；若被删测试不含我方断言（如 2026-11-05 的
   `pane-agent-session-id.test.ts`，只覆盖上游 id 函数），随上游删除、
   不保留——判据是 `git log <base>..origin/main -- <file>` 有无 fork 提交。
   2026-11-11 又遇批量删除（552 个注册 + 58 个套件）：上游删掉整个
   `TerminalContextMenu.test.tsx` 与 press-and-hold 组件套件，但其中
   含侧会话菜单项与 Kiln bundle domain 断言，于是只迁走这些 FORK 用例
   （到 `context-menu/TerminalContextMenu.test.tsx` 和
   `macos-press-and-hold-default.test.ts` 的 fork domain 用例），
   其余上游用例不保留；保留的测试要跟着 owner 路径搬家。
6. **mobile 工作区**：吸收后 `cd mobile && pnpm install --frozen-lockfile`，
   上游可能加依赖（expo-localization 先例），否则 build:mobile-web 失败。
7. **Electron 小版本升级**：同主版本 ABI 不变时（如 43.8.1→43.8.6，
   ABI 148）`native/*/bin/win32-x64-<abi>/` 可直接复用，
   `ORCA_REUSE_PREPARED_NATIVE_RUNTIME=1` 打包即可。
8. **语义重叠文件**：issue 报告第 2 节每个文件都要人工过一遍，文本能合
   ≠ 行为对。
9. **2026-11-27 吸收 v1.4.257→v1.4.278（4603 commits，含 Orca Bots）的新触点**：
   - **无冲突文件也会断**：上游重构常量/模块后，自动合并的文件可能引用
     已删符号（先例：`check-test-file-runners.mjs` 引用被简化掉的
     `FORK_UNIT_EXCLUDE`）。吸收后必须跑完整 `pnpm tc`，不能只看冲突清单。
   - **测试搬迁（UD）三步**：`git ls-tree -r origin/vendor/upstream --name-only | grep <模块>`
     找源模块新位置 → 修测试 import（TS 省略扩展名，注意
     `shared/app-environment`→`shared/app-lifecycle/`、
     `shared/node-cli-command-resolution`→`shared/shell/command-resolution/`、
     orcad 测试随源进 `host-runtime/`）→ `git add` 新位 + `git rm` 旧位。
   - **测试 harness 被上游删除时**：不要救活整份旧套件，按 §7.5 抽出 FORK
     断言写成精简 `*.fork.test.ts` 放源模块旁（先例：orcad-browser-provider）。
   - **bots 是全新顶层域**（`src/main/bots/`）：与品牌 translate 工厂、
     userData 隔离无交集，但后续吸收要检查它是否引入新的产品名字面量。
   - **macOS terminal-host helper 品牌回退**：上游新增 bundle 自洽校验
     （CFBundleName 必须等于常量），旧字面 `Kiln` 改法失效，本次跟随
     `Orca Agents`，见 §8 挂起项；对应测试断言已联动改写。
   - **已自然消亡的 FORK 点（footprint 净减，不要复活）**：dev connector
     （上游移除该 source）、AutomationRunDetailsPage 面包屑 Kiln（PageFrame
     重构移除挂载点）。
10. **main 上 vendor-ci 的已知环境红灯（2026-11-30 定性；2026-12-25/12-28 逐套件复核修订）**：
    - `full-test` 的 `bash-prompt-command-composition`（5 例，纯上游测试、fork 零改动，
      Windows 本地 skip）。**归因订正**：并非"依赖定制 `ubuntu-slim` runner"——上游
      `unit-tests.yml` 的 unit lane 默认 runner 是 `ubuntu-24.04-arm`（hosted），
      `ubuntu-slim` 只出现在 docs/node-server 等 lane。真实机制是标准 ubuntu-latest 镜像的
      `/etc/profile` 链把 `PROMPT_COMMAND` 预置为 `__systemd_osc_context_precmdline`
      （本仓 0 命中），而该测试的 rcfile 会 `source /etc/profile`、只剥 `BASH_ENV/ENV`
      不剥 `PROMPT_COMMAND`，派发器遂捕获到宿主注入的钩子。
      **排除机制（2026-12-28 起）**：上游 `0e2e2ccbe08 (#83603)` 废除 advisory unit
      selection 后，`UNIT_EXCLUDE` 的每一项都被 `check-test-file-runners.mjs` 要求有
      dedicated job 认领，因此 fork 排除不再走 `FORK_UNIT_EXCLUDE`，改为
      `ci-unit-files.mjs` 导出的 `FORK_VITEST_EXCLUDE`：由 `config/vitest.config.ts`
      两条 exclude 分支实际生效，并被 `check-test-file-runners.mjs` 纳入 unit runner
      排除模型（避免"审计以为会被跑"的静默漏洞）。恢复条件见 §8 同项。
    - `daemon-host-path-budget`（Windows conpty 概念在 Linux runner 不成立）**已由 PR #56
      修复**：补 `await`（上游 #57347 把 `getRelocatedDaemonHost` 改异步后保留测试跨平台
      真失败）并加 `skipIf(非 win32)`。
    - `cross-version-test`：partial clone 的 promisor 指向 fork origin、缺上游历史 tag
      对象（`upload-pack: not our ref`）**已由 PR #58 止血**（取回上游 tag 后 unset origin
      的 promisor 并显式指向 upstream），合并后 main push 已转绿；长期修法仍是 harness
      依次尝试各 promisor。
    - `lock (windows-2025)` 的 node-gyp 失败：标准 runner 编译
      `@vscode/windows-process-tree` 的长期环境问题，自 2026-11-04 起 main 一直
      如此，非 required 检查，不阻塞 PR 合并。
    - **第 4 类（fork 自有测试，2026-12-02 补登并已修复）**：
      `local-build-compatibility-contract.fork.test.ts` 硬编码 pin 了
      `daemonProtocolVersion: 62`，上游协议号持续演进（v1.4.284 已到 67），自
      #37 吸收（2026-12-01）起 main 一直红，前 3 类定性时漏登。与纯环境红灯
      不同，这是 fork 守护测试自身的脆弱断言。同日 hotfix 移除协议号 pin：
      TS/JSON 对齐已由 `toEqual` 守护、fork 身份由 `appId` 断言守护、向后兼容
      由 `attachableDaemonProtocolVersions.toContain(62)` 守护，pin 演进值不增加
      任何守护价值。**教训：fork 守护测试只 pin fork 自己拥有的身份字段，禁止
      pin 上游持续演进的版本号。**
    - 处置原则：这些不覆盖任何 fork 定制，吸收时不要当作冲突回归排查；若需要
      main 全绿，用 `FORK_VITEST_EXCLUDE`（vitest 与 mirror 审计同时生效）和
      job 级 `if: false` 处理，排除项必须带恢复条件注释；不要再写 `UNIT_EXCLUDE`。
11. **吸收 PR 必须开在 `vendor/sync-latest` 分支（2026-12-01 实测教训）**：
    vendor-ci.yml 的 verify job 对 `head_ref == vendor/sync-latest` 用上游足迹
    基线（`ORCA_CODE_QUALITY_BASE=merge-base(upstream)`），合并进来的上游 lint
    债不计入新增；其他分支名走 main 基线，上游既有 warning 会被当成新增阻塞
    （#36 因此关闭，同一 merge commit 迁回 sync-latest 开 #37 后通过）。
    正确流程：sync-latest 快进到最新 main → merge upstream → 同分支开 PR，
    禁止新建 `vendor/absorb-*` 类分支做吸收。
12. **吸收 PR 验证全绿后直接开正式 PR，不要留 draft（2026-12-01 实测）**：
    草稿 PR 的 Merge 按钮禁用，全绿也无法合并，需额外 `gh pr ready` 转正，
    #37 因此被临时阻止。draft 只在验证未完成时临时使用。网络受阻时 git 加
    `-c http.proxy=http://127.0.0.1:10808`、gh 前置 `HTTPS_PROXY` 走系统代理，
    直连重试耗尽不要无限等待，代理仍不通才挂 Needs you。
13. **super-agent/Bots 依赖面（2026-12-08 起）**：评审群组资产在仓库外
    （`G:/orca/kiln-superagent/`），无文本冲突，但依赖 CLI 契约与 Bots
    原语稳定。每轮吸收后：① 验证 `orca orchestration --help`、
    `orca bot --help` 命令面（worker-start、gate-*、ask、inbox、
    bot chats/reply 等）无缺失；注意 1.4.293 起 `orca chat` 仅余
    `rename`，旧 `chat list/read` 说法已失效，监督脚本不得引用；② 外部资产对 CLI 输出
    一律 `--json` 防御性解析，不依赖文本格式；③ Bots 群、权限模式
    （Ask for approval）、Needs you 行为若有变化，按
    `kiln-superagent/bots/README.md` 验收清单回归一次；④ 引擎禁区路径
    再核实（本轮已发现 `src/cli/handlers/orchestration` →
    `src/cli/orchestration` 的搬迁）。

## 8. 挂起项与触发条件

| 挂起项                                                                   | 现状影响                                                                                                     | 什么时候做                                                                                                     |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| electron-updater 缓存目录名仍是 `orca-updater`（取 package name）        | 无（更新整体禁用，不访问网络），但与官方版共享缓存目录名                                                     | 自建发布通道时，改自定义 `updaterCacheDirName` 并验证与旧缓存的关系                                            |
| 文件关联 ProgID 仍是 `Orca.Markdown`/`Orca.Tabular`                      | 与官方版共享 OpenWith 注册；卸载一方可能清掉另一方关联                                                       | 扩大分发前决定是否改 Kiln ProgID（`config/nsis/orca-installer-hooks.nsh`）                                     |
| Kiln 自建签名发布 feed                                                   | 更新功能关闭中                                                                                               | 有签名产物后翻转 `FORK_UPSTREAM_UPDATES_ENABLED`，发布指向 fork                                                |
| 冲突自动解的 A/B/C 档方案（rerere 判法入库 + 红线守卫 + draft PR）       | 冲突仍需人开 issue 后手工解                                                                                  | 用户明确批准后改 vendor-sync 机制（改前必须先问）                                                              |
| 安装面板版本号（2026-12-07 起跟随基线 tag）                     | 已落地：package.json `version` 在每轮吸收打包前改为基线 tag 号（首个为 1.4.293）；上游 main 不跳版故吸收不撞行，上游 cut release 跳版时借机会重新对齐 | 下次打包：版本号同步到当时的吸收基线；自建签名 feed 后再评估独立 Kiln 版本序列                    |
| `%APPDATA%\Orca` 里旧 Kiln 混用数据                                      | 2026-11-04 起 Kiln 改用 `%APPDATA%\Kiln`，旧数据未迁移                                                       | 如需迁移，写一次性迁移并明确来源数据归属（可能与官方版混在一起，默认不迁）                                     |
| macOS terminal-host helper 的品牌名（2026-11-27 起回退为 `Orca Agents`） | 隐私弹窗里 helper 显示上游名而非 Kiln；Windows 主力场景无影响                                                | 上游自洽校验放开常量改写后，连同 `.app` 目录名、sign-ignore 路径一起重新品牌化，并恢复 bundle 测试的 Kiln 断言 |
| `FORK_VITEST_EXCLUDE`（2026-12-28 起，取代 `FORK_UNIT_EXCLUDE`）          | `src/main/daemon/shell-readiness/testing/bash-prompt-command-composition.test.ts`——标准 ubuntu-latest 的 `/etc/profile` 注入 `__systemd_osc_context_precmdline` 污染 `PROMPT_COMMAND`，与 fork 定制无关（详见 §7 第 10 类） | 恢复条件任一满足即删除该条目：`full-test` runner 对齐上游 unit lane（`ubuntu-24.04-arm`）后复跑绿，或上游该测试不再 `source /etc/profile`／改剥 `PROMPT_COMMAND`；长期目标仍是清空。注意不要再塞进 `UNIT_EXCLUDE`：#83603 后该项必须有 dedicated job 认领，否则 `check-test-file-runners` 会失败 |
| vendor-ci 的 3 类环境红灯（2026-11-30 起登记，详见 §7.10）               | main 的 full-test 分片 3、cross-version、windows lock 非全绿；均不覆盖 fork 定制，verify 门禁与 3/4 分片为绿 | 需要 main 形式全绿时走 §7.10 的排除方案；治本需 self-hosted runner 或 promisor 改造，用户明确前不投入          |
| 评审群组首次演练 + trial-002（M1 第二次闭环）                            | 4 bot SOUL 与 group-charter 已落盘，群尚未在 Kiln UI 创建；trial-002 含 ask 真阻塞验证未演                    | 手动建群（步骤见 `kiln-superagent/bots/README.md`）后用真实小事项走完整共议；两次零事故 + 刹车 100% 有效前不接连接器、不建 automation |
| 编排引擎/schema 的任何 fork 私改（super-agent 相关）                     | 能力全部经上游原语 + 外部 CLI/skill 组合实现                                                                   | 上游 #37407 外部 supervisor 表面 GA 且编排区 churn 回落之后重新评估（见 §5.3）                                   |
| design doc 产品化（会话内决策面板插件）                                  | 先用 skill 工作流五段式文档与 records/ 兜底                                                                    | 上游 bot/编排插件表面稳定后立项，native-chat 区重构未收尾前不动                                                  |

## 9. 决策日志

| 日期       | 决策                                                                                                                 | 理由                                                                                        | 载体                                  |
| ---------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------- |
| 2026-10-26 | vendoring 只 merge 不 rebase/squash                                                                                  | 保留上游 SHA，rerere 可复用判法                                                             | `scripts/vendor/README.md`、CLAUDE.md |
| 2026-10-26 | 深改点统一 `// FORK:` 标记，footprint 只减不增                                                                       | 每月可审计，目标是做成扩展点向上游提 PR 后删除                                              | 全仓库                                |
| 2026-10-28 | 吸收 PR 质量门禁只审 fork footprint（基线=vendor/upstream 尖）                                                       | 上游存量 lint 欠账不该挡住吸收；回归归 main 全量通道                                        | vendor-ci.yml                         |
| 2026-10-31 | 品牌名运行时改写，catalog 保持上游原样                                                                               | 吸收零冲突、词表单点维护                                                                    | §2.1                                  |
| 2026-10-31 | 保留 `orca:` deep-link scheme                                                                                        | 兼容已有链接/OAuth                                                                          | §2.3                                  |
| 2026-11-03 | package.json `name` 不改，安装差异用 NSIS `!undef` 收口                                                              | electron-builder 路径全由 name 推导；改名牵动面太大                                         | §2.3、§3                              |
| 2026-11-03 | 安装隔离必须实测路径，不看元数据                                                                                     | 静默安装曾覆盖官方 Orca 程序文件                                                            | §3 验收红线                           |
| 2026-11-04 | userData/单实例锁固定 `%APPDATA%\Kiln`，旧数据不迁移                                                                 | 彻底消除与官方版的锁与数据共用；旧数据可能已与官方版混用                                    | §3、§8                                |
| 2026-11-04 | 自建 feed 前禁用一切官方更新查询                                                                                     | 官方"更新"会装回 Orca，与 Kiln 冲突                                                         | §4                                    |
| 2026-11-04 | 架构/决策必须随 PR 记入本文件（跨机/跨人生效）                                                                       | 决策只存在个人记忆里会随机器丢失                                                            | 本文件顶部维护规则                    |
| 2026-11-11 | 自动化编辑器新增独立「模型」字段（回显 + 可改）                                                                      | 上游模型只在行内二级菜单、表单不可见；创建前需明确运行环境                                  | §5.2、AutomationModelField.tsx        |
| 2026-11-27 | 吸收 v1.4.257→v1.4.278（4603 commits），27 冲突全部手工解；helper 品牌名临时回退上游；两个 FORK 点确认自然消亡不复活 | 上游 bundle 自洽校验使字面改名失效；dev connector 与旧 PageFrame 挂载点已被上游移除         | §7.9、§8、terminal-pane/orcad 各文件  |
| 2026-11-27 | 旧 orcad-browser-provider 测试套件不整体迁移，改写为精简 fork 守护测试                                               | 依赖的 test harness 被上游删除，182 行套件复活成本高于守护价值；FORK 断言是唯一需保留的资产 | orcad-browser-provider.fork.test.ts   |
| 2026-12-02 | fork 守护测试禁止 pin 上游演进版本号；移除契约测试的 daemonProtocolVersion 硬编码                                   | pin 62 被上游升到 67 顶红（#37 起漏登）；身份/对齐/兼容三层断言已覆盖守护意图，pin 只制造反复红灯 | local-build-compatibility-contract.fork.test.ts、§7.10 |
| 2026-12-07 | package.json 版本号改为跟随吸收基线 tag（1.4.214 → 1.4.293），不再永久停留在旧版                                      | 同号安装包无法区分代码批次；上游 main 不跳版使该行零吸收冲突，tag 号如实反映代码水位；兼容锚点 `SQLITE_PROFILE_RELEASE_FLOOR` 等历史字面量不动 | package.json、§8 |
| 2026-12-08 | 恢复 super-agent 纲领（§5.3，原 11-26 版曾 park 于未合并分支 ff404df）并立项 4 bot 评审群组；确认 M4 前提随 v1.4.278 Bots 吸收提前到位；引擎禁区 CLI 路径改记为 `src/cli/orchestration` | Bots 原语（群/worker/Needs you）零 FORK 可用，工作流资产放仓库外不增 footprint；实测 gate 无人类通知，刹车改挂权限模式与任务书护栏 | §5.3、§7.13、§8、`G:/orca/kiln-superagent/bots/` |
