import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

const BROWSER_GLOBALS = [
  "window",
  "document",
  "navigator",
  "localStorage",
  "sessionStorage",
  "indexedDB",
  "fetch",
  "XMLHttpRequest",
  "WebSocket",
  "Worker",
  "setTimeout",
  "setInterval",
  "requestAnimationFrame",
  "performance",
  "location",
  "crypto",
  "Intl",
  "process",
  "queueMicrotask",
  "structuredClone",
].map((name) => ({ name, message: "The headless engine must not touch DOM, timers, storage, network or ambient host state." }));

const FORBIDDEN_ENGINE_IMPORTS = [
  { group: ["react", "react/*", "react-dom", "react-dom/*"], message: "Engine code must not import React." },
  { group: ["@branchlab/opsarena", "@branchlab/talktrack", "**/apps/**"], message: "Engine code must not import seat apps." },
  { group: ["**/ui", "**/ui/*", "**/browser", "**/browser/*", "**/local", "**/local/*", "**/adapters", "**/adapters/*"], message: "Engine code must not import UI, browser or I/O layers." },
  { group: ["node:*", "fs", "path", "child_process"], message: "Engine code must not import Node I/O." },
];

export default tseslint.config(
  { ignores: ["dist/**", "dist-shell/**", "dist-hosted/**", "node_modules/**", "coverage/**", "playwright-report/**", "test-results/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      "@typescript-eslint/ban-ts-comment": "error",
      "@typescript-eslint/no-explicit-any": "error",
      "no-empty": ["error", { allowEmptyCatch: false }],
      "no-restricted-syntax": [
        "error",
        { selector: "MemberExpression[object.name='Math'][property.name='random']", message: "Ambient randomness is forbidden." },
      ],
    },
  },
  {
    files: ["packages/branchlab-core/src/{engine,contracts,content,cloud}/**/*.ts"],
    rules: {
      "no-restricted-imports": ["error", { patterns: FORBIDDEN_ENGINE_IMPORTS }],
      "no-restricted-globals": ["error", ...BROWSER_GLOBALS],
      "no-restricted-syntax": [
        "error",
        { selector: "MemberExpression[object.name='Math'][property.name='random']", message: "Ambient randomness is forbidden." },
        { selector: "MemberExpression[object.name='Date'][property.name='now']", message: "Host clocks are forbidden in the engine." },
        { selector: "NewExpression[callee.name='Date']", message: "Host clocks are forbidden in the engine." },
        { selector: "MemberExpression[property.name=/^(toLocale.*|localeCompare)$/]", message: "Locale-dependent formatting and collation are forbidden in the engine." },
      ],
    },
  },
  {
    files: ["apps/**/src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [{ group: ["@branchlab/core/src/*", "**/packages/**", "@branchlab/opsarena", "@branchlab/talktrack"], message: "Seat apps import only explicit @branchlab/core subpaths and never each other." }] },
      ],
    },
  },
);
