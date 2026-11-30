/** DeepSeek Harness loads this browser entry as a lazy CommonJS factory. */
window.__ModuleLoader__.load({
  id: 'dsh-mcp-skill-manager',
  factory(require) {
    const { createElement: h, useCallback, useEffect, useId, useRef, useState } = require('react')
    const {
      Button, Input, Menu, Modal, SegmentedTabs, StateDot, Switch, Tag, Tooltip,
      IconDownloadOutlineRegular, IconEditOutlineRegular, IconEllipsisOutlineRegular, IconPluginPinwheelOutlineMedium,
      IconPlusOutlineRegular, IconRefreshOutlineRegular, IconSearchOutlineRegular, IconTrashOutlineRegular,
    } = require('@deepseek-ai/dsh-client-ui-primitives')
    const NS = 'mcpSkillManager'
    const SECTION = 'mcp-skill-manager'
    const API = '/api/mcp-skill-manager'
    const messages = {
      en: {
        title: 'MCP and skills', mcp: 'MCP servers', skills: 'Skills', refresh: 'Refresh', loading: 'Loading…',
        addMcp: 'Add server', addSkill: 'New skill', importFolder: 'Import folder', edit: 'Edit', editSkill: 'Edit SKILL.md',
        viewSkill: 'View SKILL.md', searchMcp: 'Search MCP servers', searchSkills: 'Search skills', noMatches: 'No matching results.',
        remove: 'Delete', enabledFor: 'Enable {name}', save: 'Save', cancel: 'Cancel', dismiss: 'Close',
        more: 'More actions', moreFor: 'More actions for {name}', deleteServerTitle: 'Delete server', deleteSkillTitle: 'Delete skill',
        probe: 'Test connection', restart: 'Reconnect', authorize: 'Connect account', openAuth: 'Open authorization page',
        cancelAuth: 'Cancel authorization', signOut: 'Sign out', signOutConfirm: 'Sign out of {name}?',
        deleteMcp: 'Delete the server configuration for {name}?', deleteSkill: 'Permanently delete {name} and its files?',
        mcpEmpty: 'No MCP servers are configured.', skillEmpty: 'No skills found.',
        mcpUnavailable: 'The current profile does not have editable MCP settings.', externalMcp: 'Provided by a plugin or configuration row',
        readonlyMcp: 'Managed in the profile configuration', inheritedMcp: 'Inherited from a bundle',
        managedSkills: 'Profile skills', installedSkills: 'DSH user directory ({count})', discoveredSkills: 'Other discovered skills ({count})',
        linkedSkill: 'Symbolic link', linkedSkillSource: 'Source file', linkedSkillHint: 'Saving edits the source file used by this link and any other applications that read it.',
        saveLinkedSkill: 'Save to source file', deleteLinkedSkill: 'Remove the DSH installation link for {name}?',
        deleteInstalledSkill: 'Permanently delete the {name} installation from the DSH user directory?',
        incompleteSkills: 'Some skill sources could not be read. Refresh to try again.',
        'source.user-dsh': 'DSH user directory', 'source.user-agents': 'Shared user directory',
        'source.bundled': 'Bundled', 'source.runtime': 'Runtime',
        name: 'Server name', config: 'Server configuration (JSON)', template: 'Start from a template',
        http: 'Streamable HTTP', stdio: 'stdio', mcpHint: 'Use ${credential:NAME} for secrets in headers and environment variables.',
        skillDocument: 'SKILL.md', skillHint: 'Set name and description in the YAML frontmatter. Import a folder to include scripts, references, and assets.',
        skillTitle: 'New skill', mcpEditTitle: 'Edit {name}', viewSkillTitle: 'View {name}',
        skillTemplate: '---\nname: my-skill\ndescription: Describe what the skill does and when to use it.\n---\n\nWrite the instructions here.\n',
        saved: 'Saved {name}.', removed: 'Deleted {name}.', imported: 'Imported {name}.', restarted: 'Requested a new connection for {name}.',
        signedOut: 'Signed out of {name}.', probeOk: 'Connection test passed. Tools found: {count}.',
        probeFailed: 'The connection test failed.', cleanupFailed: 'The test could not confirm cleanup.',
        resultsTruncated: 'The tool list was truncated.',
        'status.connected': 'Connected', 'status.connecting': 'Connecting', 'status.reconnecting': 'Reconnecting',
        'status.waiting-credentials': 'Needs credentials', 'status.waiting-authorization': 'Needs authorization',
        'status.failed': 'Failed', 'status.disabled': 'Disabled', 'status.closed': 'Closed', 'status.pending': 'Pending',
        'status.enabled': 'Enabled', 'status.shadowed': 'Another skill uses this name', 'status.unavailable': 'Unavailable in catalog',
        'auth.starting': 'Preparing authorization…', 'auth.waiting-browser': 'Finish authorization in your browser.',
        'auth.exchanging': 'Completing authorization…', 'auth.committing': 'Saving authorization…', 'auth.failed': 'Authorization failed.',
        tools: '{count} tools',
        'error.invalid-request': 'The request is invalid.', 'error.invalid-json': 'Enter a valid JSON object.',
        'error.invalid-mcp-config': 'For stdio, enter a command. For Streamable HTTP, enter a URL. Check that the fields are valid.',
        'error.invalid-mcp-name': 'Use 1–32 letters, numbers, hyphens, or underscores for the server name.',
        'error.mcp-action-failed': 'The MCP manager could not complete the operation.',
        'error.mcp-config-rejected': 'DSH rejected the server configuration.',
        'error.invalid-skill': 'SKILL.md must contain valid YAML frontmatter with a name and a description of up to 1,024 characters.',
        'error.invalid-skill-name': 'Use up to 64 lowercase letters, numbers, or single hyphens for the skill name.',
        'error.skill-name-mismatch': 'The skill name in SKILL.md must match the folder or the existing skill name.',
        'error.invalid-file-path': 'The folder contains a repeated or unsupported file path.',
        'error.skill-storage': 'The skill directory has an unexpected layout. Check the files in the active profile.',
        'error.linked-skill-confirm': 'Use Save to source file to apply changes to this linked skill.',
        'error.too-large': 'The request exceeds the size limit. Skill imports allow up to 256 files and 8 MiB total, with 128 KiB for SKILL.md.',
        'error.name-taken': 'This name is already in use.', 'error.not-found': 'The item is no longer available.',
        'error.conflict': 'This item changed. Refresh the list and reopen the editor.', 'error.read-only': 'This item is read-only here.',
        'error.unavailable': 'This operation is unavailable.', 'error.operation-failed': 'The operation failed. Check the DSH host log.',
        'error.forbidden': 'Only the DSH owner can manage these settings.', 'error.network': 'Could not reach the MCP and skills plugin.',
      },
      zh: {
        title: 'MCP 与技能', mcp: 'MCP 服务器', skills: '技能', refresh: '刷新', loading: '正在加载…',
        addMcp: '添加服务器', addSkill: '新建技能', importFolder: '导入文件夹', edit: '编辑', editSkill: '编辑 SKILL.md',
        viewSkill: '查看 SKILL.md', searchMcp: '搜索 MCP 服务器', searchSkills: '搜索技能', noMatches: '没有匹配的结果。',
        remove: '删除', enabledFor: '启用 {name}', save: '保存', cancel: '取消', dismiss: '关闭',
        more: '更多操作', moreFor: '{name} 的更多操作', deleteServerTitle: '删除服务器', deleteSkillTitle: '删除技能',
        probe: '测试连接', restart: '重新连接', authorize: '连接账号', openAuth: '打开授权页面',
        cancelAuth: '取消授权', signOut: '退出账号', signOutConfirm: '退出 {name} 的账号？',
        deleteMcp: '删除 {name} 的服务器配置？', deleteSkill: '永久删除 {name} 及其文件？',
        mcpEmpty: '还没有配置 MCP 服务器。', skillEmpty: '没有发现技能。',
        mcpUnavailable: '当前 profile 没有可编辑的 MCP 设置。', externalMcp: '由插件或配置行提供',
        readonlyMcp: '由 profile 配置管理', inheritedMcp: '继承自组合包',
        managedSkills: 'Profile 托管技能', installedSkills: 'DSH 用户目录（{count}）', discoveredSkills: '其他已发现的技能（{count}）',
        linkedSkill: '符号链接', linkedSkillSource: '链接源文件', linkedSkillHint: '保存会修改链接源文件，使用同一文件的其他应用也会读到修改。',
        saveLinkedSkill: '保存到链接源', deleteLinkedSkill: '从 DSH 移除 {name} 的安装链接？',
        deleteInstalledSkill: '永久删除 DSH 用户目录中的 {name} 安装文件？',
        incompleteSkills: '部分技能来源暂时无法读取，可以刷新重试。',
        'source.user-dsh': 'DSH 用户目录', 'source.user-agents': '共享用户目录',
        'source.bundled': '随包提供', 'source.runtime': '运行时',
        name: '服务器名称', config: '服务器配置（JSON）', template: '选择配置模板',
        http: 'Streamable HTTP', stdio: 'stdio', mcpHint: '请求头和环境变量中的密钥可以使用 ${credential:NAME} 引用。',
        skillDocument: 'SKILL.md', skillHint: '在开头的 YAML 元数据中填写 name 和 description。有脚本、参考或资源文件时，请导入整个文件夹。',
        skillTitle: '新建技能', mcpEditTitle: '编辑 {name}', viewSkillTitle: '查看 {name}',
        skillTemplate: '---\nname: my-skill\ndescription: 写明这个技能的用途和适用场景。\n---\n\n在这里填写执行说明。\n',
        saved: '已保存 {name}。', removed: '已删除 {name}。', imported: '已导入 {name}。', restarted: '已请求重新连接 {name}。',
        signedOut: '已退出 {name} 的账号。', probeOk: '连接测试通过，发现 {count} 个工具。',
        probeFailed: '连接测试失败。', cleanupFailed: '无法确认测试连接已完成清理。', resultsTruncated: '工具列表已截断。',
        'status.connected': '已连接', 'status.connecting': '连接中', 'status.reconnecting': '重连中',
        'status.waiting-credentials': '等待凭据', 'status.waiting-authorization': '等待授权',
        'status.failed': '连接失败', 'status.disabled': '已停用', 'status.closed': '已关闭', 'status.pending': '等待连接',
        'status.enabled': '已启用', 'status.shadowed': '同名技能优先', 'status.unavailable': '目录中不可用',
        'auth.starting': '正在准备授权…', 'auth.waiting-browser': '请在浏览器中完成授权。',
        'auth.exchanging': '正在完成授权…', 'auth.committing': '正在保存授权…', 'auth.failed': '授权失败。',
        tools: '{count} 个工具',
        'error.invalid-request': '请求无效。', 'error.invalid-json': '请输入有效的 JSON 对象。',
        'error.invalid-mcp-config': 'stdio 需要填写命令，Streamable HTTP 需要填写 URL。请检查配置字段。',
        'error.invalid-mcp-name': '服务器名称须为 1–32 个字母、数字、连字符或下划线。',
        'error.mcp-action-failed': 'MCP 管理器未能完成操作。', 'error.mcp-config-rejected': 'DSH 拒绝了该服务器配置。',
        'error.invalid-skill': 'SKILL.md 须包含有效的 YAML 元数据，其中 name 和 description 为必填项，描述最多 1,024 个字符。',
        'error.invalid-skill-name': '技能名称最多 64 个字符，可用小写字母、数字和不连续的连字符。',
        'error.skill-name-mismatch': 'SKILL.md 中的技能名须与文件夹或现有技能名一致。',
        'error.invalid-file-path': '文件夹含有重复或不受支持的文件路径。',
        'error.skill-storage': '技能目录结构异常，请检查当前 profile 下的文件。',
        'error.linked-skill-confirm': '请使用「保存到链接源」提交对此技能的修改。',
        'error.too-large': '提交内容超出限制。技能导入最多 256 个文件、共 8 MiB，SKILL.md 最多 128 KiB。',
        'error.name-taken': '该名称已被使用。', 'error.not-found': '该条目已不存在。',
        'error.conflict': '数据已变更，请刷新列表并重新打开编辑器。', 'error.read-only': '此处只能查看该条目。',
        'error.unavailable': '当前无法执行此操作。', 'error.operation-failed': '操作失败，请查看 DSH 宿主日志。',
        'error.forbidden': '只有 DSH 所有者可以管理这些设置。', 'error.network': '无法连接到「MCP 与技能」插件。',
      },
    }

    const css = `
.dshMsm-page { width: 100%; max-width: 720px; min-width: 0; color: var(--dsw-alias-label-primary); display: grid; gap: 16px; }
.dshMsm-page h2, .dshMsm-page h3, .dshMsm-page p { margin: 0; }
.dshMsm-page h2 { font-size: 16px; line-height: 24px; font-weight: 500; }
.dshMsm-page h3 { font-size: 14px; line-height: 20px; font-weight: 500; overflow-wrap: anywhere; }
.dshMsm-tabs { justify-self: start; max-width: 100%; }
.dshMsm-toolbar, .dshMsm-actions, .dshMsm-labels { display: flex; align-items: center; flex-wrap: wrap; }
.dshMsm-toolbar { gap: 8px 12px; }
.dshMsm-actions { gap: 8px; }
.dshMsm-controls, .dshMsm-formActions { margin-inline-start: auto; justify-content: flex-end; }
.dshMsm-controls > button { height: 32px; padding-inline: 12px; font-size: 13px; border-radius: var(--dsw-radius-md); }
.dshMsm-search { flex: 1 1 172px; box-sizing: border-box; min-width: 0; max-width: 280px; }
.dshMsm-pane { min-width: 0; display: grid; gap: 12px; }
.dshMsm-pane > section + section { margin-top: 8px; }
.dshMsm-pane > section > h3 { color: var(--dsw-alias-label-secondary); }
.dshMsm-card { margin: 0; min-width: 0; padding: 0 14px; list-style: none; border-radius: var(--dsw-radius-xl); border: 0.5px solid var(--dsw-alias-settings-card-stroke); background: var(--dsw-alias-settings-card-fill); }
.dshMsm-row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 12px; padding: 12px 0; min-width: 0; }
.dshMsm-row + .dshMsm-row { border-top: 0.5px solid var(--dsw-alias-border-l3); }
.dshMsm-rowMain { flex: 1 1 180px; min-width: 0; display: grid; gap: 2px; }
.dshMsm-rowActions { flex: none; justify-content: flex-end; margin-inline-start: auto; gap: 4px; }
.dshMsm-rowActions > [role=switch] { margin-inline-start: 4px; }
.dshMsm-more { width: 28px; padding: 0; }
.dshMsm-rowTitle { font-size: 14px; line-height: 22px; font-weight: 500; overflow-wrap: anywhere; }
.dshMsm-labels { gap: 2px 8px; }
.dshMsm-status { display: inline-flex; align-items: center; gap: 4px; }
.dshMsm-status > :first-child { flex: none; }
.dshMsm-meta, .dshMsm-help { font-size: 13px; line-height: 18px; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.dshMsm-detail { font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.dshMsm-empty { padding: 16px 14px; font-size: 13px; line-height: 18px; color: var(--dsw-alias-label-tertiary); }
.dshMsm-form { min-width: 0; padding: 14px 16px; display: grid; gap: 12px; border-radius: var(--dsw-radius-xl); background: var(--dsw-alias-bg-module-platform); }
.dshMsm-field { display: grid; gap: 4px; min-width: 0; font-size: 13px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.dshMsm-field textarea {
  box-sizing: border-box; width: 100%; min-height: 148px; resize: vertical; padding: 8px;
  border: 0.5px solid var(--dsw-alias-border-l4); border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary);
  font: 13px/20px ui-monospace, Menlo, monospace; tab-size: 2;
}
.dshMsm-field textarea:focus { outline: none; border-color: var(--dsw-alias-state-business-primary); }
.dshMsm-notice { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; font-size: 13px; line-height: 18px; }
.dshMsm-noticeText { min-width: 0; display: flex; align-items: baseline; gap: 6px; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.dshMsm-noticeText > :first-child { flex: none; }
.dshMsm-notice[role=alert] .dshMsm-noticeText > div > :first-child, .dshMsm-error { color: var(--dsw-alias-state-error-primary); }
.dshMsm-confirm { overflow-wrap: anywhere; }
.dshMsm-danger:not(:disabled) { --dsh-button-outline-color: var(--dsw-alias-state-error-primary); color: var(--dsw-alias-state-error-primary); }
.dshMsm-authLink { justify-self: start; color: var(--dsw-alias-label-primary); font-size: 13px; line-height: 18px; }
.dshMsm-skeleton { display: block; width: min(240px, 70%); height: 10px; margin: 2px 0; border-radius: var(--dsw-radius-xs); background: var(--dsw-alias-bg-skeleton); animation: dshMsmPulse 2s ease-in-out infinite; }
.dshMsm-skeleton:first-child { width: min(128px, 45%); height: 14px; }
.dshMsm-skeletonAction { width: 64px; height: 14px; }
@keyframes dshMsmPulse { 50% { opacity: 0.55; } }
@media (prefers-reduced-motion: reduce) { .dshMsm-skeleton { animation: none; } }
@media (pointer: coarse) { .dshMsm-field textarea { font-size: 16px; } }
@media (hover: hover) { .dshMsm-danger:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover-danger); } }
`

    const mcpTemplates = {
      'streamable-http': { transport: 'streamable-http', url: '', headers: {} },
      stdio: { transport: 'stdio', command: '', args: [], env: {} },
    }
    const authActive = new Set(['starting', 'waiting-browser', 'exchanging', 'committing'])
    const connectionPending = new Set(['pending', 'connecting', 'reconnecting'])
    const stateDots = {
      connected: 'done', enabled: 'done', failed: 'error', shadowed: 'warning', unavailable: 'warning',
      'waiting-credentials': 'warning', 'waiting-authorization': 'warning',
    }

    class ApiError extends Error {
      constructor(code, detail) {
        super(code)
        this.code = code
        this.detail = detail
      }
    }

    async function request(path, { body, signal } = {}) {
      const headers = { accept: 'application/json' }
      const method = body === undefined ? 'GET' : 'POST'
      if (body !== undefined && !(body instanceof FormData)) {
        headers['content-type'] = 'application/json'
        body = JSON.stringify(body)
      }
      const response = await fetch(`${API}/${path}`, { method, headers, body, signal })
      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new ApiError(payload?.code ?? ([401, 403].includes(response.status) ? 'forbidden' : 'network'), payload?.detail)
      if (payload === null) throw new ApiError('network')
      return payload
    }

    function errorNotice(error, t) {
      const code = `error.${error instanceof ApiError ? error.code : 'network'}`
      const text = Object.hasOwn(messages.en, code) ? t(code) : t('error.operation-failed')
      return { error: true, text, detail: error instanceof ApiError ? error.detail : undefined }
    }

    const jsonText = value => JSON.stringify(value, null, 2)

    function usePane(path, t, notify) {
      const [data, setData] = useState(null)
      const [loadError, setLoadError] = useState(null)
      const [notice, setNotice] = useState(null)
      const [busy, setBusy] = useState(false)
      const reading = useRef(null)
      const writing = useRef(null)
      const translate = useRef(t)
      translate.current = t

      const refresh = useCallback(async () => {
        reading.current?.abort()
        const controller = new AbortController()
        reading.current = controller
        try {
          const next = await request(path, { signal: controller.signal })
          if (controller.signal.aborted) return
          setData(next)
          setLoadError(null)
        } catch (error) {
          if (!controller.signal.aborted) setLoadError(error)
        }
      }, [path])

      useEffect(() => {
        void refresh()
        return () => {
          reading.current?.abort()
          writing.current?.abort()
        }
      }, [refresh])

      async function run(task, onDone, reload = true) {
        if (writing.current !== null) return
        const controller = new AbortController()
        writing.current = controller
        setBusy(true)
        setNotice(null)
        try {
          const result = await task(controller.signal)
          if (controller.signal.aborted) return
          const feedback = onDone(result, translate.current)
          if (feedback?.error || feedback?.detail !== undefined) setNotice(feedback)
          else if (feedback?.text) notify(feedback.text)
          if (reload) await refresh()
        } catch (error) {
          if (controller.signal.aborted) return
          setNotice(errorNotice(error, translate.current))
          if (reload) await refresh()
        } finally {
          writing.current = null
          if (!controller.signal.aborted) setBusy(false)
        }
      }
      return { data, loadError, notice, setNotice, busy, refresh, run }
    }

    function Action({ children, ...props }) {
      return h(Button, { size: 'sm', variant: 'outline', ...props }, children)
    }

    function SearchField({ label, value, update }) {
      return h(Input, {
        className: 'dshMsm-search', icon: h(IconSearchOutlineRegular, { size: 16, 'aria-hidden': true }),
        type: 'search', 'aria-label': label, placeholder: label, value, onChange: event => update(event.target.value),
      })
    }

    function ListSkeleton({ label }) {
      return h('div', { className: 'dshMsm-card', role: 'status', 'aria-label': label },
        ...[0, 1].map(key => h('div', { key, className: 'dshMsm-row', 'aria-hidden': true },
          h('div', { className: 'dshMsm-rowMain' }, h('span', { className: 'dshMsm-skeleton' }), h('span', { className: 'dshMsm-skeleton' })),
          h('span', { className: 'dshMsm-skeleton dshMsm-skeletonAction' }))))
    }

    function Notice({ value, t, dismiss }) {
      if (value === null) return null
      return h('div', { className: 'dshMsm-notice', role: value.error ? 'alert' : 'status' },
        h('div', { className: 'dshMsm-noticeText' }, h(StateDot, { state: value.error ? 'error' : 'done', size: 8 }),
          h('div', null, h('p', null, value.text), value.detail && h('p', { className: 'dshMsm-detail' }, value.detail))),
        dismiss && h(Action, { onClick: dismiss, variant: 'ghost' }, t('dismiss')))
    }

    function Confirmation({ t, title, text, confirm, cancel, busy, label = 'remove' }) {
      return h(Modal, {
        open: true, onClose: cancel, title, description: text, tone: 'warning', closeLabel: t('dismiss'),
        className: 'dshMsm-confirm',
        footer: [
          h(Button, { key: 'cancel', variant: 'outline', onClick: cancel, 'data-modal-autofocus': '' }, t('cancel')),
          h(Button, {
            key: 'confirm', variant: label === 'remove' ? 'outline' : 'primary', disabled: busy,
            className: label === 'remove' ? 'dshMsm-danger' : undefined, onClick: confirm,
          }, t(label)),
        ],
      })
    }

    function RowMenu({ t, name, items, disabled, select }) {
      const [open, setOpen] = useState(false)
      const entries = items.filter(Boolean)
      if (entries.length === 0) return null
      return h(Menu, {
        open, items: entries, onClose: () => setOpen(false), align: 'end', autoFocus: true, portal: true,
        onSelect: id => { setOpen(false); select(id) },
        anchor: h(Tooltip, { label: t('more'), side: 'top', portal: true, delayMs: 500, disabled: disabled || open },
          h(Action, {
            className: 'dshMsm-more', variant: 'ghost', disabled, onClick: () => setOpen(current => !current),
            'aria-label': t('moreFor', { name }), 'aria-haspopup': 'menu', 'aria-expanded': open,
          }, h(IconEllipsisOutlineRegular, { size: 16, 'aria-hidden': true }))),
      })
    }

    function Status({ t, state }) {
      const pending = connectionPending.has(state)
      return h('span', { className: 'dshMsm-status' },
        h(StateDot, { state: pending ? 'ongoing' : stateDots[state] ?? 'idle', size: pending ? 12 : 8 }),
        t(`status.${state}`))
    }

    function McpRow({ t, row, busy, action, edit }) {
      const { name, status, authorization: auth } = row
      const activeAuth = authActive.has(auth?.phase)
      const state = Object.hasOwn(messages.en, `status.${status.state}`) ? status.state : 'pending'
      const label = row.source === 'registration' ? t('externalMcp')
        : !row.editable ? t('readonlyMcp') : !row.removable ? t('inheritedMcp') : undefined
      const diagnostic = status.lastError ?? status.result?.cleanupError
      const items = [
        row.testable && { id: 'probe', label: t('probe') },
        row.restartable && { id: 'restart', label: t('restart') },
        row.oauth && !activeAuth && state !== 'connected' && { id: 'authorize', label: t('authorize') },
        row.oauth && activeAuth && { id: 'cancel-authorization', label: t('cancelAuth') },
        row.oauth && !activeAuth && state === 'connected' && { id: 'sign-out', label: t('signOut') },
        row.removable && { id: 'remove', label: t('remove'), danger: true, icon: h(IconTrashOutlineRegular, { size: 14 }) },
      ]
      return h('li', { className: 'dshMsm-row' },
        h('div', { className: 'dshMsm-rowMain' },
          h('span', { className: 'dshMsm-rowTitle' }, name),
          h('div', { className: 'dshMsm-meta dshMsm-labels' },
            h(Status, { t, state }), row.transport && h('span', null, t(row.transport === 'stdio' ? 'stdio' : 'http')),
            state === 'connected' && h('span', null, t('tools', { count: status.toolCount }))),
          label && h('p', { className: 'dshMsm-meta' }, label),
          diagnostic && h('p', { className: 'dshMsm-detail dshMsm-error' }, diagnostic),
          (activeAuth || auth?.phase === 'failed') && h('p', { className: 'dshMsm-meta' }, t(`auth.${auth.phase}`), auth.lastError && ` ${auth.lastError}`),
          auth?.url && activeAuth && h('a', { className: 'dshMsm-authLink', href: auth.url, target: '_blank', rel: 'noopener noreferrer' }, t('openAuth'))),
        h('div', { className: 'dshMsm-actions dshMsm-rowActions' },
          row.editable && h(Action, { variant: 'ghost', disabled: busy, onClick: edit }, t('edit')),
          h(RowMenu, {
            t, name, items, disabled: busy,
            select: id => action(id, id === 'cancel-authorization' ? { attemptId: auth.id } : undefined),
          }),
          row.editable && h(Switch, {
            checked: row.enabled, label: t('enabledFor', { name }), disabled: busy, onChange: enabled => action('enable', { enabled }),
          })))
    }

    function McpEditor({ t, editor, update, cancel, submit, busy }) {
      const add = editor.action === 'create'
      return h('form', { className: 'dshMsm-form', onSubmit: event => { event.preventDefault(); submit() } },
        h('h3', null, add ? t('addMcp') : t('mcpEditTitle', { name: editor.name })),
        add && h('label', { className: 'dshMsm-field' }, t('name'), h(Input, {
          value: editor.name, autoFocus: true, readOnly: busy, required: true, maxLength: 32, autoComplete: 'off',
          onChange: event => update({ name: event.target.value }),
        })),
        add && h('div', { className: 'dshMsm-actions', role: 'group', 'aria-label': t('template') },
          h('span', { className: 'dshMsm-help' }, t('template')),
          ...Object.entries(mcpTemplates).map(([transport, template]) => h(Action, {
            key: transport, disabled: busy, onClick: () => update({ text: jsonText(template) }),
          }, t(transport === 'stdio' ? 'stdio' : 'http')))),
        h('label', { className: 'dshMsm-field' }, t('config'), h('textarea', {
          value: editor.text, required: true, readOnly: busy, autoFocus: !add, spellCheck: false, autoCapitalize: 'off',
          'aria-describedby': 'dshMsm-mcp-hint', onChange: event => update({ text: event.target.value }),
        })),
        h('p', { className: 'dshMsm-help', id: 'dshMsm-mcp-hint' }, t('mcpHint')),
        h('div', { className: 'dshMsm-actions dshMsm-formActions' },
          h(Action, { onClick: cancel, disabled: busy }, t('cancel')),
          h(Action, { variant: 'primary', type: 'submit', disabled: busy }, t('save'))))
    }

    function McpPane({ t, notify }) {
      const pane = usePane('mcp', t, notify)
      const { data, busy, refresh, run, setNotice } = pane
      const [editor, setEditor] = useState(null)
      const [confirm, setConfirm] = useState(null)
      const [search, setSearch] = useState('')
      const term = search.trim().toLowerCase()
      const visible = data?.servers.filter(row => row.name.toLowerCase().includes(term)) ?? []
      useEffect(() => {
        if (pane.loadError !== null || busy || !data?.servers.some(row => connectionPending.has(row.status.state) || authActive.has(row.authorization?.phase))) return
        const timer = setTimeout(refresh, 1700)
        return () => clearTimeout(timer)
      }, [busy, data, pane.loadError, refresh])

      function send(body, after) {
        void run(signal => request('mcp-action', { body, signal }), after)
      }

      function act(body, confirmed = false) {
        const { action, name } = body
        if (!confirmed && (action === 'remove' || action === 'sign-out')) {
          setConfirm(body)
          return
        }
        setConfirm(null)
        send(body, (result, tr) => {
          if (action === 'probe') {
            const clean = result.closeConfirmed && !result.cleanupError
            const parts = [result.message, result.toolNames?.join(', '), result.truncated && tr('resultsTruncated'),
              !clean && tr('cleanupFailed'), result.cleanupError].filter(Boolean)
            return { error: !result.ok || !clean, text: result.ok ? tr('probeOk', { count: result.toolNames.length }) : tr('probeFailed'), detail: parts.join(' ') }
          }
          const key = { restart: 'restarted', remove: 'removed', 'sign-out': 'signedOut', enable: 'saved' }[action]
          return key && { text: tr(key, { name }) }
        })
      }

      function edit(row) {
        void run(signal => request(`mcp?name=${encodeURIComponent(row.name)}`, { signal }), result => {
          setConfirm(null)
          setEditor({ action: 'save', name: row.name, revision: result.revision, text: jsonText(result.config) })
        }, false)
      }

      function submit() {
        let config
        try { config = JSON.parse(editor.text) } catch (_error) {
          setNotice(errorNotice(new ApiError('invalid-json'), t))
          return
        }
        const { action, name, revision } = editor
        send({ action, name: name.trim(), revision, config }, (result, tr) => {
          setEditor(null)
          return { text: tr('saved', result) }
        })
      }

      return h('div', { className: 'dshMsm-pane', 'aria-busy': busy },
        h('div', { className: 'dshMsm-toolbar' },
          data?.servers.length > 0 && h(SearchField, { label: t('searchMcp'), value: search, update: setSearch }),
          h('div', { className: 'dshMsm-actions dshMsm-controls' },
            h(Action, { icon: h(IconRefreshOutlineRegular, { size: 14 }), onClick: refresh, disabled: busy }, t('refresh')),
            h(Action, {
              variant: 'primary', icon: h(IconPlusOutlineRegular, { size: 14 }), disabled: busy || !data?.writable || editor !== null,
              onClick: () => {
                setNotice(null)
                setConfirm(null)
                setEditor({ action: 'create', name: '', revision: data.revision, text: jsonText(mcpTemplates['streamable-http']) })
              },
            }, t('addMcp')))),
        h(Notice, { value: pane.loadError === null ? null : errorNotice(pane.loadError, t), t }),
        h(Notice, { value: pane.notice, t, dismiss: () => setNotice(null) }),
        editor !== null && h(McpEditor, { t, editor, busy, submit, cancel: () => setEditor(null), update: fields => setEditor(current => ({ ...current, ...fields })) }),
        confirm !== null && h(Confirmation, {
          t, busy, title: t(confirm.action === 'remove' ? 'deleteServerTitle' : 'signOut'),
          text: t(confirm.action === 'remove' ? 'deleteMcp' : 'signOutConfirm', { name: confirm.name }),
          label: confirm.action === 'remove' ? 'remove' : 'signOut', confirm: () => act(confirm, true), cancel: () => setConfirm(null),
        }),
        data === null ? pane.loadError === null && h(ListSkeleton, { label: t('loading') })
          : h('div', { className: 'dshMsm-pane' },
            !data.writable && h('p', { className: 'dshMsm-help' }, t('mcpUnavailable')),
            visible.length === 0 ? h('p', { className: 'dshMsm-card dshMsm-empty' }, t(term ? 'noMatches' : 'mcpEmpty'))
              : h('ul', { className: 'dshMsm-card', 'aria-label': t('mcp') }, visible.map(row => h(McpRow, {
                key: row.name, t, row, busy: busy || editor !== null, edit: () => edit(row),
                action: (action, fields) => act({ action, name: row.name, revision: data.revision, ...fields }),
              })))))
    }

    function SkillPane({ t, notify }) {
      const pane = usePane('skills', t, notify)
      const { data, busy, refresh, run, setNotice } = pane
      const fileInput = useRef(null)
      const [editor, setEditor] = useState(null)
      const [confirm, setConfirm] = useState(null)
      const [search, setSearch] = useState('')
      const term = search.trim().toLowerCase()
      const visible = skill => skill.name.toLowerCase().includes(term) || skill.description?.toLowerCase().includes(term)
      const installed = data?.installed?.filter(visible) ?? []
      const managed = data?.managed.filter(visible) ?? []
      const available = data?.available.filter(visible) ?? []
      const hasSkills = data !== null && (data.installed?.length ?? 0) + data.managed.length + data.available.length > 0
      const viewing = editor?.action === 'view'

      function send(body, key, close = false) {
        void run(signal => request('skill-action', { body, signal }), (result, tr) => {
          if (close) setEditor(null)
          return { text: tr(key, result) }
        })
      }

      function importFolder(event) {
        const files = Array.from(event.target.files ?? [])
        event.target.value = ''
        if (files.length === 0) return
        const folder = files[0].webkitRelativePath.split('/')[0]
        const prefix = `${folder}/`
        if (folder === '' || !files.every(file => file.webkitRelativePath.startsWith(prefix))) {
          setNotice(errorNotice(new ApiError('invalid-request'), t))
          return
        }
        const body = new FormData()
        body.set('folder', folder)
        for (const file of files) body.append(`file:${file.webkitRelativePath.slice(prefix.length)}`, file)
        setConfirm(null)
        void run(signal => request('skill-import', { body, signal }), (result, tr) => ({ text: tr('imported', result) }))
      }

      function openDocument(row, action) {
        const query = row.installation === undefined ? { name: row.name } : { installation: row.installation }
        void run(signal => request(`skills?${new URLSearchParams(query)}`, { signal }), result => {
          setConfirm(null)
          setEditor({ action, name: row.name, installation: row.installation, ...result })
        }, false)
      }

      function submit(event) {
        event.preventDefault()
        if (viewing) return
        const { action, name, installation, revision, document, linkedSource } = editor
        send({ action, name, installation, revision, document, writeLinkedSource: linkedSource === undefined ? undefined : true }, 'saved', true)
      }

      function editableRow(row) {
        const blocked = busy || editor !== null
        const identity = { name: row.name, installation: row.installation, revision: row.revision }
        const inUserDirectory = row.installation !== undefined
        const confirmText = row.linkedEntry ? 'deleteLinkedSkill' : inUserDirectory ? 'deleteInstalledSkill' : 'deleteSkill'
        return h('li', { className: 'dshMsm-row', key: row.installation ?? row.name },
          h('div', { className: 'dshMsm-rowMain' },
            h('div', { className: 'dshMsm-labels' }, h('span', { className: 'dshMsm-rowTitle' }, row.name),
              row.linkedEntry && h(Tag, null, t('linkedSkill')),
              !inUserDirectory && h('span', { className: 'dshMsm-meta' },
                h(Status, { t, state: row.enabled ? row.catalogState ?? 'enabled' : 'disabled' }))),
            row.description && h('p', { className: 'dshMsm-meta' }, row.description)),
          h('div', { className: 'dshMsm-actions dshMsm-rowActions' },
            h(Action, { variant: 'ghost', onClick: () => openDocument(row, 'view'), disabled: blocked }, t('viewSkill')),
            h(RowMenu, {
              t, name: row.name, disabled: blocked,
              items: [
                { id: 'edit', label: t('editSkill'), icon: h(IconEditOutlineRegular, { size: 14 }) },
                { id: 'remove', label: t('remove'), danger: true, icon: h(IconTrashOutlineRegular, { size: 14 }) },
              ],
              select: id => {
                if (id === 'edit') openDocument(row, 'save')
                else setConfirm({ item: identity, message: confirmText })
              },
            }),
            !inUserDirectory && h(Switch, {
              checked: row.enabled, label: t('enabledFor', { name: row.name }), disabled: blocked,
              onChange: enabled => send({ ...identity, action: 'enable', enabled }, 'saved'),
            })))
      }

      const installedLabel = t('installedSkills', { count: installed.length })
      const discoveredLabel = t('discoveredSkills', { count: available.length })

      return h('div', { className: 'dshMsm-pane', 'aria-busy': busy },
        h('div', { className: 'dshMsm-toolbar' },
          hasSkills && h(SearchField, { label: t('searchSkills'), value: search, update: setSearch }),
          h('div', { className: 'dshMsm-actions dshMsm-controls' },
            h(Action, { icon: h(IconRefreshOutlineRegular, { size: 14 }), onClick: refresh, disabled: busy }, t('refresh')),
            h(Action, {
              icon: h(IconDownloadOutlineRegular, { size: 14 }), onClick: () => fileInput.current?.click(), disabled: busy || editor !== null,
            }, t('importFolder')),
            h('input', { type: 'file', ref: fileInput, webkitdirectory: '', multiple: true, hidden: true, onChange: importFolder }),
            h(Action, {
              variant: 'primary', icon: h(IconPlusOutlineRegular, { size: 14 }), disabled: busy || editor !== null,
              onClick: () => {
                setConfirm(null)
                setNotice(null)
                setEditor({ action: 'create', document: t('skillTemplate') })
              },
            }, t('addSkill')))),
        h(Notice, { value: pane.loadError === null ? null : errorNotice(pane.loadError, t), t }),
        h(Notice, { value: pane.notice, t, dismiss: () => setNotice(null) }),
        editor !== null && h('form', { className: 'dshMsm-form', onSubmit: submit },
          h('h3', null, editor.action === 'create' ? t('skillTitle') : t(viewing ? 'viewSkillTitle' : 'mcpEditTitle', { name: editor.name })),
          editor.linkedSource && h('div', { className: 'dshMsm-help' },
            h('p', null, t('linkedSkillSource')), h('code', null, editor.linkedSource),
            !viewing && h('p', null, t('linkedSkillHint'))),
          h('label', { className: 'dshMsm-field' }, t('skillDocument'), h('textarea', {
            required: !viewing, readOnly: viewing || busy, autoFocus: true, spellCheck: false, value: editor.document, rows: 10,
            'aria-describedby': editor.action === 'create' ? 'dshMsm-skill-hint' : undefined,
            onChange: event => {
              const document = event.target.value
              setEditor(current => ({ ...current, document }))
            },
          })),
          editor.action === 'create' && h('p', { className: 'dshMsm-help', id: 'dshMsm-skill-hint' }, t('skillHint')),
          h('div', { className: 'dshMsm-actions dshMsm-formActions' },
            h(Action, { onClick: () => setEditor(null), disabled: busy }, t(viewing ? 'dismiss' : 'cancel')),
            viewing ? h(Action, { onClick: event => {
              // The same button becomes a submit button once the document is editable.
              event.preventDefault()
              setEditor(current => ({ ...current, action: 'save' }))
            } }, t('editSkill'))
              : h(Action, { variant: 'primary', type: 'submit', disabled: busy }, t(editor.linkedSource ? 'saveLinkedSkill' : 'save')))),
        confirm !== null && h(Confirmation, {
          t, busy, title: t('deleteSkillTitle'), text: t(confirm.message, { name: confirm.item.name }),
          cancel: () => setConfirm(null), confirm: () => {
            setConfirm(null)
            send({ ...confirm.item, action: 'remove' }, 'removed')
          },
        }),
        data === null ? pane.loadError === null && h(ListSkeleton, { label: t('loading') })
          : h('div', { className: 'dshMsm-pane' },
            !data.complete && h('p', { className: 'dshMsm-help' }, t('incompleteSkills')),
            installed.length + managed.length + available.length === 0 && h('p', { className: 'dshMsm-card dshMsm-empty' }, t(term ? 'noMatches' : 'skillEmpty')),
            managed.length > 0 && h('section', { className: 'dshMsm-pane', 'aria-label': t('managedSkills') },
              h('h3', null, t('managedSkills')), h('ul', { className: 'dshMsm-card' }, managed.map(editableRow))),
            installed.length > 0 && h('section', { className: 'dshMsm-pane', 'aria-label': installedLabel },
              h('h3', null, installedLabel), h('ul', { className: 'dshMsm-card' }, installed.map(editableRow))),
            available.length > 0 && h('section', { className: 'dshMsm-pane', 'aria-label': discoveredLabel },
              h('h3', null, discoveredLabel),
              h('ul', { className: 'dshMsm-card' }, available.map(skill => h('li', { className: 'dshMsm-row', key: `${skill.source}/${skill.name}` },
                h('div', { className: 'dshMsm-rowMain' },
                  h('div', { className: 'dshMsm-labels' }, h('span', { className: 'dshMsm-rowTitle' }, skill.name),
                    h(Tag, null, Object.hasOwn(messages.en, `source.${skill.source}`) ? t(`source.${skill.source}`) : skill.source)),
                  h('p', { className: 'dshMsm-meta' }, skill.description))))))))
    }

    function ManagerPage({ t, notify }) {
      const [tab, setTab] = useState('mcp')
      const tabId = useId()
      const tabs = ['mcp', 'skills'].map(value => ({
        value, id: `${tabId}-${value}`, panelId: `${tabId}-${value}-panel`, label: t(value),
      }))
      return h('section', { className: 'dshMsm-page', 'aria-label': t('title') },
        h('style', null, css),
        h('h2', null, t('title')),
        h(SegmentedTabs, { items: tabs, size: 'sm', label: t('title'), value: tab, onChange: setTab, className: 'dshMsm-tabs' }),
        tabs.map(({ value, id, panelId }) => h('div', {
          key: value, id: panelId, role: 'tabpanel', 'aria-labelledby': id, hidden: tab !== value,
        }, tab === value && h(value === 'mcp' ? McpPane : SkillPane, { t, notify }))))
    }

    return {
      inject: ['slots', 'locale', 'contextMenus'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, messages), 'mcp-skill-manager: locale')
        const t = ctx.locale.bind(NS)
        ctx.slots.inject('settings.section.icon', () => ctx.slots.register({ name: 'settings.section.icon', id: SECTION },
          ({ size }) => h(IconPluginPinwheelOutlineMedium, { size })))
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section', id: SECTION, order: 26, label: () => t('title'), locale: NS,
          inject: () => ({ notify: text => ctx.contextMenus.notify(text, true) }),
        }, ManagerPage))
      },
    }
  },
})
