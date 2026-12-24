#!/usr/bin/env node
/**
 * The SessionStart hook for Google Antigravity. The line it reports, and the rules it follows, are the
 * Claude Code hook's: see session-start.mjs. Only the contract differs.
 *
 *   - Registration: Antigravity reads hooks.json at the plugin root only, never hooks/hooks.json.
 *   - Input: `workspacePaths`, plus `cwd` for the agent's directory. The hook itself runs in the
 *     plugin's directory, so process.cwd() is never the project and is not a fallback here.
 *   - Output: always a JSON object, `{}` when there is nothing to say. It is parsed strictly, so an
 *     unknown key would discard the line.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { buildStateLine } from './session-start.mjs';

/** The workspace folders, in Antigravity's order. Falls back to the agent's own directory. */
export function resolveRoots(payload) {
    const isPath = (value) => typeof value === 'string' && value !== '';
    const roots = Array.isArray(payload?.workspacePaths) ? payload.workspacePaths.filter(isPath) : [];
    if (roots.length) return roots;
    return isPath(payload?.cwd) ? [payload.cwd] : [];
}

/** The JSON the hook writes for `payload`. One line per session, however many folders are open. */
export function buildOutput(payload) {
    for (const root of resolveRoots(payload)) {
        const line = buildStateLine(root);
        if (line) return { injectSteps: [{ systemMessage: { systemMessage: line } }] };
    }
    return {};
}

// Any unexpected throw still prints a valid result and exits 0. A hook is never a reason a session fails.
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
    let output = {};
    try {
        output = buildOutput(JSON.parse(readFileSync(0, 'utf8')));
    } catch {
        /* no stdin, or not JSON: nothing to report */
    }
    process.stdout.write(JSON.stringify(output));
}
