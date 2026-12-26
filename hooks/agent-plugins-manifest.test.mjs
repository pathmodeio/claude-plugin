/**
 * The root plugin.json and mcp.json follow the open Agent Plugins 1.0.0 format, which is how GitHub
 * Copilot loads this plugin. https://agent-plugins.org/specification
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (file) => JSON.parse(readFileSync(path.join(ROOT, file), 'utf8'));

describe('the Agent Plugins package', () => {
    const manifest = readJson('plugin.json');

    // The schema allows no other top-level field, and GitHub's plugin list rejects a manifest that has one.
    it('uses only fields the 1.0.0 schema allows', () => {
        const allowed = ['$schema', 'name', 'version', 'description', 'author', 'homepage', 'repository', 'license',
            'keywords', 'extensions'];
        expect(manifest.$schema).toBe('https://agent-plugins.org/schemas/1.0.0/plugin.schema.json');
        expect(Object.keys(manifest).filter((field) => !allowed.includes(field))).toEqual([]);
    });

    it('has the same name and version as the Claude Code manifest', () => {
        const claude = readJson('.claude-plugin/plugin.json');
        expect(manifest.name).toBe(claude.name);
        expect(manifest.version).toBe(claude.version);
    });

    // GitHub's plugin list rejects an mcp.json without the schema, and a server without a type.
    it('declares the same pinned server as Claude Code, in the 1.0.0 format, and handles no key', () => {
        const config = readJson('mcp.json');
        expect(config.$schema).toBe('https://agent-plugins.org/schemas/1.0.0/mcp.schema.json');
        expect(Object.keys(config.mcpServers)).toEqual(['pathmode']);
        expect(config.mcpServers.pathmode).toEqual({
            type: 'stdio',
            command: 'npx',
            args: readJson('.mcp.json').mcpServers.pathmode.args,
        });
    });
});
