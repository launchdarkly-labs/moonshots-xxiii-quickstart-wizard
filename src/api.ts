const LD_API_BASE = 'https://app.launchdarkly.com';

export interface LDAccount {
  accountId: string;
  accountName: string;
  memberEmail: string;
  memberName: string;
}

export interface LDProject {
  key: string;
  name: string;
  id: string;
}

export interface LDEnvironment {
  key: string;
  name: string;
  id: string;
  apiKey: string; // SDK key
  color: string;
}

export interface LDFlag {
  key: string;
  name: string;
  environments: Record<string, { on: boolean }>;
}

export class LDApiClient {
  private token: string;

  constructor(token: string) {
    this.token = token;
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const url = `${LD_API_BASE}${path}`;
    const res = await fetch(url, {
      method,
      headers: {
        Authorization: this.token,
        'Content-Type': 'application/json',
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => res.statusText);
      throw new Error(`LD API ${method} ${path} failed (${res.status}): ${text}`);
    }

    // 204 No Content
    if (res.status === 204) return undefined as T;

    return res.json() as Promise<T>;
  }

  async getAccount(): Promise<LDAccount> {
    const data = await this.request<{
      _id: string;
      _accountName: string;
      email: string;
      firstName: string;
      lastName: string;
    }>('GET', '/api/v2/caller-identity');

    return {
      accountId: data._id,
      accountName: data._accountName,
      memberEmail: data.email,
      memberName: `${data.firstName} ${data.lastName}`.trim(),
    };
  }

  async listProjects(): Promise<LDProject[]> {
    const data = await this.request<{ items: Array<{ key: string; name: string; _id: string }> }>(
      'GET',
      '/api/v2/projects?limit=50',
    );
    return data.items.map((p) => ({ key: p.key, name: p.name, id: p._id }));
  }

  async createProject(name: string, key: string): Promise<LDProject> {
    const data = await this.request<{ key: string; name: string; _id: string }>(
      'POST',
      '/api/v2/projects',
      { name, key },
    );
    return { key: data.key, name: data.name, id: data._id };
  }

  async listEnvironments(projectKey: string): Promise<LDEnvironment[]> {
    const data = await this.request<{
      items: Array<{ key: string; name: string; _id: string; apiKey: string; color: string }>;
    }>('GET', `/api/v2/projects/${projectKey}/environments?limit=50`);
    return data.items.map((e) => ({
      key: e.key,
      name: e.name,
      id: e._id,
      apiKey: e.apiKey,
      color: e.color,
    }));
  }

  async createEnvironment(
    projectKey: string,
    name: string,
    key: string,
    color = '417505',
  ): Promise<LDEnvironment> {
    const data = await this.request<{
      key: string;
      name: string;
      _id: string;
      apiKey: string;
      color: string;
    }>('POST', `/api/v2/projects/${projectKey}/environments`, { name, key, color });
    return { key: data.key, name: data.name, id: data._id, apiKey: data.apiKey, color: data.color };
  }

  async createFlag(projectKey: string, name: string, key: string): Promise<LDFlag> {
    const data = await this.request<LDFlag>('POST', `/api/v2/flags/${projectKey}`, {
      name,
      key,
      variations: [
        { value: true, name: 'True' },
        { value: false, name: 'False' },
      ],
      defaults: { onVariation: 0, offVariation: 1 },
      temporary: false,
      tags: ['quickstart'],
    });
    return data;
  }

  /**
   * Poll for SDK connection. Returns true when connected, false on timeout.
   * Uses the internal usage endpoint that the web UI also uses.
   * TODO: Verify exact endpoint and query params with the LD API team.
   */
  async isSdkConnected(projectKey: string, envKey: string): Promise<boolean> {
    try {
      const data = await this.request<{ sdkInUse: boolean }>(
        'GET',
        `/internal/usage/sdk-active?projectKey=${projectKey}&environmentKey=${envKey}`,
      );
      return data.sdkInUse === true;
    } catch {
      // Endpoint may not be accessible or may 404 - treat as not connected
      return false;
    }
  }
}
