#!/usr/bin/env node
/**
 * The sessionStart hook for Grok Build, which was called Cursor until November 2026 and still uses
 * Cursor's file and variable names. The line it reports, and the rules it follows, are the Claude Code
 * hook's: see session-start.mjs. Only the contract differs.
 *
 *   - Input: Cursor sends `workspace_roots`, not `cwd`, and runs plugin hooks from the plugin's own
 *     directory. process.cwd() is therefore never the project, so it is not a fallback here.
 *   - Output: `{ additional_context }`, not `hookSpecificOutput`.
 *   - Not registered on subagentStart: Cursor lets that event allow or deny, and takes no context.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { buildStateLine } from './session-start.mjs';

/** The workspace folders, in Cursor's order. Falls back to the project directory it exports. */
export function resolveRoots(payload, env) {
    const roots = Array.isArray(payload?.workspace_roots)
        ? payload.workspace_roots.filter((root) => typeof root === 'string' && root)
        : [];
    if (roots.length) return roots;
    return env.CURSOR_PROJECT_DIR ? [env.CURSOR_PROJECT_DIR] : [];
}

function main() {
    let payload = null;
    try {
        payload = JSON.parse(readFileSync(0, 'utf8'));
    } catch {
        /* no stdin or not JSON: the environment may still name the project */
    }
    for (const root of resolveRoots(payload, process.env)) {
        const line = buildStateLine(root);
        if (!line) continue;
        process.stdout.write(JSON.stringify({ additional_context: line }));
        return; // One line per session, however many folders the workspace has.
    }
}

// Any unexpected throw exits 0 and says nothing. A hook is never a reason a session fails.
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
    try {
        main();
    } catch {
        /* silent by contract */
    }
    process.exit(0);
}
