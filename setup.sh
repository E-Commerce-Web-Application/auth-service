#!/bin/bash

npm init -y

if [ -d "app" ]; then
    echo "App folder already exists"
else
    echo "Creating app folder"
    mkdir app
    echo "App folder created"
    cd app
    touch index.ts
    mkdir controllers
    mkdir routes
    mkdir models
    cd ..
fi

npm install express
npm install -D typescript @types/node @types/express @tsconfig/node22
npm install jiti


echo "Creating tsconfig.json file"
npx tsc --init
cat <<EOF > tsconfig.json
{
  "extends": "@tsconfig/node22/tsconfig.json",
  "compilerOptions": {
    "outDir": "./dist",
    "rootDir": "./"
  },
  "include": ["**/*.ts"],
  "exclude": ["dist"]
}
EOF

npm i -D tsx
npm i -D prettier
npm i -D eslint typescript-eslint @eslint/js eslint-plugin-perfectionist

touch eslint.config.ts
cat <<EOF > eslint.config.ts
// @ts-check

import eslint from "@eslint/js";
import tseslint from "typescript-eslint";
import perfectionist from "eslint-plugin-perfectionist";
import vitest from "@vitest/eslint-plugin";

export default tseslint.config(
  {
    ignores: ["**/*.js"],
  },
  eslint.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  perfectionist.configs["recommended-natural"],
  {
    files: ["**/*.test.ts", "**/*.spec.ts"],
    plugins: {
      vitest,
    },
    rules: {
      ...vitest.configs.recommended.rules,
      "@typescript-eslint/unbound-method": "off",
    },
  },
);
EOF

touch tsconfig.build.json
cat <<EOF > tsconfig.build.json
{
  "extends": "./tsconfig.json",
  "exclude": ["**/*.test.ts", "**/*.spec.ts"]
}
EOF

touch .gitignore
cat <<EOF > .gitignore
# Environment variables
.env
.env.*
!.env.example

# Dependencies
/node_modules

# TypeScript build output
/dist

# OS generated files
.DS_Store

# Test coverage
/coverage
EOF

echo "Creating CI pipeline"
mkdir -p .github/workflows
touch .github/workflows/ci.yml
cat <<EOF > .github/workflows/ci.yml
name: CI

on:
  push:
    branches:
      - main

jobs:
  quality-checks:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout code
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4

      - name: Install dependencies
        run: npm ci

      - name: Run TypeScript type checking
        run: npm run type-check

      - name: Run ESLint and fix
        run: npm run lint:fix

      - name: Format with Prettier
        run: npm run format

      - name: Check for remaining ESLint errors
        run: npm run lint

      - name: Check for remaining formatting issues
        run: npm run format:check
EOF

touch .env.example
cat <<EOF > .env.example
PORT=PORT
DB_URL=URL
SECRET=SECRET
EOF

cp .env.example .env

echo "Project setup successfull"