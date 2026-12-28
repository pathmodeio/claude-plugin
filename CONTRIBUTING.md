# Contributing

Everything runs from this repository. Nothing here needs the Pathmode monorepo, an account, or a key.

```
git clone https://github.com/pathmodeio/claude-plugin
cd claude-plugin
npm ci
npm test                # the session hooks, and the Grok Build, Antigravity and Copilot packages
npm run validate        # claude plugin validate . --strict
npm run check:skills    # skills/ against every pinned server version
npm run check:claude    # claude/ against its sources
```

`hooks/` and `commands/` are authored here. Change them, add a test, open a pull request. CI runs
the commands above on every pull request.

## Four plugins, one repository

Grok Build was called Cursor until November 2026. It still reads Cursor's file names, so ours keep them.

| | Claude Code | Grok Build | Google Antigravity | GitHub Copilot |
|---|---|---|---|---|
| Manifest | `.claude-plugin/plugin.json` | `.cursor-plugin/plugin.json` | `.antigravity-plugin/plugin.json` | `plugin.json` |
| Server pin | `.mcp.json` | `mcp.json` | `mcp_config.json` | `mcp.json` |
| Session hook | `hooks/hooks.json` | `hooks/cursor-hooks.json` | `hooks.json` | none |
| Command | `commands/preflight.md` | none, the skill is `/preflight` | none, the `preflight` skill | none, the skill is `/pathmode:preflight` |
| Skills | `skills/` | `skills/` | `skills/` | `skills/` |

Antigravity reads `mcp_config.json` and `hooks.json` only from the repository root, so they cannot move.

Copilot uses the open [Agent Plugins](https://agent-plugins.org) format, version 1.0.0. That format
allows no extra fields in the root `plugin.json`, and `mcp.json` has to keep its `$schema` and the
server's `type`. Grok Build reads that `mcp.json` too, and it does not expand `${PLUGIN_ROOT}` or
`${PLUGIN_DATA}`, so do not use them there.

## The `claude/` folder

Claude Code installs the plugin from `claude/`, and Anthropic's directory reads the same folder. It
holds copies of only what Claude Code loads, so an install does not include the tests, the scripts or
the other hosts' files. Edit the sources at the repository root, never the copies, then run:

```
npm run build:claude    # copies the sources into claude/
npm run check:claude    # what CI runs: fails when a copy differs
```

`claude/README.md` is the one file written there by hand. It is the listing text in the directory.

## Releasing

Bump `version` in all four `plugin.json` manifests at the root, run `npm run build:claude`, merge, and tag. Installed plugins auto-update.
There is no publish step and no monorepo step.

`commands/preflight.md` names one exact `@pathmode/cli` version, for apps that do not start the server.
When you pin a new server version, check that this one still gives the same verdicts.

## What is mirrored, and why you should not edit it here

`skills/` and `readiness-corpus.json` are copies. They are owned by the Pathmode monorepo, where `skills/` is the source the MCP server
itself ships and the corpus is what Pathmode's cross-implementation parity tests run against. They
arrive here only through pull requests titled `sync(skills):`. A hand edit to `skills/` fails CI:
`npm run check:skills` compares every skill against the skills inside the exact
`@pathmode/mcp-server` version pinned in [`.mcp.json`](.mcp.json), so a copy that has drifted from
the server the plugin actually launches is caught before it ships. The corpus has no equivalent
automatic check, because the server package does not ship it; treat it as read-only and report
problems as issues.

Because the check compares against the pinned version, a skill change reaches this repo only after
a server release carrying it has been published and pinned. That ordering is deliberate: the skills
you get and the tools they call are always from the same server build.

## Configuration

The server reads the key from `PATHMODE_API_KEY`, injected from the keychain-backed
`${user_config.api_key}`. Blank or unsubstituted values fall through to keyless local mode
(guarded in the server's `loadConfig`).
