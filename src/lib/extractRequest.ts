import { CATEGORIES } from './entry';

/**
 * The Claude request for "Fill with Claude", shared by the laptop dev server
 * (Anthropic SDK) and the Datadog backend function (HTTP action) so both behave the same.
 */
export type ExtractInput = { url?: string; image?: { mediaType: string; base64: string } };

export const SCHEMA = {
    type: 'object',
    properties: {
        category: { type: 'string', enum: Object.keys(CATEGORIES) },
        title: { type: 'string' },
        date: { type: 'string', description: 'YYYY-MM-DD, or empty if not shown' },
        source: { type: 'string' },
        notes: { type: 'string' },
    },
    required: ['category', 'title', 'date', 'source', 'notes'],
    additionalProperties: false,
};

export function buildPrompt(input: ExtractInput, today: string) {
    return `You help someone at Datadog log their work achievements. Today is ${today}.
Extract one achievement from the ${input.image && input.url ? 'screenshot and link below; they describe the same achievement, so use both' : input.image ? 'screenshot below' : 'link below'}.
Categories: bol = Datadog's internal Bits of Learning courses, paths or badges; learning = certifications or Learning Center / external courses; ticket = a support ticket win; knowledge = docs, KB articles, talks, mentoring; project = tools, apps or automation the engineer built themselves, and feature requests they drove; kudos = praise or thanks from colleagues; csat = a customer satisfaction rating or customer feedback on a support ticket.
title: short (max 80 chars). source: issuer or who it came from. notes: one sentence on what it is.
Leave a field empty rather than guess.${input.url ? `\nLink: ${input.url}` : ''}`;
}

/** Messages API body, used by the Datadog backend function. */
export function buildExtractBody(input: ExtractInput, today: string) {
    const text = buildPrompt(input, today);
    const content: unknown[] = [];
    if (input.image) {
        content.push({ type: 'image', source: { type: 'base64', media_type: input.image.mediaType, data: input.image.base64 } });
    }
    content.push({ type: 'text', text });

    return {
        model: 'claude-opus-5-5',
        max_tokens: 2000,
        output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
        // Web fetch lets Claude open a public link (Credly, Learning Center); internal links still need a screenshot.
        ...(input.url ? { tools: [{ type: 'web_fetch_20260209', name: 'web_fetch', max_uses: 2 }] } : {}),
        fallbacks: 'default',
        messages: [{ role: 'user', content }],
    };
}

export const EXTRACT_BETAS = ['server-side-fallback-2026-07-01'];

/** Pull the JSON answer out of a Messages API response body. */
export function readExtractResponse(body: { stop_reason?: string; content?: { type: string; text?: string }[] }) {
    if (body.stop_reason === 'refusal') throw new Error('Claude declined to read this.');
    const text = (body.content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join('');
    return JSON.parse(text) as Record<string, unknown>;
}
