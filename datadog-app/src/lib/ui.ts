import { MAX_IMAGE_CHARS } from './entry';

export const today = () => new Date().toISOString().slice(0, 10);
export const fmtDay = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
export const fmtMonth = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
export const safeLink = (u?: string) => (u && /^https:\/\//i.test(u) ? u : '');

/** Shrink a screenshot to a JPEG data URL small enough to fit in one Datadog Datastore row (100 KB). */
export async function compressImage(file: File): Promise<string> {
    const bmp = await createImageBitmap(file);
    for (const [maxW, q] of [[1200, 0.72], [1000, 0.65], [850, 0.6], [700, 0.55], [560, 0.5], [440, 0.45]] as const) {
        const scale = Math.min(1, maxW / bmp.width);
        const c = document.createElement('canvas');
        c.width = Math.round(bmp.width * scale);
        c.height = Math.round(bmp.height * scale);
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = '#fff'; // transparent PNGs would turn black as JPEG
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(bmp, 0, 0, c.width, c.height);
        const url = c.toDataURL('image/jpeg', q);
        if (url.length <= MAX_IMAGE_CHARS) return url;
    }
    throw new Error('That screenshot is too large to keep.');
}
export const firstImage = (files: FileList | File[] | null | undefined) => [...(files ?? [])].find((x) => x.type.startsWith('image/'));

export function download(name: string, text: string, type: string) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Backend errors arrive as "Execution failed: Error: <message>\n    at …"; keep just the message. */
export const errText = (e: unknown, fallback: string) =>
    (e instanceof Error ? e.message : String(e ?? '')).replace(/^(Execution failed:\s*)?(Error:\s*)?/, '').split(/\n\s*at\s/)[0].trim() || fallback;

/** A write refused by Datastore permissions: this viewer (e.g. a manager) can read but not edit. */
export const isPermissionError = (e: unknown) => /forbidden|permission|not authori[sz]ed|\b403\b|access denied/i.test(errText(e, ''));

/** Split a paste into a link (first https URL) and the rest of the text. */
export function splitPaste(raw: string): { url: string; text: string } {
    const s = raw.trim();
    const m = s.match(/https:\/\/[^\s<>"')\]]+/i);
    const url = m ? m[0].replace(/[.,;:]+$/, '') : '';
    const text = url ? s.replace(m![0], '').trim() : s;
    return { url, text };
}
