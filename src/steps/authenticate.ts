import * as p from '@clack/prompts';
import chalk from 'chalk';
import { LDApiClient, type LDAccount } from '../api.js';
import { clearToken, getStoredToken, storeToken } from '../credentials.js';

export interface AuthResult {
  apiToken: string;
  account: LDAccount;
  api: LDApiClient;
}

export async function authenticateStep(): Promise<AuthResult> {
  const stored = getStoredToken();

  let apiToken: string;

  if (stored) {
    p.log.info(
      `Using API token from ${process.env.LD_API_TOKEN ? 'LD_API_TOKEN env var' : '~/.config/launchdarkly/credentials'}`,
    );
    apiToken = stored;
  } else {
    p.log.info(
      `You need a LaunchDarkly API token with ${chalk.bold('Admin')} or ${chalk.bold('Writer')} permissions.`,
    );
    p.log.info(
      `Create one at: ${chalk.cyan('https://app.launchdarkly.com/settings/authorization')}`,
    );

    const input = await p.password({
      message: 'API token:',
      validate: (v) => (v.trim().length === 0 ? 'Token is required' : undefined),
    });

    if (p.isCancel(input)) {
      p.cancel('Setup cancelled.');
      process.exit(0);
    }

    apiToken = input.trim();
  }

  const api = new LDApiClient(apiToken);

  const s = p.spinner();
  s.start('Verifying token...');

  let account: LDAccount;
  try {
    account = await api.getAccount();
  } catch (err) {
    s.stop('Authentication failed');
    p.log.error(err instanceof Error ? err.message : 'Invalid token or network error.');

    // If the token came from storage, give user a chance to re-enter
    if (stored) {
      const retry = await p.confirm({ message: 'Would you like to enter a different token?' });
      if (p.isCancel(retry) || !retry) {
        p.cancel('Setup cancelled.');
        process.exit(0);
      }
      // Clear the bad stored token so the recursive call prompts for a new one
      delete process.env.LD_API_TOKEN;
      clearToken();
      return authenticateStep();
    }

    process.exit(1);
  }

  s.stop(`Authenticated as ${chalk.bold(account.memberName)} (${chalk.dim(account.memberEmail)})`);

  // Offer to save token for future runs
  if (!stored) {
    const save = await p.confirm({
      message: 'Save token to ~/.config/launchdarkly/credentials for future runs?',
      initialValue: true,
    });
    if (!p.isCancel(save) && save) {
      storeToken(apiToken);
      p.log.success('Token saved.');
    }
  }

  return { apiToken, account, api };
}
