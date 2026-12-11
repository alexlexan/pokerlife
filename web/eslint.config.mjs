import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/**
 * Feature-Sliced Design (src/shared → entities → features → widgets → app). A layer imports only layers below it;
 * a slice is reached through its public API (`@/entities/post`, never `@/entities/post/ui/...`); slices of one
 * layer don't import each other. Code not yet moved (src/components, src/hooks, src/lib) is the legacy shared
 * layer: new layers may use it, it is migrated domain by domain.
 */
const FSD_LAYERS = ["shared", "entities", "features", "widgets"];
const SLICED = ["entities", "features", "widgets"];

const deepImport = (layer) => ({
  group: [`@/${layer}/*/**`],
  message: `Import a ${layer.replace(/s$/, "")} through its public API: "@/${layer}/<slice>".`,
});
const upward = (layer) => ({
  group: [`@/${layer}`, `@/${layer}/**`],
  message: `FSD: a lower layer must not import from ${layer}.`,
});
const sameLayer = (layer) => ({
  group: [`@/${layer}/**`],
  message: `FSD: slices of ${layer} don't import each other (use relative paths inside a slice).`,
});

/** What each layer may not import. */
const layerRules = (layer) => {
  const above = FSD_LAYERS.slice(FSD_LAYERS.indexOf(layer) + 1);
  const below = SLICED.filter((l) => FSD_LAYERS.indexOf(l) < FSD_LAYERS.indexOf(layer));
  return [
    ...above.map(upward),
    ...(SLICED.includes(layer) ? [sameLayer(layer)] : []),
    ...below.map(deepImport),
    { group: ["@/app/**"], message: "FSD: nothing imports from the app (routing) layer." },
  ];
};

const fsdLayerConfigs = FSD_LAYERS.map((layer) => ({
  files: [`src/${layer}/**/*.{ts,tsx}`],
  rules: { "no-restricted-imports": ["error", { patterns: layerRules(layer) }] },
}));

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),

  ...fsdLayerConfigs,
  // The app (routing) layer and legacy code reach slices only through their public API.
  {
    files: ["src/app/**/*.{ts,tsx}", "src/components/**/*.{ts,tsx}", "src/hooks/**/*.{ts,tsx}", "src/lib/**/*.{ts,tsx}"],
    rules: { "no-restricted-imports": ["error", { patterns: SLICED.map(deepImport) }] },
  },

  // Code style of the FSD layers (legacy code adopts it as it moves in).
  {
    files: FSD_LAYERS.map((layer) => `src/${layer}/**/*.{ts,tsx}`),
    rules: {
      // const Card = ({ … }: CardProps) => …
      "react/function-component-definition": [
        "error",
        { namedComponents: "arrow-function", unnamedComponents: "arrow-function" },
      ],
      "prefer-arrow-callback": "error",
      "func-style": ["error", "expression"],
      // Types, not interfaces: one way to declare a shape.
      "@typescript-eslint/consistent-type-definitions": ["error", "type"],
      // Props get a named type above the component, not an inline literal in the signature.
      "no-restricted-syntax": [
        "error",
        {
          selector: ":matches(ArrowFunctionExpression, FunctionDeclaration, FunctionExpression) > ObjectPattern > TSTypeAnnotation > TSTypeLiteral",
          message: "Name the props type (type XxxProps = { … }) instead of an inline type literal.",
        },
      ],
    },
  },
  {
    files: FSD_LAYERS.map((layer) => `src/${layer}/**/*.tsx`),
    ignores: ["**/*.test.tsx"],
    rules: {
      // A component file that outgrows this splits into smaller components / hooks.
      "max-lines": ["warn", { max: 200, skipBlankLines: true, skipComments: true }],
    },
  },
]);

export default eslintConfig;
