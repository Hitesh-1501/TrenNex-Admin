import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceFiles = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const name = path.join(directory, entry.name);
    return entry.isDirectory()
      ? sourceFiles(name)
      : /\.tsx?$/.test(name)
        ? [name]
        : [];
  });
const files = sourceFiles(root);
const fileSet = new Set(files);

function dependencies(file: string): string[] {
  const source = readFileSync(file, 'utf8');
  const specifiers = [
    ...source.matchAll(
      /(?:import|export)\s+(?:type\s+)?(?:[^'";]*?\s+from\s+)?['"]([^'"]+)['"]|import\(['"]([^'"]+)['"]\)/g,
    ),
  ].map((match) => match[1] ?? match[2]);
  return specifiers.flatMap((specifier) => {
    if (!specifier.startsWith('@/') && !specifier.startsWith('.')) return [];
    const base = specifier.startsWith('@/')
      ? path.join(root, specifier.slice(2))
      : path.resolve(path.dirname(file), specifier);
    const target = [
      base,
      `${base}.ts`,
      `${base}.tsx`,
      path.join(base, 'index.ts'),
      path.join(base, 'index.tsx'),
    ].find((candidate) => fileSet.has(candidate));
    return target ? [target] : [];
  });
}

const graph = new Map(files.map((file) => [file, dependencies(file)]));

describe('architecture boundaries', () => {
  it('keeps shared components independent of features and feature internals private', () => {
    for (const [file, imports] of graph) {
      if (file.startsWith(path.join(root, 'components') + path.sep)) {
        expect(
          imports.filter((target) =>
            target.startsWith(path.join(root, 'features') + path.sep),
          ),
          file,
        ).toEqual([]);
      }
      const feature = path
        .relative(path.join(root, 'features'), file)
        .split(path.sep)[0];
      if (file.startsWith(path.join(root, 'features') + path.sep)) {
        for (const target of imports.filter((item) =>
          item.startsWith(path.join(root, 'features') + path.sep),
        )) {
          const otherFeature = path
            .relative(path.join(root, 'features'), target)
            .split(path.sep)[0];
          if (otherFeature !== feature)
            expect(path.basename(target), file).toMatch(/^index\.tsx?$/);
        }
      }
    }
  });

  it('has no internal import cycles and centralizes Firebase Auth initialization', () => {
    const visited = new Set<string>();
    const visiting = new Set<string>();
    function visit(file: string) {
      expect(
        visiting.has(file),
        `Import cycle at ${path.relative(root, file)}`,
      ).toBe(false);
      if (visited.has(file)) return;
      visiting.add(file);
      for (const target of graph.get(file) ?? []) visit(target);
      visiting.delete(file);
      visited.add(file);
    }
    for (const file of files) visit(file);
    const runtimeFiles = files.filter((file) => !/\.test\.tsx?$/.test(file));
    const initializers = runtimeFiles.filter((file) =>
      /\binitializeAuth\s*\(/.test(readFileSync(file, 'utf8')),
    );
    expect(initializers.map((file) => path.relative(root, file))).toEqual([
      path.join('lib', 'firebase', 'auth.ts'),
    ]);
    const functionsInitializers = runtimeFiles.filter((file) =>
      /\bgetFunctions\s*\(/.test(readFileSync(file, 'utf8')),
    );
    expect(
      functionsInitializers.map((file) => path.relative(root, file)),
    ).toEqual([path.join('lib', 'firebase', 'functions.ts')]);
  });
});
