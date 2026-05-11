import { afterEach, describe, expect, it, vi } from 'vitest';
import { LDApiClient } from '../api.js';

function mockFetch(status: number, body: unknown): void {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: status >= 200 && status < 300,
      status,
      json: () => Promise.resolve(body),
      text: () => Promise.resolve(JSON.stringify(body)),
      statusText: 'OK',
    }),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

// ---------------------------------------------------------------------------
// getAccount
// ---------------------------------------------------------------------------
describe('LDApiClient.getAccount', () => {
  it('maps the API response to an LDAccount', async () => {
    mockFetch(200, {
      _id: 'acc-1',
      _accountName: 'Acme Corp',
      email: 'alice@acme.com',
      firstName: 'Alice',
      lastName: 'Smith',
    });

    const client = new LDApiClient('api-token');
    const account = await client.getAccount();

    expect(account.accountId).toBe('acc-1');
    expect(account.accountName).toBe('Acme Corp');
    expect(account.memberEmail).toBe('alice@acme.com');
    expect(account.memberName).toBe('Alice Smith');
  });

  it('trims memberName when lastName is empty', async () => {
    mockFetch(200, {
      _id: 'acc-2',
      _accountName: 'Solo',
      email: 'bob@solo.com',
      firstName: 'Bob',
      lastName: '',
    });

    const account = await new LDApiClient('tok').getAccount();
    expect(account.memberName).toBe('Bob');
  });

  it('throws on non-2xx response', async () => {
    mockFetch(401, { message: 'Unauthorized' });
    await expect(new LDApiClient('bad-token').getAccount()).rejects.toThrow('401');
  });
});

// ---------------------------------------------------------------------------
// listProjects
// ---------------------------------------------------------------------------
describe('LDApiClient.listProjects', () => {
  it('returns a mapped list of projects', async () => {
    mockFetch(200, {
      items: [
        { key: 'proj-a', name: 'Project A', _id: 'id-a' },
        { key: 'proj-b', name: 'Project B', _id: 'id-b' },
      ],
    });

    const projects = await new LDApiClient('tok').listProjects();
    expect(projects).toHaveLength(2);
    expect(projects[0]).toEqual({ key: 'proj-a', name: 'Project A', id: 'id-a' });
    expect(projects[1]).toEqual({ key: 'proj-b', name: 'Project B', id: 'id-b' });
  });

  it('returns an empty array when no projects exist', async () => {
    mockFetch(200, { items: [] });
    const projects = await new LDApiClient('tok').listProjects();
    expect(projects).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// createProject
// ---------------------------------------------------------------------------
describe('LDApiClient.createProject', () => {
  it('sends the right body and maps the response', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: () => Promise.resolve({ key: 'new-proj', name: 'New Project', _id: 'id-new' }),
      text: () => Promise.resolve(''),
      statusText: 'Created',
    });
    vi.stubGlobal('fetch', fetchMock);

    const project = await new LDApiClient('tok').createProject('New Project', 'new-proj');

    expect(project).toEqual({ key: 'new-proj', name: 'New Project', id: 'id-new' });

    const [url, opts] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/api/v2/projects');
    expect(opts.method).toBe('POST');
    const sent = JSON.parse(opts.body as string) as { name: string; key: string };
    expect(sent.name).toBe('New Project');
    expect(sent.key).toBe('new-proj');
  });
});

// ---------------------------------------------------------------------------
// listEnvironments
// ---------------------------------------------------------------------------
describe('LDApiClient.listEnvironments', () => {
  it('returns mapped environments', async () => {
    mockFetch(200, {
      items: [
        { key: 'production', name: 'Production', _id: 'env-1', apiKey: 'sdk-prod', color: 'red' },
        { key: 'test', name: 'Test', _id: 'env-2', apiKey: 'sdk-test', color: 'blue' },
      ],
    });

    const envs = await new LDApiClient('tok').listEnvironments('my-proj');
    expect(envs).toHaveLength(2);
    expect(envs[0].apiKey).toBe('sdk-prod');
    expect(envs[1].key).toBe('test');
  });
});

// ---------------------------------------------------------------------------
// createFlag
// ---------------------------------------------------------------------------
describe('LDApiClient.createFlag', () => {
  it('sends variations and tags, returns the flag', async () => {
    const flagResponse = {
      key: 'my-flag',
      name: 'My Flag',
      environments: { production: { on: false } },
    };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: () => Promise.resolve(flagResponse),
      text: () => Promise.resolve(''),
      statusText: 'Created',
    });
    vi.stubGlobal('fetch', fetchMock);

    const flag = await new LDApiClient('tok').createFlag('my-proj', 'My Flag', 'my-flag');

    expect(flag.key).toBe('my-flag');
    expect(flag.name).toBe('My Flag');

    const [, opts] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(opts.body as string) as {
      variations: unknown[];
      tags: string[];
    };
    expect(body.variations).toHaveLength(2);
    expect(body.tags).toContain('quickstart');
  });
});

// ---------------------------------------------------------------------------
// isSdkConnected
// ---------------------------------------------------------------------------
describe('LDApiClient.isSdkConnected', () => {
  it('returns true when sdkInUse is true', async () => {
    mockFetch(200, { sdkInUse: true });
    const result = await new LDApiClient('tok').isSdkConnected('proj', 'env');
    expect(result).toBe(true);
  });

  it('returns false when sdkInUse is false', async () => {
    mockFetch(200, { sdkInUse: false });
    const result = await new LDApiClient('tok').isSdkConnected('proj', 'env');
    expect(result).toBe(false);
  });

  it('returns false on API error (treats as not connected)', async () => {
    mockFetch(404, { message: 'Not Found' });
    const result = await new LDApiClient('tok').isSdkConnected('proj', 'env');
    expect(result).toBe(false);
  });

  it('returns false on network error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network error')));
    const result = await new LDApiClient('tok').isSdkConnected('proj', 'env');
    expect(result).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Authorization header
// ---------------------------------------------------------------------------
describe('Authorization header', () => {
  it('sends the token as the Authorization header', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ items: [] }),
      text: () => Promise.resolve(''),
      statusText: 'OK',
    });
    vi.stubGlobal('fetch', fetchMock);

    await new LDApiClient('my-secret-token').listProjects();

    const [, opts] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((opts.headers as Record<string, string>)['Authorization']).toBe('my-secret-token');
  });
});
