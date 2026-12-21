// @vitest-environment node
/**
 * Cursor's hook contract, and the packaging that delivers it. What the line says is covered in
 * session-start.test.mjs; this file covers what differs in Cursor.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildStateLine } from './session-start.mjs';
import { resolveRoots } from './cursor-session-start.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const readJson = (rel) => JSON.parse(readFileSync(path.join(ROOT, rel), 'utf8'));
const INTENT = '---\nstatus: draft\nversion: 3\n---\n\n# Cut checkout latency\n';

/** Run the registered command the way Cursor does: through a shell, from the plugin directory. */
function runHook(input, env = {}) {
    const [{ command }] = readJson('hooks/cursor-hooks.json').hooks.sessionStart;
    const result = spawnSync('sh', ['-c', command], {
        cwd: ROOT,
        input,
        encoding: 'utf8',
        timeout: 10000,
        env: { ...process.env, CURSOR_PROJECT_DIR: '', CLAUDE_PROJECT_DIR: '', CURSOR_PLUGIN_ROOT: ROOT, ...env },
    });
    expect(result.status).toBe(0);
    expect(result.stderr).toBe('');
    return result.stdout ? JSON.parse(result.stdout) : null;
}

const sessionStart = (...roots) => JSON.stringify({ hook_event_name: 'sessionStart', workspace_roots: roots });

describe('the Cursor session hook', () => {
    let dir;
    let withIntent;
    let withoutIntent;
    beforeEach(() => {
        dir = mkdtempSync(path.join(tmpdir(), 'pm-cursor-hook-'));
        withIntent = path.join(dir, 'with intent'); // The space is deliberate: paths reach a shell.
        withoutIntent = path.join(dir, 'without');
        mkdirSync(withIntent);
        mkdirSync(withoutIntent);
        writeFileSync(path.join(withIntent, 'intent.md'), INTENT);
    });
    afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

    it("returns the Claude Code hook's line in Cursor's output shape", () => {
        const out = runHook(sessionStart(withIntent));
        expect(out).toEqual({ additional_context: buildStateLine(withIntent) });
        expect(out.additional_context).toContain('"Cut checkout latency"');
        expect(out.additional_context).not.toContain('\n');
    });

    it('says nothing in a repository without an intent', () => {
        expect(runHook(sessionStart(withoutIntent))).toBeNull();
    });

    it('reports only the first workspace folder that has an intent', () => {
        const second = path.join(dir, 'second');
        mkdirSync(second);
        writeFileSync(path.join(second, 'intent.md'), '# Another intent\n');
        expect(runHook(sessionStart(withoutIntent, withIntent, second)))
            .toEqual({ additional_context: buildStateLine(withIntent) });
    });

    it('uses CURSOR_PROJECT_DIR when the payload names no folder', () => {
        expect(runHook('', { CURSOR_PROJECT_DIR: withIntent })?.additional_context).toContain('intent.md');
    });

    // The hook runs from the plugin directory, and this repository has its own intent.md. Falling
    // back to the working directory would report the plugin's intent in every user's project.
    it("never reports the plugin's own intent.md", () => {
        expect(buildStateLine(ROOT)).not.toBeNull();
        for (const input of ['', 'not json', 'null', '{}', '{"workspace_roots":7}', '{"workspace_roots":[null,""]}']) {
            expect(runHook(input)).toBeNull();
        }
    });

    it('stays silent for a folder that does not exist', () => {
        expect(runHook(sessionStart(path.join(dir, 'gone')))).toBeNull();
    });
});

describe('resolveRoots', () => {
    it('keeps the order Cursor sends and drops anything that is not a path', () => {
        expect(resolveRoots({ workspace_roots: ['/b', 4, '/a'] }, { CURSOR_PROJECT_DIR: '/c' })).toEqual(['/b', '/a']);
        expect(resolveRoots(null, {})).toEqual([]);
    });
});

describe('the Cursor package', () => {
    const manifest = readJson('.cursor-plugin/plugin.json');

    it('references only files that exist', () => {
        for (const field of ['logo', 'skills', 'hooks', 'mcpServers']) {
            expect(existsSync(path.join(ROOT, manifest[field])), field).toBe(true);
        }
    });

    it('carries the nine skills, each named after its folder', () => {
        const names = readdirSync(path.join(ROOT, manifest.skills));
        expect(names).toHaveLength(9);
        for (const name of names) {
            const skill = readFileSync(path.join(ROOT, manifest.skills, name, 'SKILL.md'), 'utf8');
            expect(skill).toMatch(new RegExp(`^---\\nname: ${name}\\ndescription: .+`));
        }
    });

    // The preflight skill already runs as /preflight in Cursor.
    it('does not load the Claude Code command', () => {
        expect(manifest.commands).toEqual([]);
    });

    // Cursor's template validator reads commands/ even though the manifest loads none of it.
    it('names every command file, as the Cursor template validator requires', () => {
        for (const file of readdirSync(path.join(ROOT, 'commands'))) {
            const command = readFileSync(path.join(ROOT, 'commands', file), 'utf8');
            expect(command).toMatch(new RegExp(`^---\\nname: ${path.parse(file).name}\\ndescription: .+`));
        }
    });

    // Cursor's validator rejects a repository whose manifests name different versions.
    it('has the same version as the Claude Code manifest', () => {
        expect(manifest.version).toBe(readJson('.claude-plugin/plugin.json').version);
    });

    it('starts one exactly pinned server and handles no key', () => {
        const { mcpServers } = readJson('mcp.json');
        expect(Object.keys(mcpServers)).toEqual(['pathmode']);
        expect(mcpServers.pathmode.args.at(-1)).toMatch(/^@pathmode\/mcp-server@\d+\.\d+\.\d+$/);
        expect(mcpServers.pathmode.env).toBeUndefined();
        expect(manifest.variables).toBeUndefined();
    });
});
