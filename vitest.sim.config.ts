import { defineConfig } from 'vitest/config';

/** Configuration de la simulation longue (npm run simulate), séparée des tests rapides. */
export default defineConfig({ test: { include: ['scripts/**/*.sim.ts'] } });
