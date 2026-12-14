#!/usr/bin/env node
/**
 * One-time setup for your own copy of the app, and a guard before every upload.
 *
 *   npm run setup                    give this copy its own app ID (run once after cloning)
 *   npm run setup -- --name "My Wins"   same, and set the app's name
 *   node scripts/setup.mjs --check   used by `npm run upload`; stops if setup isn't done
 *
 * Why: the `id` in datadog-app.config.json is the app's identity in an org. Two people uploading the
 * same id to the same org would overwrite each other's app, so every copy needs its own.
 */
import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const PLACEHOLDER = '00000000-0000-0000-0000-000000000000';
const appFile = new URL('../datadog-app.config.json', import.meta.url);
const configFile = new URL('../src/lib/config.ts', import.meta.url);
const app = JSON.parse(readFileSync(appFile, 'utf8'));
const args = process.argv.slice(2);

if (args.includes('--check')) {
    const problems = [];
    if (!app.id || app.id === PLACEHOLDER) problems.push('This copy has no app ID yet. Run `npm run setup` first.');
    const ds = readFileSync(configFile, 'utf8').match(/DATASTORE_ID\s*=\s*'([^']*)'/)?.[1];
    if (!ds) problems.push('DATASTORE_ID in src/lib/config.ts is empty. Create a Datastore (README, "Put it in Datadog", step 1) and paste its UUID.');
    if (problems.length) {
        console.error(`\nNot uploading:\n- ${problems.join('\n- ')}\n`);
        process.exit(1);
    }
    process.exit(0);
}

const nameAt = args.indexOf('--name');
if (nameAt >= 0 && args[nameAt + 1]) app.name = args[nameAt + 1];
if (!app.id || app.id === PLACEHOLDER) {
    app.id = randomUUID();
    console.log(`Gave this copy its own app ID: ${app.id}`);
} else {
    console.log(`This copy already has an app ID (${app.id}); keeping it so uploads update the same app.`);
}
writeFileSync(appFile, JSON.stringify(app, null, 2) + '\n');
console.log(`App name: ${app.name}\n\nNext: create your Datastore and set DATASTORE_ID in src/lib/config.ts (README, "Put it in Datadog").`);
