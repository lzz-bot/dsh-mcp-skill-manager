# dsh-mcp-skill-manager

English | [简体中文](README.zh.md)

Use **Settings → MCP and skills** in DeepSeek Harness to manage MCP servers for the active profile and Agent Skills in that profile or the DSH user directory.

## Requirements

- DeepSeek Harness `0.2.3-alpha.2` through the `0.2.3` line, `0.3.0-alpha.1` and later in the `0.3` line, or `0.4.0-alpha.1` and later in the `0.4` line (tested with `0.2.3-alpha.2` through `0.4.0-alpha.2`). DSH checks `engines.dsh` when installing or loading the bundle. [Package manifest](package.json) · [DSH releases](https://github.com/deepseek-ai/deepseek-harness/releases)
- A Desktop or Web profile with the DSH Settings, MCP manager, and Skills services. Management requires DSH owner access.

## Installation

To install the release, enter this reference in **Plugins → Add plugin**.

```text
github:lzz-bot/dsh-mcp-skill-manager#v0.2.5
```

To install from a local checkout, use the following steps.

1. Run `npm pack` from this repository's root.
2. In **Plugins → Add plugin**, enter the absolute path to the resulting `.tgz`. To install directly from a checkout, enter the absolute path to the repository root.
3. Open **Settings → MCP and skills**. The section has **MCP servers** and **Skills** tabs.

The plugin uses its own semantic version in `package.json`. Use `v<plugin-version>` for Git release tags. The supported DSH versions are declared separately in `engines.dsh`. [DSH packaging and installation guide](https://deepseek-harness.github.io/deepseek-harness/en/develop/basic/publish)

## MCP servers

Search by server name and select **Edit** to inspect or change the configuration. Use the row switch to enable or disable the server and **More actions** to test the connection, reconnect, manage authorization, or delete the configuration. **Add server** starts with a JSON template for `stdio` or `streamable-http`. The server name is part of the DSH tool namespace. Use a JSON array for `args` so the host passes each argument separately to `command`.

```json
{
  "transport": "streamable-http",
  "url": "https://mcp.example.com/mcp",
  "headers": { "Authorization": "Bearer ${credential:MY_MCP_TOKEN}" }
}
```

DSH resolves credential references on connection. Supply `MY_MCP_TOKEN` through the DSH credential provider or the host environment. For OAuth, enter the native options such as `oauth.credentialKey`, then connect the account from the page. A connection test opens a temporary connection, discovers tools, and reports connection and cleanup outcomes. [DSH MCP client configuration](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.3-alpha.3/packages/mcp/mcp-client/README.md) · [MCP transport specification](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)

The page saves servers in `mcp-manager.config.servers` in the active profile's `cordis.patch.yml`. DSH Settings applies edits, switches, and deletes by server key through native hot reload. Servers registered with the MCP manager by bundles or individual rows show runtime status and available connection actions. Their source owns their configuration. Direct `dsh-mcp-client` rows are maintained in their own configuration. Inherited Settings entries support editing and switching, and deletion is available for entries added by the profile. [DSH MCP manager](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.3-alpha.3/packages/mcp/mcp-manager/README.md) · [DSH Settings](https://deepseek-harness.github.io/deepseek-harness/en/reference/subsystems/settings)

## Skills

Discovered skills are visible and searchable by name or description. In **DSH user directory**, open `SKILL.md` directly or use **More actions** to edit it or delete the installation. This includes folders, flat `.md` files, and symbolic links under `$DSH_HOME/skills`.

The editor shows the actual `SKILL.md` path for a linked skill. **Save to source file** updates that file for every application that reads it. Deleting an installation link removes the link from the DSH user directory and keeps the source file.

- **New skill** edits a standard `SKILL.md`. Use a DSH-compatible lowercase hyphenated `name` and a `description` of up to 1,024 characters.
- **Import folder** takes a folder with `SKILL.md` at its root. Its name must match the frontmatter `name`. It copies subdirectories and file contents, including `scripts/`, `references/`, and `assets/`. The browser uploads ordinary files, and scripts can run through their interpreter.
- View or edit the instructions, enable, disable, or delete a stored copy from **Profile skills**. A folder can include up to 256 files and 8 MiB in total. The editor supports a `SKILL.md` of up to 128 KiB. [Agent Skills specification](https://agentskills.io/specification)

Skills created or imported from the page are stored in `$DSH_HOME/profiles/<profile>/dsh-mcp-skill-manager/skills/<name>/`. Enabled skills use DSH's filesystem Skill provider, including progressive loading, relative resources, and DSH invocation controls. Disabling a skill withdraws it from the registry while keeping its resources. Deletion removes the managed copy. Workspace and preset skills follow DSH scope precedence. See the skill reference list in a conversation for the skills available there. [DSH Skills subsystem](https://deepseek-harness.github.io/deepseek-harness/en/reference/subsystems/skills)

## Development

The Cordis bundle loads the host entry and contributes a page to the DSH Settings slot through its client entry. DSH Connection enforces source checks, authentication, and owner access on the management routes. Disabling the bundle removes its settings page and Skill provider. DSH continues to load the MCP configuration written to the profile. [Bundle patch](cordis.patch.yml) · [Host entry](index.js) · [Client entry](client.js) · [DSH settings extension guide](https://deepseek-harness.github.io/deepseek-harness/en/reference/cookbook/adding-a-settings-card)

Run `npm test` to check MCP per-entry Settings mutations, upload validation and cancellation, Skill editing conflicts, and the lifecycle of managed and native Skill installations. The tests use mock services and temporary directories. The installed DSH runtime supplies both peer packages.

## License and project status

This community plugin is licensed under MIT. [LICENSE](LICENSE)
