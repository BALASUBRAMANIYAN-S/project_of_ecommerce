// Cloudflare Pages Function: forwards every /api/... request to the API server (Render).
// The browser only ever talks to the Pages domain, so the sign-in cookie is a normal
// first-party cookie and no CORS setup is needed.
// Set API_ORIGIN in Cloudflare Pages > Settings > Variables, e.g. https://shopnest-api.onrender.com

export async function onRequest({ request, env }) {
  const origin = (env.API_ORIGIN || '').replace(/\/+$/, '');
  // https in production; http://localhost only for testing on your own computer
  if (!/^https:\/\//.test(origin) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
    return Response.json({ message: 'The store is not connected to its server yet (API_ORIGIN is not set)' }, { status: 503 });
  }

  const url = new URL(request.url);
  const headers = new Headers(request.headers);
  headers.delete('host');
  // the real visitor address, so the server's rate limits work per visitor
  headers.set('x-forwarded-for', request.headers.get('cf-connecting-ip') || '');
  headers.set('x-forwarded-proto', 'https');
  headers.set('x-forwarded-host', url.host);

  const hasBody = !['GET', 'HEAD'].includes(request.method);
  try {
    const response = await fetch(origin + url.pathname + url.search, {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      redirect: 'manual',
      duplex: 'half', // needed to stream a request body
    });
    return new Response(response.body, response);
  } catch {
    return Response.json({ message: 'The store server is not reachable. Please try again in a minute' }, { status: 502 });
  }
}
