import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';

const CONFIG_DIR = join(homedir(), '.config', 'launchdarkly');
const CREDENTIALS_FILE = join(CONFIG_DIR, 'credentials.json');

interface Credentials {
  apiToken?: string;
}

function load(): Credentials {
  if (!existsSync(CREDENTIALS_FILE)) return {};
  try {
    return JSON.parse(readFileSync(CREDENTIALS_FILE, 'utf8')) as Credentials;
  } catch {
    return {};
  }
}

function save(creds: Credentials): void {
  mkdirSync(CONFIG_DIR, { recursive: true });
  writeFileSync(CREDENTIALS_FILE, JSON.stringify(creds, null, 2), { mode: 0o600 });
}

export function getStoredToken(): string | undefined {
  return process.env.LD_API_TOKEN ?? load().apiToken;
}

export function storeToken(token: string): void {
  const creds = load();
  creds.apiToken = token;
  save(creds);
}

export function clearToken(): void {
  const creds = load();
  delete creds.apiToken;
  save(creds);
}
