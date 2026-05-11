import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

export type Framework = 'react' | 'nextjs' | 'node' | 'python' | 'go' | 'java' | 'unknown';

export interface DetectedStack {
  framework: Framework;
  packageManager?: 'npm' | 'yarn' | 'pnpm' | 'pip' | 'poetry' | 'gradle' | 'maven' | 'go';
  entryPoints: string[];
  label: string;
}

function fileExists(cwd: string, ...parts: string[]): boolean {
  return existsSync(join(cwd, ...parts));
}

function readJson(cwd: string, ...parts: string[]): Record<string, unknown> | null {
  try {
    return JSON.parse(readFileSync(join(cwd, ...parts), 'utf8'));
  } catch {
    return null;
  }
}

function detectPackageManager(cwd: string): 'npm' | 'yarn' | 'pnpm' {
  if (fileExists(cwd, 'pnpm-lock.yaml')) return 'pnpm';
  if (fileExists(cwd, 'yarn.lock')) return 'yarn';
  return 'npm';
}

export function detectStack(cwd = process.cwd()): DetectedStack {
  // --- Python ---
  if (fileExists(cwd, 'requirements.txt') || fileExists(cwd, 'pyproject.toml')) {
    const usePoetry = fileExists(cwd, 'pyproject.toml');
    return {
      framework: 'python',
      packageManager: usePoetry ? 'poetry' : 'pip',
      entryPoints: findPythonEntryPoints(cwd),
      label: 'Python',
    };
  }

  // --- Go ---
  if (fileExists(cwd, 'go.mod')) {
    return {
      framework: 'go',
      packageManager: 'go',
      entryPoints: findGoEntryPoints(cwd),
      label: 'Go',
    };
  }

  // --- Java ---
  if (
    fileExists(cwd, 'pom.xml') ||
    fileExists(cwd, 'build.gradle') ||
    fileExists(cwd, 'build.gradle.kts')
  ) {
    const useGradle = fileExists(cwd, 'build.gradle') || fileExists(cwd, 'build.gradle.kts');
    return {
      framework: 'java',
      packageManager: useGradle ? 'gradle' : 'maven',
      entryPoints: [], // TODO: search for public static void main
      label: 'Java',
    };
  }

  // --- Node/JS ecosystem ---
  const pkg = readJson(cwd, 'package.json');
  if (pkg) {
    const deps = {
      ...(pkg.dependencies as Record<string, string> | undefined),
      ...(pkg.devDependencies as Record<string, string> | undefined),
    };
    const pm = detectPackageManager(cwd);

    // Next.js
    if ('next' in deps) {
      return {
        framework: 'nextjs',
        packageManager: pm,
        entryPoints: findNextjsEntryPoints(cwd),
        label: 'Next.js',
      };
    }

    // React (non-Next)
    if ('react' in deps) {
      return {
        framework: 'react',
        packageManager: pm,
        entryPoints: findReactEntryPoints(cwd),
        label: 'React',
      };
    }

    // Generic Node
    return {
      framework: 'node',
      packageManager: pm,
      entryPoints: findNodeEntryPoints(cwd, pkg),
      label: 'Node.js',
    };
  }

  return {
    framework: 'unknown',
    entryPoints: [],
    label: 'Unknown',
  };
}

// --- Entry point finders ---

function candidates(cwd: string, paths: string[]): string[] {
  return paths.filter((p) => existsSync(join(cwd, p)));
}

function findNodeEntryPoints(cwd: string, pkg: Record<string, unknown>): string[] {
  const fromPkg = (pkg.main as string | undefined) ? [pkg.main as string] : [];

  return candidates(cwd, [
    ...fromPkg,
    'src/index.ts',
    'src/index.js',
    'src/app.ts',
    'src/app.js',
    'src/server.ts',
    'src/server.js',
    'index.ts',
    'index.js',
    'app.ts',
    'app.js',
    'server.ts',
    'server.js',
  ]);
}

function findReactEntryPoints(cwd: string): string[] {
  return candidates(cwd, [
    'src/index.tsx',
    'src/index.jsx',
    'src/main.tsx',
    'src/main.jsx',
    'src/index.ts',
    'src/index.js',
  ]);
}

function findNextjsEntryPoints(cwd: string): string[] {
  // For Next.js we prefer adding a provider wrapper in _app or layout
  return candidates(cwd, [
    'app/layout.tsx',
    'app/layout.jsx',
    'pages/_app.tsx',
    'pages/_app.jsx',
    'pages/_app.js',
  ]);
}

function findPythonEntryPoints(cwd: string): string[] {
  return candidates(cwd, ['main.py', 'app.py', 'src/main.py', 'src/app.py', 'run.py', 'manage.py']);
}

function findGoEntryPoints(cwd: string): string[] {
  return candidates(cwd, ['main.go', 'cmd/main.go', 'cmd/server/main.go', 'cmd/app/main.go']);
}
