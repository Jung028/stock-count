// @ts-check
import tseslint from "typescript-eslint";

const noUi = { group: ["**/ui/**"], message: "may not import ui" };
const noInfrastructure = { group: ["**/infrastructure/**"], message: "may not import infrastructure" };
const noApplication = { group: ["**/application/**"], message: "may not import application" };

export default tseslint.config(
  { ignores: ["node_modules", "dist", ".tanstack", "prototype", "design"] },
  tseslint.configs.recommended,
  {
    files: ["src/features/*/domain/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [noUi, noInfrastructure, noApplication] }],
    },
  },
  {
    files: ["src/features/*/application/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [noUi, noInfrastructure] }],
    },
  },
  {
    files: ["src/features/*/infrastructure/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [noUi] }],
    },
  },
  {
    files: ["src/features/*/ui/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [noInfrastructure] }],
    },
  },
);
