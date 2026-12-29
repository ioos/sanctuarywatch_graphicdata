/**
 * Playground downloads WordPress and the SVG Support plugin when it builds a
 * test site. This tries again when that fails: a connection that is refused
 * for a moment would otherwise stop all the tests of a job on GitHub.
 *
 * It has to be done to `fetch` itself, and before Playground is imported.
 * Playground remembers the answer to a request, also a failed one, so building
 * the site again wouldn't help. And it would keep an error page, or half a
 * file, as if it were WordPress.
 */

const PAUSES = [5_000, 15_000, 45_000];
const TIME_LIMIT = 180_000;

export function withRetries(fetch: typeof globalThis.fetch, pauses = PAUSES): typeof globalThis.fetch {
    return async (input, init) => {
        const { href, hostname } = new URL(input instanceof Request ? input.url : input);
        // WordPress itself comes from downloads.w.org.
        if (!/(^|\.)(wordpress|w)\.org$/.test(hostname)) return fetch(input, init);
        for (let attempt = 0; ; attempt++) {
            let problem: unknown;
            try {
                const response = await fetch(input, { signal: AbortSignal.timeout(TIME_LIMIT), ...init });
                // The whole file, as the connection can also break halfway.
                const body = await response.arrayBuffer();
                if (response.ok) {
                    const headers = new Headers(response.headers);
                    headers.delete('content-encoding'); // It has been unpacked.
                    headers.set('content-length', String(body.byteLength));
                    return new Response(body, { status: response.status, headers });
                }
                problem = new Error(`HTTP ${response.status}`);
            } catch (error) {
                problem = error;
            }
            const reason = [problem, (problem as Error).cause].map((error) => (error as any)?.code ?? (error as Error)?.message).filter(Boolean).join(', ');
            if (attempt === pauses.length) throw new Error(`Could not download ${href}: ${reason}`, { cause: problem });
            console.log(`Could not download ${href}: ${reason}. Trying again in ${pauses[attempt] / 1000} s.`);
            await new Promise((resolve) => setTimeout(resolve, pauses[attempt]));
        }
    };
}

globalThis.fetch = withRetries(globalThis.fetch);
