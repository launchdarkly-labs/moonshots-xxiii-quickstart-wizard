import * as p from '@clack/prompts';
import chalk from 'chalk';
import { type LDApiClient, type LDEnvironment, type LDProject } from '../api.js';

export interface ProjectResult {
  project: LDProject;
  environment: LDEnvironment;
  sdkKey: string;
}

function toKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
}

export async function selectProjectStep(api: LDApiClient): Promise<ProjectResult> {
  // --- Project selection ---
  const s = p.spinner();
  s.start('Loading projects...');
  let projects: LDProject[];
  try {
    projects = await api.listProjects();
    s.stop(`Found ${projects.length} project${projects.length !== 1 ? 's' : ''}`);
  } catch (err) {
    s.stop('Failed to load projects');
    throw err;
  }

  const CREATE_NEW = '__new__';

  const projectChoice = await p.select<string>({
    message: 'Select a project:',
    options: [
      ...projects.map((pr) => ({
        value: pr.key,
        label: pr.name,
        hint: pr.key,
      })),
      { value: CREATE_NEW, label: chalk.green('+ Create new project') },
    ],
  });

  if (p.isCancel(projectChoice)) {
    p.cancel('Setup cancelled.');
    process.exit(0);
  }

  let project: LDProject;

  if (projectChoice === CREATE_NEW) {
    const projectName = await p.text({
      message: 'Project name:',
      placeholder: 'My Project',
      validate: (v) => (v.trim().length === 0 ? 'Name is required' : undefined),
    });
    if (p.isCancel(projectName)) {
      p.cancel('Setup cancelled.');
      process.exit(0);
    }

    const suggestedKey = toKey(projectName);
    const projectKey = await p.text({
      message: 'Project key:',
      initialValue: suggestedKey,
      placeholder: suggestedKey,
      validate: (v) => {
        if (v.trim().length === 0) return 'Key is required';
        if (!/^[a-z0-9][a-z0-9-]*$/.test(v))
          return 'Key must be lowercase alphanumeric with hyphens';
      },
    });
    if (p.isCancel(projectKey)) {
      p.cancel('Setup cancelled.');
      process.exit(0);
    }

    const cs = p.spinner();
    cs.start('Creating project...');
    project = await api.createProject(projectName.trim(), projectKey.trim());
    cs.stop(`Created project ${chalk.bold(project.name)}`);
  } else {
    const found = projects.find((pr) => pr.key === projectChoice);
    if (!found) throw new Error(`Project not found: ${projectChoice}`);
    project = found;
    p.log.success(`Selected project: ${chalk.bold(project.name)}`);
  }

  // --- Environment selection ---
  const es = p.spinner();
  es.start('Loading environments...');
  let environments: LDEnvironment[];
  try {
    environments = await api.listEnvironments(project.key);
    es.stop(`Found ${environments.length} environment${environments.length !== 1 ? 's' : ''}`);
  } catch (err) {
    es.stop('Failed to load environments');
    throw err;
  }

  const envChoice = await p.select<string>({
    message: 'Select an environment:',
    options: [
      ...environments.map((env) => ({
        value: env.key,
        label: env.name,
        hint: env.key,
      })),
      { value: CREATE_NEW, label: chalk.green('+ Create new environment') },
    ],
  });

  if (p.isCancel(envChoice)) {
    p.cancel('Setup cancelled.');
    process.exit(0);
  }

  let environment: LDEnvironment;

  if (envChoice === CREATE_NEW) {
    const envName = await p.text({
      message: 'Environment name:',
      placeholder: 'Development',
      validate: (v) => (v.trim().length === 0 ? 'Name is required' : undefined),
    });
    if (p.isCancel(envName)) {
      p.cancel('Setup cancelled.');
      process.exit(0);
    }

    const suggestedEnvKey = toKey(envName);
    const envKey = await p.text({
      message: 'Environment key:',
      initialValue: suggestedEnvKey,
      validate: (v) => {
        if (v.trim().length === 0) return 'Key is required';
        if (!/^[a-z0-9][a-z0-9-]*$/.test(v))
          return 'Key must be lowercase alphanumeric with hyphens';
      },
    });
    if (p.isCancel(envKey)) {
      p.cancel('Setup cancelled.');
      process.exit(0);
    }

    const ces = p.spinner();
    ces.start('Creating environment...');
    environment = await api.createEnvironment(project.key, envName.trim(), envKey.trim());
    ces.stop(`Created environment ${chalk.bold(environment.name)}`);
  } else {
    const foundEnv = environments.find((env) => env.key === envChoice);
    if (!foundEnv) throw new Error(`Environment not found: ${envChoice}`);
    environment = foundEnv;
    p.log.success(`Selected environment: ${chalk.bold(environment.name)}`);
  }

  p.log.info(`SDK key: ${chalk.dim(environment.apiKey)}`);

  return { project, environment, sdkKey: environment.apiKey };
}
