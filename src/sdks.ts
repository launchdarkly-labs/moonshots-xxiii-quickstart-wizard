import type { Framework } from './detect.js';

export interface SdkDefinition {
  framework: Framework;
  /** Display name */
  label: string;
  /** npm/pip/go package name */
  packageName: string;
  /** Whether this is a client-side SDK (needs clientSideID vs sdkKey) */
  clientSide: boolean;
  /** Environment variable name for the key */
  envVar: string;
  /** Installation instructions per package manager */
  install: Record<string, string>;
  /** Code snippet to inject at the top of the entry point file */
  initSnippet(sdkKeyValue: string, envVar: string): string;
  /** Example flag evaluation snippet (for display only) */
  evalSnippet(flagKey: string): string;
}

const sdks: Record<Framework, SdkDefinition | null> = {
  react: {
    framework: 'react',
    label: 'React (client-side)',
    packageName: '@launchdarkly/react-client-sdk',
    clientSide: true,
    envVar: 'REACT_APP_LD_CLIENT_SIDE_ID',
    install: {
      npm: 'npm install @launchdarkly/react-client-sdk',
      yarn: 'yarn add @launchdarkly/react-client-sdk',
      pnpm: 'pnpm add @launchdarkly/react-client-sdk',
    },
    initSnippet(sdkKeyValue, envVar) {
      return `import { LDProvider } from '@launchdarkly/react-client-sdk';

// Wrap your root component with LDProvider.
// Your client-side ID is stored in the ${envVar} environment variable.
//
// Example (in src/index.tsx or src/main.tsx):
//
//   root.render(
//     <LDProvider clientSideID={process.env.${envVar}}>
//       <App />
//     </LDProvider>
//   );
//
// Client-side ID: ${sdkKeyValue}
`;
    },
    evalSnippet(flagKey) {
      return `import { useFlags } from '@launchdarkly/react-client-sdk';

function MyComponent() {
  const { ${toCamel(flagKey)} } = useFlags();
  return <div>{${toCamel(flagKey)} ? 'Flag is on' : 'Flag is off'}</div>;
}`;
    },
  },

  nextjs: {
    framework: 'nextjs',
    label: 'Next.js (server-side)',
    packageName: '@launchdarkly/node-server-sdk',
    clientSide: false,
    envVar: 'LD_SDK_KEY',
    install: {
      npm: 'npm install @launchdarkly/node-server-sdk',
      yarn: 'yarn add @launchdarkly/node-server-sdk',
      pnpm: 'pnpm add @launchdarkly/node-server-sdk',
    },
    initSnippet(_sdkKeyValue, envVar) {
      return `import * as LaunchDarkly from '@launchdarkly/node-server-sdk';

// Initialize the LaunchDarkly client once at module scope.
// The SDK key is read from the ${envVar} environment variable.
let ldClient: LaunchDarkly.LDClient | undefined;

export async function getLDClient(): Promise<LaunchDarkly.LDClient> {
  if (!ldClient) {
    ldClient = LaunchDarkly.init(process.env.${envVar}!);
    await ldClient.waitForInitialization();
  }
  return ldClient;
}
`;
    },
    evalSnippet(flagKey) {
      return `const client = await getLDClient();
const value = await client.variation('${flagKey}', { key: 'user-123' }, false);
console.log('Flag value:', value);`;
    },
  },

  node: {
    framework: 'node',
    label: 'Node.js (server-side)',
    packageName: '@launchdarkly/node-server-sdk',
    clientSide: false,
    envVar: 'LD_SDK_KEY',
    install: {
      npm: 'npm install @launchdarkly/node-server-sdk',
      yarn: 'yarn add @launchdarkly/node-server-sdk',
      pnpm: 'pnpm add @launchdarkly/node-server-sdk',
    },
    initSnippet(_sdkKeyValue, envVar) {
      return `import * as LaunchDarkly from '@launchdarkly/node-server-sdk';

const ldClient = LaunchDarkly.init(process.env.${envVar}!);
await ldClient.waitForInitialization();
`;
    },
    evalSnippet(flagKey) {
      return `const value = await ldClient.variation('${flagKey}', { key: 'user-123' }, false);
console.log('Flag value:', value);`;
    },
  },

  python: {
    framework: 'python',
    label: 'Python (server-side)',
    packageName: 'launchdarkly-server-sdk',
    clientSide: false,
    envVar: 'LD_SDK_KEY',
    install: {
      pip: 'pip install launchdarkly-server-sdk',
      poetry: 'poetry add launchdarkly-server-sdk',
    },
    initSnippet(_sdkKeyValue, envVar) {
      return `import os
import ldclient
from ldclient.config import Config

ldclient.set_config(Config(os.environ.get("${envVar}")))
ld_client = ldclient.get()

if not ld_client.is_initialized():
    raise RuntimeError("LaunchDarkly client failed to initialize")
`;
    },
    evalSnippet(flagKey) {
      return `value = ld_client.variation("${flagKey}", {"key": "user-123"}, False)
print(f"Flag value: {value}")`;
    },
  },

  go: {
    framework: 'go',
    label: 'Go (server-side)',
    packageName: 'github.com/launchdarkly/go-server-sdk/v7',
    clientSide: false,
    envVar: 'LD_SDK_KEY',
    install: {
      go: 'go get github.com/launchdarkly/go-server-sdk/v7',
    },
    initSnippet(_sdkKeyValue, envVar) {
      return `import (
	"os"
	"time"

	ld "github.com/launchdarkly/go-server-sdk/v7"
)

// Initialize LaunchDarkly client
ldClient, err := ld.MakeClient(os.Getenv("${envVar}"), 5*time.Second)
if err != nil {
	panic(err)
}
defer ldClient.Close()
`;
    },
    evalSnippet(flagKey) {
      return `value, _ := ldClient.BoolVariation("${flagKey}", ld.NewEvalXContext("user-123", nil), false)
fmt.Println("Flag value:", value)`;
    },
  },

  java: {
    framework: 'java',
    label: 'Java (server-side)',
    packageName: 'com.launchdarkly:launchdarkly-java-server-sdk',
    clientSide: false,
    envVar: 'LD_SDK_KEY',
    install: {
      maven:
        '<!-- Add to pom.xml -->\n<dependency>\n  <groupId>com.launchdarkly</groupId>\n  <artifactId>launchdarkly-java-server-sdk</artifactId>\n  <version>7.3.0</version>\n</dependency>',
      gradle: 'implementation "com.launchdarkly:launchdarkly-java-server-sdk:7.3.0"',
    },
    initSnippet(_sdkKeyValue, envVar) {
      return `import com.launchdarkly.sdk.*;
import com.launchdarkly.sdk.server.*;

LDConfig config = new LDConfig.Builder().build();
LDClient ldClient = new LDClient(System.getenv("${envVar}"), config);
`;
    },
    evalSnippet(flagKey) {
      return `LDContext context = LDContext.builder("user-123").build();
boolean value = ldClient.boolVariation("${flagKey}", context, false);
System.out.println("Flag value: " + value);`;
    },
  },

  unknown: null,
};

export function getSdk(framework: Framework): SdkDefinition | null {
  return sdks[framework] ?? null;
}

export function getAllSdks(): SdkDefinition[] {
  return Object.values(sdks).filter((s): s is SdkDefinition => s !== null);
}

function toCamel(key: string): string {
  return key.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
}
