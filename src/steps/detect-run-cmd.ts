import * as p from '@clack/prompts';
import chalk from 'chalk';
import { execSync } from 'child_process';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import type { DetectedStack } from '../detect.js';

const FRAMEWORK_DEFAULTS: Record<string, string> = {
  react: 'npm start',
  nextjs: 'npm run dev',
  node: 'node src/index.js',
  python: 'python main.py',
  go: 'go run .',
  java: 'mvn spring-boot:run',
  unknown: '',
};

/**
 * Uses a local LLM (claude CLI) to suggest how to run the app,
 * then asks the user to confirm or override.
 */
export async function detectRunCommandStep(
  stack: DetectedStack,
  cwd: string,
): Promise<string | null> {
  const defaultCmd = FRAMEWORK_DEFAULTS[stack.framework] ?? '';

  // Try to get an LLM suggestion if `claude` CLI is available
  let llmSuggestion: string | null = null;

  let hasClaudeCli = false;
  try {
    execSync('claude --version', { stdio: 'pipe', timeout: 3000 });
    hasClaudeCli = true;
  } catch {
    // claude CLI not available
  }

  if (hasClaudeCli) {
    const s = p.spinner();
    s.start('Detecting how to run your app...');

    try {
      const contextFiles = gatherContext(cwd);
      const prompt = buildPrompt(stack, contextFiles);

      const result = execSync(
        `claude -p ${JSON.stringify(prompt)} --output-format text 2>/dev/null`,
        { timeout: 15_000, encoding: 'utf8', cwd },
      ).trim();

      // Extract just the command (first line, strip markdown)
      llmSuggestion =
        result
          .split('\n')
          .map((l) =>
            l
              .replace(/^```[a-z]*\s*/, '')
              .replace(/```$/, '')
              .trim(),
          )
          .find((l) => l.length > 0 && !l.startsWith('#')) ?? null;

      s.stop(
        llmSuggestion
          ? `Detected run command: ${chalk.cyan(llmSuggestion)}`
          : 'Could not detect run command',
      );
    } catch {
      s.stop('Could not use claude CLI for detection');
    }
  }

  const suggested = llmSuggestion ?? defaultCmd;

  const input = await p.text({
    message: "How do you run your app? (We'll wait for SDK connection after you start it)",
    initialValue: suggested,
    placeholder: defaultCmd || 'e.g. npm start',
  });

  if (p.isCancel(input)) return null;
  return input.trim() || null;
}

function gatherContext(cwd: string): string {
  const files = ['package.json', 'pyproject.toml', 'go.mod', 'Makefile', 'Procfile'];
  const parts: string[] = [];
  for (const f of files) {
    const path = join(cwd, f);
    if (existsSync(path)) {
      try {
        const content = readFileSync(path, 'utf8').slice(0, 1500);
        parts.push(`=== ${f} ===\n${content}`);
      } catch {
        // ignore
      }
    }
  }
  return parts.join('\n\n');
}

function buildPrompt(stack: DetectedStack, context: string): string {
  return `You are helping set up a ${stack.label} project with LaunchDarkly.
Based on the project files below, output ONLY the single shell command to run the app (e.g. "npm start" or "python app.py").
No explanation, no markdown, just the command.

${context || 'No project files found.'}`.trim();
}
