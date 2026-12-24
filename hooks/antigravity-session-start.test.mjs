// @vitest-environment node
/**
 * Antigravity's hook contract, and the packaging that delivers it. What the line says is covered in
 * session-start.test.mjs; this file covers what differs in Antigravity.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildStateLine } from './session-start.mjs';
import { resolveRoots } from './antigravity-session-start.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const readJson = (rel) => JSON.parse(readFileSync(path.join(ROOT, rel), 'utf8'));
const INTENT = '---\nstatus: draft\nversion: 3\n---\n\n# Cut checkout latency\n';
const injected = (line) => ({ injectSteps: [{ systemMessage: { systemMessage: line } }] });

/** Run the registered command the way Antigravity does: through a shell, from the plugin directory. */
function runHook(input) {
    const [{ command }] = readJson('hooks.json')['pathmode-session-start'].SessionStart;
    const result = spawnSync('sh', ['-c', command], { cwd: ROOT, input, encoding: 'utf8', timeout: 10000 });
    expect(result.status).toBe(0);
    expect(result.stderr).toBe('');
    return JSON.parse(result.stdout); // Antigravity needs a JSON object even when there is nothing to say.
}

const sessionStart = (...workspacePaths) => JSON.stringify({ hookEventName: 'SessionStart', workspacePaths });

describe('the Antigravity session hook', () => {
    let dir;
    let withIntent;
    let withoutIntent;
    beforeEach(() => {
        dir = mkdtempSync(path.join(tmpdir(), 'pm-antigravity-hook-'));
        withIntent = path.join(dir, 'with intent');
        withoutIntent = path.join(dir, 'without');
        mkdirSync(withIntent);
        mkdirSync(withoutIntent);
        writeFileSync(path.join(withIntent, 'intent.md'), INTENT);
    });
    afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

    it("returns the Claude Code hook's line in Antigravity's output shape", () => {
        const line = buildStateLine(withIntent);
        expect(line).toContain('"Cut checkout latency"');
        expect(line).not.toContain('\n');
        expect(runHook(sessionStart(withIntent))).toEqual(injected(line));
    });

    it('returns an empty object in a repository without an intent', () => {
        expect(runHook(sessionStart(withoutIntent))).toEqual({});
    });

    it('reports only the first workspace folder that has an intent', () => {
        const second = path.join(dir, 'second');
        mkdirSync(second);
        writeFileSync(path.join(second, 'intent.md'), '# Another intent\n');
        expect(runHook(sessionStart(withoutIntent, withIntent, second))).toEqual(injected(buildStateLine(withIntent)));
    });

    // The hook runs from the plugin directory, and this repository has its own intent.md.
    it("never reports the plugin's own intent.md", () => {
        expect(buildStateLine(ROOT)).not.toBeNull();
        for (const input of ['', 'not json', 'null', '{}', '{"workspacePaths":7}', '{"workspacePaths":[null,""]}']) {
            expect(runHook(input)).toEqual({});
        }
    });

    it('stays silent for a folder that does not exist', () => {
        expect(runHook(sessionStart(path.join(dir, 'gone')))).toEqual({});
    });
});

describe('resolveRoots', () => {
    it('prefers the workspace folders, then the agent directory', () => {
        expect(resolveRoots({ workspacePaths: ['/b', 4, '/a'], cwd: '/c' })).toEqual(['/b', '/a']);
        expect(resolveRoots({ workspacePaths: [], cwd: '/c' })).toEqual(['/c']);
        expect(resolveRoots(null)).toEqual([]);
    });
});

describe('the Antigravity package', () => {
    const manifest = readJson('.antigravity-plugin/plugin.json');

    // From https://antigravity.google/schemas/v1/plugin.json, which allows no other key.
    it('uses only fields Antigravity knows, including the ones its Marketplace requires', () => {
        const known = ['$schema', 'name', 'displayName', 'version', 'description', 'author', 'homepage', 'repository',
            'license', 'logo', 'keywords', 'suggestedPrompts'];
        expect(Object.keys(manifest).sort()).toEqual([...known].sort());
        expect(manifest.suggestedPrompts).toHaveLength(3);
        expect(existsSync(path.join(ROOT, manifest.logo))).toBe(true);
    });

    it('has the same version as the Claude Code manifest', () => {
        expect(manifest.version).toBe(readJson('.claude-plugin/plugin.json').version);
    });

    it('starts the same pinned server as the other plugins and handles no key', () => {
        const { mcpServers } = readJson('mcp_config.json');
        expect(Object.keys(mcpServers)).toEqual(['pathmode']);
        expect(mcpServers.pathmode.args).toEqual(readJson('mcp.json').mcpServers.pathmode.args);
        expect(mcpServers.pathmode.env).toBeUndefined();
    });

    // Antigravity starts a plugin's server in the plugin directory by default. The server falls back to
    // its launch directory when the client names no workspace, so from there a preflight in any project
    // would pass on this repository's own intent.md. The data directory holds no intent.
    it('does not start the server beside the plugin\'s own intent.md', () => {
        expect(existsSync(path.join(ROOT, 'intent.md'))).toBe(true);
        expect(readJson('mcp_config.json').mcpServers.pathmode.cwd).toBe('${PLUGIN_DATA}');
    });
});
