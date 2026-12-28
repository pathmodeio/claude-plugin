// The /preflight command is instructions for Claude, so these tests pin the parts that stop it from
// reporting a pass Pathmode's check did not give.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const command = readFileSync(path.join(ROOT, 'commands', 'preflight.md'), 'utf8');

describe('/preflight', () => {
    // An inline spec drops the file's open product choices, so a file that is not ready passed.
    it('checks a named file by its path, not as an inline spec', () => {
        const named = command.split('\n').find((line) => line.startsWith('1. If the user passed a file path'));
        expect(named).toContain('`path` set to that file\'s absolute path');
        expect(named).toContain('Do not copy its fields into an inline spec');
    });

    // claude.ai and Cowork's cloud tasks load the command without starting the server.
    it('says what to do when the server is not running', () => {
        expect(command).toContain('When the tool is missing:');
        expect(command).toContain('never write one yourself');
        expect(command).toContain('Then stop, without judging the spec yourself.');
    });

    it('asks for one exact version of the check, and says so before downloading it', () => {
        const versions = [...command.matchAll(/@pathmode\/cli(@\S+)?/g)].map((match) => match[1]);
        expect(versions).toHaveLength(1);
        expect(versions[0]).toMatch(/^@\d+\.\d+\.\d+$/);
        expect(command).toContain('tell the user you will download');
    });
});
