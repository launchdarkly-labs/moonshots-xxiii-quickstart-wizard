import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import type * as OsModule from 'os';
import { join } from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as CredentialsModule from '../credentials.js';

// We mock 'os' so that homedir() returns our tmp dir.
// vi.mock is hoisted, but the factory closes over `currentTestHome` which is
// set in beforeEach via vi.resetModules() + dynamic re-import.
vi.mock('os', async () => {
  const actual = await vi.importActual<typeof OsModule>('os');
  return { ...actual, homedir: () => currentTestHome };
});

// Shared mutable reference updated in beforeEach before any dynamic import.
let currentTestHome = tmpdir();

let testHome: string;
let credModule: typeof CredentialsModule;

beforeEach(async () => {
  testHome = mkdtempSync(join(tmpdir(), 'ld-creds-test-'));
  currentTestHome = testHome;

  // Re-import so module-scope constants (CONFIG_DIR / CREDENTIALS_FILE)
  // are recalculated with the new homedir.
  vi.resetModules();
  credModule = await import('../credentials.js');

  // Ensure env var doesn't interfere.
  delete process.env.LD_API_TOKEN;
});

afterEach(() => {
  rmSync(testHome, { recursive: true, force: true });
  delete process.env.LD_API_TOKEN;
});

// ---------------------------------------------------------------------------
// getStoredToken
// ---------------------------------------------------------------------------
describe('getStoredToken', () => {
  it('returns undefined when no token is stored and env var is not set', () => {
    expect(credModule.getStoredToken()).toBeUndefined();
  });

  it('returns LD_API_TOKEN env var when set (takes precedence)', () => {
    process.env.LD_API_TOKEN = 'api-from-env';
    expect(credModule.getStoredToken()).toBe('api-from-env');
  });

  it('returns a previously stored token', () => {
    credModule.storeToken('api-stored-token');
    expect(credModule.getStoredToken()).toBe('api-stored-token');
  });

  it('env var takes precedence over stored token', () => {
    credModule.storeToken('file-token');
    process.env.LD_API_TOKEN = 'env-token';
    expect(credModule.getStoredToken()).toBe('env-token');
  });
});

// ---------------------------------------------------------------------------
// storeToken
// ---------------------------------------------------------------------------
describe('storeToken', () => {
  it('persists a token that survives a module reload', async () => {
    credModule.storeToken('persist-me');

    // Reload the module to simulate a fresh process reading the file.
    vi.resetModules();
    const fresh = await import('../credentials.js');
    expect(fresh.getStoredToken()).toBe('persist-me');
  });

  it('overwrites an existing token', () => {
    credModule.storeToken('first-token');
    credModule.storeToken('second-token');
    expect(credModule.getStoredToken()).toBe('second-token');
  });
});

// ---------------------------------------------------------------------------
// clearToken
// ---------------------------------------------------------------------------
describe('clearToken', () => {
  it('removes a stored token', () => {
    credModule.storeToken('to-be-cleared');
    credModule.clearToken();
    expect(credModule.getStoredToken()).toBeUndefined();
  });

  it('is a no-op when no token exists', () => {
    expect(() => credModule.clearToken()).not.toThrow();
    expect(credModule.getStoredToken()).toBeUndefined();
  });
});
