import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { detectStack } from '../detect.js';

let tmp: string;

function write(rel: string, content: string): void {
  const abs = join(tmp, rel);
  mkdirSync(join(abs, '..'), { recursive: true });
  writeFileSync(abs, content);
}

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'ld-detect-'));
});

afterEach(() => {
  rmSync(tmp, { recursive: true, force: true });
});

// ---------------------------------------------------------------------------
// Unknown
// ---------------------------------------------------------------------------
describe('unknown stack', () => {
  it('returns unknown for an empty directory', () => {
    const result = detectStack(tmp);
    expect(result.framework).toBe('unknown');
    expect(result.label).toBe('Unknown');
    expect(result.entryPoints).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Python
// ---------------------------------------------------------------------------
describe('python detection', () => {
  it('detects pip when requirements.txt is present', () => {
    write('requirements.txt', 'launchdarkly-server-sdk\n');
    const result = detectStack(tmp);
    expect(result.framework).toBe('python');
    expect(result.packageManager).toBe('pip');
    expect(result.label).toBe('Python');
  });

  it('detects poetry when pyproject.toml is present', () => {
    write('pyproject.toml', '[tool.poetry]\nname = "app"\n');
    const result = detectStack(tmp);
    expect(result.framework).toBe('python');
    expect(result.packageManager).toBe('poetry');
  });

  it('includes main.py as an entry point when present', () => {
    write('requirements.txt', '');
    write('main.py', 'print("hello")');
    const result = detectStack(tmp);
    expect(result.entryPoints).toContain('main.py');
  });

  it('includes app.py as an entry point when present', () => {
    write('requirements.txt', '');
    write('app.py', '');
    const result = detectStack(tmp);
    expect(result.entryPoints).toContain('app.py');
  });

  it('prefers pyproject.toml (poetry) over requirements.txt when both present', () => {
    write('requirements.txt', '');
    write('pyproject.toml', '');
    const result = detectStack(tmp);
    expect(result.packageManager).toBe('poetry');
  });
});

// ---------------------------------------------------------------------------
// Go
// ---------------------------------------------------------------------------
describe('go detection', () => {
  it('detects go when go.mod is present', () => {
    write('go.mod', 'module example.com/app\n\ngo 1.21\n');
    const result = detectStack(tmp);
    expect(result.framework).toBe('go');
    expect(result.packageManager).toBe('go');
    expect(result.label).toBe('Go');
  });

  it('detects main.go as an entry point', () => {
    write('go.mod', 'module example.com/app\n');
    write('main.go', 'package main\nfunc main() {}');
    const result = detectStack(tmp);
    expect(result.entryPoints).toContain('main.go');
  });

  it('detects cmd/main.go as an entry point', () => {
    write('go.mod', 'module example.com/app\n');
    write('cmd/main.go', 'package main\nfunc main() {}');
    const result = detectStack(tmp);
    expect(result.entryPoints).toContain('cmd/main.go');
  });
});

// ---------------------------------------------------------------------------
// Java
// ---------------------------------------------------------------------------
describe('java detection', () => {
  it('detects maven when pom.xml is present', () => {
    write('pom.xml', '<project/>');
    const result = detectStack(tmp);
    expect(result.framework).toBe('java');
    expect(result.packageManager).toBe('maven');
    expect(result.label).toBe('Java');
  });

  it('detects gradle when build.gradle is present', () => {
    write('build.gradle', 'plugins { id "java" }');
    const result = detectStack(tmp);
    expect(result.framework).toBe('java');
    expect(result.packageManager).toBe('gradle');
  });

  it('detects gradle when build.gradle.kts is present', () => {
    write('build.gradle.kts', 'plugins { java }');
    const result = detectStack(tmp);
    expect(result.framework).toBe('java');
    expect(result.packageManager).toBe('gradle');
  });
});

// ---------------------------------------------------------------------------
// Node.js (generic)
// ---------------------------------------------------------------------------
describe('node detection', () => {
  it('detects node for a plain package.json', () => {
    write('package.json', JSON.stringify({ name: 'my-app', dependencies: {} }));
    const result = detectStack(tmp);
    expect(result.framework).toBe('node');
    expect(result.label).toBe('Node.js');
  });

  it('picks up src/index.ts as entry point', () => {
    write('package.json', JSON.stringify({ name: 'app' }));
    write('src/index.ts', '');
    const result = detectStack(tmp);
    expect(result.entryPoints).toContain('src/index.ts');
  });

  it('respects the "main" field from package.json', () => {
    write('package.json', JSON.stringify({ name: 'app', main: 'lib/server.js' }));
    write('lib/server.js', '');
    const result = detectStack(tmp);
    expect(result.entryPoints).toContain('lib/server.js');
  });

  it('detects npm when no lockfile is present', () => {
    write('package.json', JSON.stringify({ name: 'app' }));
    const result = detectStack(tmp);
    expect(result.packageManager).toBe('npm');
  });

  it('detects yarn when yarn.lock is present', () => {
    write('package.json', JSON.stringify({ name: 'app' }));
    write('yarn.lock', '');
    const result = detectStack(tmp);
    expect(result.packageManager).toBe('yarn');
  });

  it('detects pnpm when pnpm-lock.yaml is present', () => {
    write('package.json', JSON.stringify({ name: 'app' }));
    write('pnpm-lock.yaml', '');
    const result = detectStack(tmp);
    expect(result.packageManager).toBe('pnpm');
  });
});

// ---------------------------------------------------------------------------
// React
// ---------------------------------------------------------------------------
describe('react detection', () => {
  it('detects react from dependencies', () => {
    write('package.json', JSON.stringify({ dependencies: { react: '^18.0.0' } }));
    const result = detectStack(tmp);
    expect(result.framework).toBe('react');
    expect(result.label).toBe('React');
  });

  it('detects react from devDependencies', () => {
    write('package.json', JSON.stringify({ devDependencies: { react: '^18.0.0' } }));
    const result = detectStack(tmp);
    expect(result.framework).toBe('react');
  });

  it('includes src/index.tsx as entry point', () => {
    write('package.json', JSON.stringify({ dependencies: { react: '^18.0.0' } }));
    write('src/index.tsx', '');
    const result = detectStack(tmp);
    expect(result.entryPoints).toContain('src/index.tsx');
  });
});

// ---------------------------------------------------------------------------
// Next.js (takes priority over React)
// ---------------------------------------------------------------------------
describe('nextjs detection', () => {
  it('detects nextjs when next is in dependencies', () => {
    write('package.json', JSON.stringify({ dependencies: { next: '^14.0.0', react: '^18.0.0' } }));
    const result = detectStack(tmp);
    expect(result.framework).toBe('nextjs');
    expect(result.label).toBe('Next.js');
  });

  it('prefers pages/_app.tsx as entry point when present', () => {
    write('package.json', JSON.stringify({ dependencies: { next: '^14.0.0' } }));
    write('pages/_app.tsx', '');
    const result = detectStack(tmp);
    expect(result.entryPoints).toContain('pages/_app.tsx');
  });

  it('prefers app/layout.tsx over pages/_app when both present', () => {
    write('package.json', JSON.stringify({ dependencies: { next: '^14.0.0' } }));
    write('app/layout.tsx', '');
    write('pages/_app.tsx', '');
    const result = detectStack(tmp);
    // app/layout.tsx comes first in the candidates list
    expect(result.entryPoints[0]).toBe('app/layout.tsx');
  });
});

// ---------------------------------------------------------------------------
// Priority: non-JS files beat package.json
// ---------------------------------------------------------------------------
describe('detection priority', () => {
  it('detects python even when package.json also exists', () => {
    write('requirements.txt', '');
    write('package.json', JSON.stringify({ dependencies: { react: '^18' } }));
    const result = detectStack(tmp);
    expect(result.framework).toBe('python');
  });

  it('detects go even when package.json also exists', () => {
    write('go.mod', 'module example.com/app\n');
    write('package.json', JSON.stringify({ dependencies: { next: '^14' } }));
    const result = detectStack(tmp);
    expect(result.framework).toBe('go');
  });
});
