export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        const origin = new URL(env.ORIGIN_URL);
        origin.pathname = url.pathname;
        origin.search = url.search;
        const headers = new Headers(request.headers);
        headers.set('X-Island-Origin', env.ORIGIN_SECRET);
        headers.set('X-Forwarded-Host', url.host);
        headers.set('X-Forwarded-Proto', 'https');
        headers.delete('Host');
        try {
            // Return the original response so WebSocket upgrades retain their socket.
            return await fetch(new Request(origin, {
                method: request.method,
                headers,
                body: ['GET', 'HEAD'].includes(request.method) ? undefined : request.body,
                redirect: 'manual',
            }));
        } catch {
            return new Response('Island Survival is temporarily unavailable.', {
                status: 502, headers: { 'Cache-Control': 'no-store' },
            });
        }
    },
};
