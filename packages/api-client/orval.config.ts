import { defineConfig } from 'orval';

export default defineConfig({
  catalog: {
    input: './openapi/v1.json',
    output: {
      target: './src/catalog.ts',
      client: 'fetch',
    },
  },
});
