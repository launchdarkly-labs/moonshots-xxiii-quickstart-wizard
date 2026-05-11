import { runWizard } from './src/index.js';

runWizard(process.cwd()).catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`\nFatal error: ${message}`);
  process.exit(1);
});
