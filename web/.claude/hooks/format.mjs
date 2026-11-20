import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const FORMATTABLE = new Set(['.ts', '.tsx', '.mts', '.mjs', '.json', '.css', '.md']);

const input = JSON.parse(readFileSync(0, 'utf8'));
const filePath = input.tool_input?.file_path;
const projectDir = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const prettier = path.join(projectDir, 'node_modules', 'prettier', 'bin', 'prettier.cjs');

function isInsideProject(file) {
  const relative = path.relative(projectDir, file);
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);
}

if (filePath && FORMATTABLE.has(path.extname(filePath)) && existsSync(prettier)) {
  const file = path.resolve(filePath);
  if (isInsideProject(file)) {
    spawnSync(process.execPath, [prettier, '--write', '--ignore-unknown', file], {
      cwd: projectDir,
      stdio: 'ignore',
    });
  }
}
