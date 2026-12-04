{
  "name": "@app/__NAME__",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "dev": "tsx watch src/main.ts",
    "start": "node dist/main.js",
    "test": "vitest run"
  },
  "dependencies": { "@app/contracts": "workspace:*", "@app/service-kit": "workspace:*", "zod": "^4.6.7" },
  "devDependencies": { "@types/node": "^26.6.11", "tsx": "^4.23.15", "typescript": "^7.0.2", "vitest": "^5.1.2" }
}
