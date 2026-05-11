import * as p from '@clack/prompts';
import chalk from 'chalk';
import type { LDApiClient } from '../api.js';

const POLL_INTERVAL_MS = 3_000;
const TIMEOUT_MS = 120_000;

export async function verifyConnectionStep(
  api: LDApiClient,
  projectKey: string,
  envKey: string,
  runCommand: string | null,
): Promise<boolean> {
  if (runCommand) {
    p.note(
      [
        `Run your app in another terminal:`,
        '',
        chalk.bold.cyan(`  ${runCommand}`),
        '',
        `Make sure ${chalk.bold('LD_SDK_KEY')} (or your framework\'s env var) is set.`,
      ].join('\n'),
      'Start your app',
    );
  } else {
    p.note(
      `Start your app, then come back here.\nMake sure the SDK key env var is set.`,
      'Start your app',
    );
  }

  const waitForUser = await p.confirm({
    message: 'Ready to wait for SDK connection?',
    initialValue: true,
  });

  if (p.isCancel(waitForUser) || !waitForUser) {
    p.log.warn('Skipping connection verification. You can confirm setup in the LD dashboard.');
    return false;
  }

  const s = p.spinner();
  s.start('Waiting for SDK connection... (polling every 3s, timeout 2m)');

  const deadline = Date.now() + TIMEOUT_MS;
  let connected = false;

  while (Date.now() < deadline) {
    await sleep(POLL_INTERVAL_MS);

    try {
      connected = await api.isSdkConnected(projectKey, envKey);
    } catch {
      // Network blip — keep polling
    }

    if (connected) break;

    const elapsed = Math.round((Date.now() - (deadline - TIMEOUT_MS)) / 1000);
    s.message(`Waiting for SDK connection... (${elapsed}s elapsed)`);
  }

  if (connected) {
    s.stop(chalk.green('SDK connected!'));
    return true;
  } else {
    s.stop(chalk.yellow('Timed out waiting for SDK connection.'));
    p.log.warn(
      [
        'The SDK did not connect within 2 minutes. This could mean:',
        '  - Your app is not running yet',
        '  - The SDK key env var is not set correctly',
        "  - There's a network issue",
        '',
        `Check the LD dashboard: ${chalk.cyan(`https://app.launchdarkly.com/${projectKey}/${envKey}`)}`,
      ].join('\n'),
    );
    return false;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
