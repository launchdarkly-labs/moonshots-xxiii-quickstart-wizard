import * as p from '@clack/prompts';
import chalk from 'chalk';
import type { LDApiClient, LDFlag } from '../api.js';

const DEFAULT_FLAG_KEY = 'my-first-flag';
const DEFAULT_FLAG_NAME = 'My First Flag';

export interface FlagResult {
  flag: LDFlag;
  flagKey: string;
}

export async function createFlagStep(api: LDApiClient, projectKey: string): Promise<FlagResult> {
  const flagName = await p.text({
    message: 'Name for your first feature flag:',
    initialValue: DEFAULT_FLAG_NAME,
    validate: (v) => (v.trim().length === 0 ? 'Name is required' : undefined),
  });

  if (p.isCancel(flagName)) {
    p.cancel('Setup cancelled.');
    process.exit(0);
  }

  const suggestedKey =
    flagName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 50) || DEFAULT_FLAG_KEY;

  const flagKey = await p.text({
    message: 'Flag key:',
    initialValue: suggestedKey,
    validate: (v) => {
      if (!v.trim()) return 'Key is required';
      if (!/^[a-z0-9][a-z0-9-]*$/.test(v)) return 'Key must be lowercase alphanumeric with hyphens';
    },
  });

  if (p.isCancel(flagKey)) {
    p.cancel('Setup cancelled.');
    process.exit(0);
  }

  const s = p.spinner();
  s.start('Creating flag...');

  let flag: LDFlag;
  try {
    flag = await api.createFlag(projectKey, flagName.trim(), flagKey.trim());
    s.stop(`Created flag ${chalk.bold(flag.key)}`);
  } catch (err) {
    s.stop('Failed to create flag');
    // Flag may already exist — don't block the wizard
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('already exists') || msg.includes('409')) {
      p.log.warn(`Flag ${chalk.cyan(flagKey)} already exists — using it.`);
      flag = { key: flagKey.trim(), name: flagName.trim(), environments: {} };
    } else {
      p.log.error(`Could not create flag: ${msg}`);
      // Provide a placeholder so we can continue
      flag = { key: flagKey.trim(), name: flagName.trim(), environments: {} };
    }
  }

  return { flag, flagKey: flag.key };
}
