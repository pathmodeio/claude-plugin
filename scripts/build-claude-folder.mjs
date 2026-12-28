#!/usr/bin/env node
/**
 * Builds claude/, the folder Anthropic's plugin directory lists.
 *
 * The directory reads every file in the plugin folder. The repository root also holds the manifests
 * for Grok Build, Antigravity and Copilot, plus tests and scripts, and it refuses some of those. The
 * folder holds only what Claude Code loads. Everything in it is a copy, except its README.
 *
 *   npm run build:claude    write the folder
 *   npm run check:claude    fail when a copy differs from its source
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'claude');
const COPIES = {
    '.claude-plugin/plugin.json': '.claude-plugin/plugin.json',
    'assets/logo.png': '.claude-plugin/icon.png',
    '.mcp.json': '.mcp.json',
    'hooks/hooks.json': 'hooks/hooks.json',
    'hooks/session-start.mjs': 'hooks/session-start.mjs',
    'commands': 'commands',
    'skills': 'skills',
    'LICENSE': 'LICENSE',
};
const OWN = ['README.md'];

const files = (dir, base = dir) => readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (name === '.DS_Store') return [];
    return statSync(full).isDirectory() ? files(full, base) : [path.relative(base, full)];
});

const expected = new Map();
for (const [from, to] of Object.entries(COPIES)) {
    const source = path.join(ROOT, from);
    if (statSync(source).isDirectory()) for (const file of files(source)) expected.set(path.join(to, file), path.join(source, file));
    else expected.set(to, source);
}

if (process.argv.includes('--check')) {
    const present = existsSync(OUT) ? files(OUT) : [];
    const problems = [
        ...[...expected].filter(([to, from]) => !present.includes(to) || !readFileSync(path.join(OUT, to)).equals(readFileSync(from))).map(([to]) => `differs or missing: ${to}`),
        ...OWN.filter((file) => !present.includes(file)).map((file) => `missing: ${file}`),
        ...present.filter((file) => !expected.has(file) && !OWN.includes(file)).map((file) => `not expected: ${file}`),
    ];
    if (problems.length) {
        console.error(`claude/ is out of date. Run npm run build:claude.\n${problems.join('\n')}`);
        process.exit(1);
    }
    console.log(`claude/ matches its sources (${expected.size} files).`);
} else {
    const own = OWN.filter((file) => existsSync(path.join(OUT, file))).map((file) => [file, readFileSync(path.join(OUT, file))]);
    rmSync(OUT, { recursive: true, force: true });
    for (const [to, from] of expected) {
        mkdirSync(path.dirname(path.join(OUT, to)), { recursive: true });
        cpSync(from, path.join(OUT, to));
    }
    for (const [file, content] of own) writeFileSync(path.join(OUT, file), content);
    console.log(`Wrote claude/ (${expected.size} files).`);
}
