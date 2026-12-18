// Prints the PULSE version and commit the playground is installed against.
import { readFileSync } from 'node:fs';
const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'));
const entry = lock.packages?.['node_modules/pulse-npc'];
const { PULSE_VERSION } = await import('pulse-npc');
console.log(`pulse-npc ${PULSE_VERSION} (package ${entry?.version}) at commit ${entry?.resolved?.split('#')[1] ?? 'unknown'}`);
