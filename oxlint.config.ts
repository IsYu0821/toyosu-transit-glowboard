import type { DummyRuleMap, OxlintConfig } from "oxlint";

import strict from "./tools/oxlint/strict.ts";

/** The strict rules that React and TanStack Router code cannot meet. */
const FRAMEWORK: DummyRuleMap = {
  // Props, events and DOM nodes are mutable types this project does not own.
  "typescript/prefer-readonly-parameter-types": "off",
  // A route throws the values TanStack Router's redirect() and notFound() return.
  "typescript/only-throw-error": [
    "error",
    {
      allow: [
        { from: "package", name: ["NotFoundError", "Redirect"], package: "@tanstack/router-core" },
      ],
    },
  ],
};

/**
 * Framework edges where the strict rules do not apply: the SSR error wrapper
 * inspects unknown thrown values, and test setup imports CSS-style side effects.
 */
const FILE_OVERRIDES = {
  "eslint.config.js": ["typescript/no-deprecated"],
  "src/lib/error-capture.ts": [
    "anti-slop/no-runtime-typeof",
    "anti-slop/no-unknown-parameters",
    "curly",
    "eqeqeq",
    "no-console",
    "quality/no-unknown-returns",
    "typescript/array-type",
    "typescript/consistent-type-assertions",
    "typescript/no-confusing-void-expression",
    "typescript/no-unnecessary-type-assertion",
    "typescript/no-unsafe-type-assertion",
    "unicorn/numeric-separators-style",
  ],
  "src/router.tsx": ["typescript/explicit-module-boundary-types"],
  "src/routes/__root.tsx": ["unicorn/text-encoding-identifier-case"],
  "src/server.ts": [
    "anti-slop/no-unknown-parameters",
    "curly",
    "import/no-duplicates",
    "import/no-unassigned-import",
    "no-console",
    "require-await",
    "typescript/consistent-type-assertions",
    "typescript/explicit-module-boundary-types",
    "typescript/no-unsafe-type-assertion",
    "typescript/prefer-nullish-coalescing",
  ],
  "src/start.ts": ["anti-slop/no-runtime-typeof", "eqeqeq", "no-console"],
  "src/test/setup.ts": ["import/no-unassigned-import"],
};

function off(rules: ReadonlyArray<string>): DummyRuleMap {
  return Object.fromEntries(rules.map((rule) => [rule, "off"]));
}

export default {
  options: { typeAware: true },
  plugins: strict.plugins,
  jsPlugins: strict.jsPlugins,
  ignorePatterns: [
    "dist/**",
    ".output/**",
    ".nitro/**",
    ".vinxi/**",
    ".oj-cache/**",
    "src/routeTree.gen.ts",
    // Agent tooling folders and the lint setup are not app source.
    ".agent/**",
    ".agents/**",
    ".claude/**",
    ".claude-plugin/**",
    ".codex/**",
    ".continue/**",
    ".cursor/**",
    ".gemini/**",
    ".opencode/**",
    ".pi/**",
    ".roo/**",
    ".windsurf/**",
    ".workspace/**",
    "tools/oxlint/**",
    // Companion apps and editor views are separate packages.
    "expo/**",
    "mobile/**",
    "desktop/**",
  ],
  rules: { ...strict.rules, ...FRAMEWORK },
  overrides: Object.entries(FILE_OVERRIDES).map(([file, rules]) => ({
    files: [file],
    rules: off(rules),
  })),
} satisfies OxlintConfig;
