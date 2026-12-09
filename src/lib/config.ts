/**
 * Your Datadog settings. They start empty; fill them in for your own org. See README → "Put it in Datadog".
 *
 * Laptop (`npx vite`): leave all three empty. Entries are saved to `data/entries.json` and
 * "Fill with Bits" runs through the local Claude Code CLI (`claude -p`) with your Claude login.
 *
 * Datadog:
 * - DATASTORE_ID: a Datastore with primary key `id` (Actions → Datastores).
 * - BITS_AGENT_ID: a Bits agent (Actions → Agents) with the HTTP request tool. Fills entries from links.
 * - ANTHROPIC_CONNECTION_ID (optional): an HTTP connection sending `x-api-key` to api.anthropic.com.
 *   Bits can't read images, so screenshots are read with this; without it, screenshots are still saved
 *   with the entry but you fill the details in yourself.
 */
export const DATASTORE_ID = '';
export const BITS_AGENT_ID = '';
export const ANTHROPIC_CONNECTION_ID = '';
