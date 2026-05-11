import { describe, expect, it } from 'vitest';
import { getAllSdks, getSdk } from '../sdks.js';
import type { Framework } from '../detect.js';

const SUPPORTED: Framework[] = ['react', 'nextjs', 'node', 'python', 'go', 'java'];

describe('getSdk', () => {
  it('returns null for unknown framework', () => {
    expect(getSdk('unknown')).toBeNull();
  });

  it.each(SUPPORTED)('returns a definition for %s', (framework) => {
    const sdk = getSdk(framework);
    expect(sdk).not.toBeNull();
    expect(sdk!.framework).toBe(framework);
    expect(sdk!.packageName).toBeTruthy();
    expect(sdk!.label).toBeTruthy();
    expect(sdk!.envVar).toBeTruthy();
  });
});

describe('getAllSdks', () => {
  it('returns all supported SDKs (no nulls)', () => {
    const all = getAllSdks();
    expect(all).toHaveLength(SUPPORTED.length);
    all.forEach((sdk) => expect(sdk).not.toBeNull());
  });

  it('covers every supported framework', () => {
    const frameworks = getAllSdks().map((s) => s.framework);
    SUPPORTED.forEach((f) => expect(frameworks).toContain(f));
  });
});

describe('SDK package names', () => {
  it('react uses client-side SDK', () => {
    const sdk = getSdk('react')!;
    expect(sdk.packageName).toBe('@launchdarkly/react-client-sdk');
    expect(sdk.clientSide).toBe(true);
    expect(sdk.envVar).toBe('REACT_APP_LD_CLIENT_SIDE_ID');
  });

  it('nextjs uses node server SDK', () => {
    const sdk = getSdk('nextjs')!;
    expect(sdk.packageName).toBe('@launchdarkly/node-server-sdk');
    expect(sdk.clientSide).toBe(false);
  });

  it('node uses node server SDK', () => {
    expect(getSdk('node')!.packageName).toBe('@launchdarkly/node-server-sdk');
  });

  it('python uses launchdarkly-server-sdk', () => {
    expect(getSdk('python')!.packageName).toBe('launchdarkly-server-sdk');
  });

  it('go uses go-server-sdk/v7', () => {
    expect(getSdk('go')!.packageName).toContain('go-server-sdk');
  });

  it('java uses the maven artifact ID', () => {
    expect(getSdk('java')!.packageName).toContain('launchdarkly-java-server-sdk');
  });
});

describe('install commands', () => {
  it('react has npm/yarn/pnpm install commands', () => {
    const { install } = getSdk('react')!;
    expect(install.npm).toContain('npm install');
    expect(install.yarn).toContain('yarn add');
    expect(install.pnpm).toContain('pnpm add');
  });

  it('python has pip and poetry install commands', () => {
    const { install } = getSdk('python')!;
    expect(install.pip).toContain('pip install');
    expect(install.poetry).toContain('poetry add');
  });

  it('go has a go get command', () => {
    expect(getSdk('go')!.install.go).toContain('go get');
  });

  it('java has maven and gradle snippets', () => {
    const { install } = getSdk('java')!;
    expect(install.maven).toContain('pom.xml');
    expect(install.gradle).toContain('implementation');
  });
});

describe('initSnippet', () => {
  it('includes the envVar placeholder in the node snippet', () => {
    const sdk = getSdk('node')!;
    const snippet = sdk.initSnippet('sdk-abc123', sdk.envVar);
    expect(snippet).toContain('LD_SDK_KEY');
    expect(snippet).toContain('@launchdarkly/node-server-sdk');
  });

  it('includes the SDK key value in the react snippet', () => {
    const sdk = getSdk('react')!;
    const snippet = sdk.initSnippet('client-xyz', sdk.envVar);
    expect(snippet).toContain('client-xyz');
    expect(snippet).toContain('LDProvider');
  });

  it('includes LD_SDK_KEY in the python snippet', () => {
    const sdk = getSdk('python')!;
    const snippet = sdk.initSnippet('sdk-py', sdk.envVar);
    expect(snippet).toContain('LD_SDK_KEY');
    expect(snippet).toContain('ldclient');
  });

  it('includes LD_SDK_KEY in the go snippet', () => {
    const sdk = getSdk('go')!;
    const snippet = sdk.initSnippet('sdk-go', sdk.envVar);
    expect(snippet).toContain('LD_SDK_KEY');
    expect(snippet).toContain('go-server-sdk');
  });

  it('includes LD_SDK_KEY in the java snippet', () => {
    const sdk = getSdk('java')!;
    const snippet = sdk.initSnippet('sdk-java', sdk.envVar);
    expect(snippet).toContain('LD_SDK_KEY');
    expect(snippet).toContain('LDClient');
  });
});

describe('evalSnippet', () => {
  it('includes the flag key in node eval snippet', () => {
    const sdk = getSdk('node')!;
    expect(sdk.evalSnippet('my-flag')).toContain('my-flag');
  });

  it('includes the camelCase flag key in react eval snippet', () => {
    const sdk = getSdk('react')!;
    // 'my-flag' → 'myFlag' in camelCase
    expect(sdk.evalSnippet('my-flag')).toContain('myFlag');
  });

  it('includes the flag key in python eval snippet', () => {
    expect(getSdk('python')!.evalSnippet('test-flag')).toContain('test-flag');
  });

  it('includes the flag key in go eval snippet', () => {
    expect(getSdk('go')!.evalSnippet('go-flag')).toContain('go-flag');
  });
});
