import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));

describe('Claude Code user configuration', () => {
    // Cowork does not prompt for values. It skips a server that references an option with no default.
    it('gives every option the server references a default', () => {
        const { userConfig } = read('.claude-plugin/plugin.json');
        const keys = [...JSON.stringify(read('.mcp.json')).matchAll(/\$\{user_config\.(\w+)\}/g)].map((m) => m[1]);

        expect(keys).toEqual(['api_key']);
        for (const key of keys) expect(userConfig[key]).toHaveProperty('default');
        expect(userConfig.api_key.default).toBe('');
    });
});
