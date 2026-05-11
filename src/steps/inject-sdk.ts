import * as p from '@clack/prompts';
import chalk from 'chalk';
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { join, relative } from 'path';
import type { SdkDefinition } from '../sdks.js';
import type { DetectedStack } from '../detect.js';

const MARKER = '// @launchdarkly/setup';

export async function injectSdkStep(
  sdk: SdkDefinition,
  stack: DetectedStack,
  sdkKey: string,
  cwd: string,
): Promise<void> {
  // Determine target file
  let targetFile: string | undefined;

  if (stack.entryPoints.length === 1) {
    targetFile = stack.entryPoints[0];
    p.log.info(`Detected entry point: ${chalk.cyan(targetFile)}`);
  } else if (stack.entryPoints.length > 1) {
    const choice = await p.select<string>({
      message: 'Which file should we add the SDK initialization to?',
      options: stack.entryPoints.map((ep) => ({ value: ep, label: ep })),
    });
    if (p.isCancel(choice)) {
      p.cancel('Setup cancelled.');
      process.exit(0);
    }
    targetFile = choice;
  } else {
    // No entry point found — ask user
    const input = await p.text({
      message: 'Could not detect an entry point. Enter the path to your entry file:',
      placeholder: 'src/index.ts',
      validate: (v) => {
        if (!v.trim()) return 'Path is required';
        if (!existsSync(join(cwd, v.trim()))) return `File not found: ${v}`;
      },
    });
    if (p.isCancel(input)) {
      p.cancel('Setup cancelled.');
      process.exit(0);
    }
    targetFile = input.trim();
  }

  const absolutePath = join(cwd, targetFile);
  const existing = readFileSync(absolutePath, 'utf8');

  if (existing.includes(MARKER)) {
    p.log.info('LaunchDarkly SDK already initialized in this file. Skipping injection.');
    return;
  }

  const snippet = buildSnippet(sdk, sdkKey);
  const newContent = snippet + '\n' + existing;

  // Show a diff-like preview
  p.log.info(`\nChanges to ${chalk.cyan(relative(cwd, absolutePath))}:\n`);
  snippet.split('\n').forEach((line) => {
    process.stdout.write(chalk.green(`+ ${line}\n`));
  });
  process.stdout.write('\n');

  const confirmed = await p.confirm({
    message: 'Apply these changes?',
    initialValue: true,
  });

  if (p.isCancel(confirmed) || !confirmed) {
    p.log.warn('Skipped code injection. Add the SDK initialization manually.');
    printManualInstructions(sdk, sdkKey);
    return;
  }

  writeFileSync(absolutePath, newContent, 'utf8');
  p.log.success(`SDK initialization added to ${chalk.cyan(targetFile)}`);

  // Write/update .env.example
  writeEnvExample(sdk, sdkKey, cwd);
}

function buildSnippet(sdk: SdkDefinition, sdkKey: string): string {
  const lines = [MARKER, sdk.initSnippet(sdkKey, sdk.envVar)];
  return lines.join('\n');
}

function writeEnvExample(sdk: SdkDefinition, sdkKey: string, cwd: string): void {
  const envExamplePath = join(cwd, '.env.example');
  // .env.example uses a placeholder — never write the real key there as it is typically committed
  const placeholder = `${sdk.envVar}=your-${sdk.clientSide ? 'client-side-id' : 'sdk-key'}-here\n`;

  try {
    let content = existsSync(envExamplePath) ? readFileSync(envExamplePath, 'utf8') : '';

    if (!content.includes(sdk.envVar)) {
      content += `\n# LaunchDarkly\n${placeholder}`;
      writeFileSync(envExamplePath, content, 'utf8');
      p.log.success(`Updated ${chalk.cyan('.env.example')}`);
    }

    p.log.info(`Set your SDK key in .env: ${chalk.bold(`${sdk.envVar}=${sdkKey}`)}`);
  } catch {
    // Non-fatal
  }
}

function printManualInstructions(sdk: SdkDefinition, sdkKey: string): void {
  p.log.info('\nAdd this to your entry file:\n');
  sdk
    .initSnippet(sdkKey, sdk.envVar)
    .split('\n')
    .forEach((line) => process.stdout.write(chalk.dim(`  ${line}\n`)));
}
