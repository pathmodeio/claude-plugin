# Contributing

Everything runs from this repository. Nothing here needs the Pathmode monorepo, an account, or a key.

```
git clone https://github.com/pathmodeio/claude-plugin
cd claude-plugin
npm ci
npm test                # both session hooks and the Grok Build package
npm run validate        # claude plugin validate . --strict
npm run check:skills    # skills/ against both pinned server versions
```

`hooks/` and `commands/` are authored here. Change them, add a test, open a pull request. CI runs
the three commands above on every pull request.

## Two plugins, one repository

Grok Build was called Cursor until November 2026. It still reads Cursor's file names, so ours keep them.

| | Claude Code | Grok Build |
|---|---|---|
| Manifest | `.claude-plugin/plugin.json` | `.cursor-plugin/plugin.json` |
| Server pin | `.mcp.json` | `mcp.json` |
| Session hook | `hooks/hooks.json` | `hooks/cursor-hooks.json` |
| Command | `commands/preflight.md` | none, the skill is `/preflight` |
| Skills | `skills/` | `skills/` |

## Releasing

Bump `version` in both `.claude-plugin/plugin.json` and `.cursor-plugin/plugin.json`, merge, and tag. Installed plugins auto-update.
There is no publish step and no monorepo step.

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
