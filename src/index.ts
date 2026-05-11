import * as p from '@clack/prompts';
import chalk from 'chalk';
import { detectStack, type Framework } from './detect.js';
import { getSdk, getAllSdks } from './sdks.js';
import { authenticateStep } from './steps/authenticate.js';
import { selectProjectStep } from './steps/select-project.js';
import { installSdkStep } from './steps/install-sdk.js';
import { injectSdkStep } from './steps/inject-sdk.js';
import { createFlagStep } from './steps/create-flag.js';
import { detectRunCommandStep } from './steps/detect-run-cmd.js';
import { verifyConnectionStep } from './steps/verify-connection.js';

export async function runWizard(cwd = process.cwd()): Promise<void> {
  console.clear();

  p.intro(chalk.bold.blue(' LaunchDarkly Setup Wizard ') + chalk.dim(' npx @launchdarkly/setup '));

  p.log.info(
    'This wizard will connect your project to LaunchDarkly in a few steps.\nNo browser required after authentication.',
  );

  // -------------------------------------------------------------------------
  // Step 1: Authenticate (get API token first so we can create the project)
  // -------------------------------------------------------------------------
  const { api, account } = await authenticateStep();
  p.log.step(`Account: ${chalk.bold(account.accountName)}`);

  // -------------------------------------------------------------------------
  // Step 2: Create/select project & environment  →  get SDK key
  // -------------------------------------------------------------------------
  const { project, environment, sdkKey } = await selectProjectStep(api);

  // -------------------------------------------------------------------------
  // Step 3: Detect stack
  // -------------------------------------------------------------------------
  const stack = detectStack(cwd);

  let sdk = getSdk(stack.framework);

  if (stack.framework === 'unknown' || !sdk) {
    p.log.warn(`Could not automatically detect your framework.`);

    const allSdks = getAllSdks();
    const choice = await p.select<string>({
      message: 'Choose your SDK:',
      options: [
        ...allSdks.map((s) => ({ value: s.framework, label: s.label })),
        { value: '__skip__', label: "Skip — I'll set up the SDK manually" },
      ],
    });

    if (p.isCancel(choice) || choice === '__skip__') {
      p.log.info(`Browse all SDKs: ${chalk.cyan('https://docs.launchdarkly.com/sdk')}`);
      sdk = null;
    } else {
      sdk = getSdk(choice as Framework);
    }
  } else {
    p.log.success(`Detected: ${chalk.bold(stack.label)}`);
    p.log.info(`SDK: ${chalk.cyan(sdk.packageName)}`);
  }

  // -------------------------------------------------------------------------
  // Step 4: Install SDK
  // -------------------------------------------------------------------------
  if (sdk) {
    await installSdkStep(sdk, stack, cwd);
  }

  // -------------------------------------------------------------------------
  // Step 5: Inject SDK init code
  // -------------------------------------------------------------------------
  if (sdk) {
    await injectSdkStep(sdk, stack, sdkKey, cwd);
  }

  // -------------------------------------------------------------------------
  // Step 6: Create a sample flag
  // -------------------------------------------------------------------------
  const { flagKey } = await createFlagStep(api, project.key);

  // Show eval snippet
  if (sdk) {
    p.note(sdk.evalSnippet(flagKey), 'Evaluate your flag like this');
  }

  // -------------------------------------------------------------------------
  // Step 7: Detect run command (via LLM) + verify SDK connection
  // -------------------------------------------------------------------------
  const runCommand = await detectRunCommandStep(stack, cwd);
  const connected = await verifyConnectionStep(api, project.key, environment.key, runCommand);

  // -------------------------------------------------------------------------
  // Done
  // -------------------------------------------------------------------------
  const dashboardUrl = `https://app.launchdarkly.com/${project.key}/${environment.key}/features/${flagKey}`;

  p.outro(
    [
      connected
        ? chalk.green.bold('Setup complete! Your SDK is connected.')
        : chalk.yellow('Setup complete (SDK connection unverified).'),
      '',
      `Flag dashboard: ${chalk.cyan(dashboardUrl)}`,
      `Docs:           ${chalk.cyan('https://docs.launchdarkly.com')}`,
    ].join('\n'),
  );
}
