const expoConfig = require("eslint-config-expo/flat");
const checkFile = require("eslint-plugin-check-file");
const jsdoc = require("eslint-plugin-jsdoc");
const { defineConfig } = require("eslint/config");
const eslintConfigPrettier = require("eslint-config-prettier");
const tseslint = require("typescript-eslint");

module.exports = defineConfig([
  expoConfig,
  ...tseslint.configs.recommendedTypeChecked,
  eslintConfigPrettier,
  {
    ignores: [
      "dist/**",
      "node_modules/**",
      ".tools/**",
      ".tmp/**",
      "scripts/**/*.cjs",
      "tests/**/*.cjs",
      ".expo/**",
      "expo-env.d.ts",
      "src/lib/database.types.ts",
      "nativewind-env.d.ts",
      "babel.config.js",
      "jest.setup.js",
      "metro.config.js",
      "tailwind.config.js",
      "eslint.config.js",
      "**/*.md",
    ],
  },
  {
    files: ["**/*.{ts,tsx}"],
    plugins: {
      jsdoc,
      "check-file": checkFile,
    },
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: __dirname,
      },
    },
    rules: {
      "@typescript-eslint/consistent-type-imports": [
        "error",
        {
          prefer: "type-imports",
          fixStyle: "separate-type-imports",
        },
      ],
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-floating-promises": [
        "error",
        { ignoreVoid: false },
      ],
      "@typescript-eslint/naming-convention": [
        "error",
        {
          selector: "default",
          format: ["camelCase"],
          leadingUnderscore: "allow",
        },
        {
          selector: "variable",
          format: ["camelCase", "UPPER_CASE", "PascalCase"],
          leadingUnderscore: "allow",
        },
        {
          selector: "function",
          format: ["camelCase", "PascalCase"],
        },
        {
          selector: "parameter",
          format: ["camelCase"],
          leadingUnderscore: "allow",
        },
        {
          selector: "typeLike",
          format: ["PascalCase"],
        },
        {
          selector: "enumMember",
          format: ["UPPER_CASE"],
        },
        {
          selector: "import",
          format: ["camelCase", "PascalCase"],
        },
        {
          selector: "objectLiteralProperty",
          format: null,
        },
        {
          selector: "typeProperty",
          format: null,
        },
      ],
      "jsdoc/require-jsdoc": [
        "error",
        {
          require: {
            FunctionDeclaration: true,
            ClassDeclaration: true,
            MethodDefinition: true,
          },
          contexts: ["TSInterfaceDeclaration", "TSTypeAliasDeclaration"],
        },
      ],
      "check-file/filename-naming-convention": [
        "error",
        {
          "src/**/*.{ts,tsx}": "KEBAB_CASE",
          "tests/**/*.{ts,tsx}": "KEBAB_CASE",
          "app/**/*.{ts,tsx}": "KEBAB_CASE",
        },
        { ignoreMiddleExtensions: true },
      ],
      "check-file/folder-naming-convention": [
        "error",
        {
          "src/**/": "KEBAB_CASE",
          "tests/**/": "KEBAB_CASE",
          "app/**/": "KEBAB_CASE",
        },
        {
          ignoreWords: [
            "[code]",
            "[studyId]",
            "[sessionId]",
            "[disciplineId]",
            "(app)",
            "(public)",
          ],
        },
      ],
    },
  },
  {
    files: ["app/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "(^|/)src/lib/supabase$",
              message:
                "Screens use feature hooks. Import Supabase only from src/features/*/api.ts.",
            },
          ],
        },
      ],
    },
  },
  {
    // Expo Router: _layout, dynamic [param], and (group) segments are not kebab-case.
    files: [
      "app/**/_layout.{ts,tsx}",
      "app/**/[[]*[]].{ts,tsx}",
      "app/**/(*)/**/*.{ts,tsx}",
    ],
    rules: {
      "check-file/filename-naming-convention": "off",
    },
  },
]);
