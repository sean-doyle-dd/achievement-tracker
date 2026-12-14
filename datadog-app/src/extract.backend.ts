/**
 * Datadog "Fill with Bits": a Bits agent (BITS_AGENT_ID) opens the link with its HTTP tool and
 * returns the entry as JSON. Bits agents only take text, so screenshots aren't read here; they are
 * still saved with the entry and you fill the details in yourself.
 *
 * Reading screenshots needs an HTTP connection to Claude. Datadog rejects an upload whose code calls
 * the HTTP action with an empty connection ID, so that path is only added once the connection exists
 * (see README → "Screenshots").
 */
import { customAgentExecute } from '@datadog/action-catalog/dd/customagent';

import { BITS_AGENT_ID } from './lib/config';
import { normalize } from './lib/entry';
import { buildPrompt, type ExtractInput, SCHEMA } from './lib/extractRequest';

const today = () => new Date().toISOString().slice(0, 10);

/** Bits returns its structured answer in finalResponse: an object, or a JSON string (sometimes fenced). */
function parseFinal(v: unknown): Record<string, unknown> {
    if (v && typeof v === 'object') return v as Record<string, unknown>;
    const s = String(v ?? '').trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
    const m = s.match(/\{[\s\S]*\}/);
    if (!m) throw new Error('Bits did not return an entry.');
    return JSON.parse(m[0]);
}

export async function extractEntry(input: ExtractInput) {
    if (input.url && !/^https:\/\//i.test(input.url)) throw new Error('Links must start with https://');
    const text = typeof input.text === 'string' ? input.text.trim() : '';
    if (!input.url && !text) throw new Error("Bits can't read screenshots yet. Add the details yourself; the screenshot is kept.");
    if (!BITS_AGENT_ID) throw new Error('Fill with Bits is not set up yet (BITS_AGENT_ID). Add the details yourself.');
    const res = await customAgentExecute({
        inputs: {
            customAgentId: BITS_AGENT_ID,
            userPrompt: `${buildPrompt({ url: input.url, text, purpose: input.purpose === 'impact' ? 'impact' : undefined }, today())}\n${text
                ? "Use the pasted text; don't open the link."
                : 'Open the link with your HTTP tool and read the page before answering.'} Reply with only the JSON object.`,
            outputSchema: SCHEMA,
        },
    });
    if (res.status === 'error') throw new Error(res.errorMessage || 'Bits could not read that link.');
    return normalize({ ...parseFinal(res.finalResponse), link: input.url ?? '' });
}
