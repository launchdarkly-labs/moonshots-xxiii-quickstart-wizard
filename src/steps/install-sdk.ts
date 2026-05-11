import * as p from '@clack/prompts';
import chalk from 'chalk';
import { execa } from 'execa';
import type { SdkDefinition } from '../sdks.js';
import type { DetectedStack } from '../detect.js';

export async function installSdkStep(
  sdk: SdkDefinition,
  stack: DetectedStack,
  cwd: string,
): Promise<void> {
  const pm = stack.packageManager ?? 'npm';
  const installCmd = sdk.install[pm];

  if (!installCmd) {
    p.log.warn(
      `No install command found for ${chalk.bold(pm)}. Install ${chalk.cyan(sdk.packageName)} manually.`,
    );
    return;
  }

  // Java: just show the snippet, don't run a command
  if (sdk.framework === 'java') {
    p.log.info(`Add this dependency to your build file:\n\n${chalk.cyan(installCmd)}\n`);
    return;
  }

  const confirmed = await p.confirm({
    message: `Install ${chalk.cyan(sdk.packageName)} with ${chalk.bold(pm)}?`,
    initialValue: true,
  });

  if (p.isCancel(confirmed) || !confirmed) {
    p.log.warn(`Skipped. Install ${chalk.cyan(sdk.packageName)} manually when ready.`);
    return;
  }

  const s = p.spinner();
  s.start(`Running: ${chalk.dim(installCmd)}`);

  try {
    const [cmd, ...args] = installCmd.split(' ');
    await execa(cmd, args, { cwd, stdio: 'pipe' });
    s.stop(`${chalk.green('Installed')} ${chalk.cyan(sdk.packageName)}`);
  } catch (err) {
    s.stop('Installation failed');
    p.log.error(`Could not install ${sdk.packageName}. Run ${chalk.cyan(installCmd)} manually.`);
    if (err instanceof Error) {
      p.log.warn(err.message);
    }
  }
}
