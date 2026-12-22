/**
 * Cloudflare Worker für gfd-bw.org
 *
 * - Alle normalen Anfragen werden über Static Assets (`./dist`) ausgeliefert.
 * - `/api/auth` und `/api/callback` stellen den GitHub-OAuth-Flow für Sveltia CMS (`/admin`) bereit.
 *
 * Benötigte Cloudflare-Secrets (Dashboard → Workers → Settings → Variables and Secrets
 * oder via `npx wrangler secret put <NAME>`):
 * - GITHUB_CLIENT_ID
 * - GITHUB_CLIENT_SECRET
 */

interface AssetsBinding {
  fetch(request: Request): Promise<Response>;
}

interface Env {
  ASSETS: AssetsBinding;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
}

const STATE_COOKIE_NAME = 'sveltia_oauth_state';
const DEFAULT_SCOPE = 'repo,user';

function parseCookies(cookieHeader: string | null): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex === -1) continue;
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    if (key) cookies[key] = decodeURIComponent(val);
  }
  return cookies;
}

function buildStateCookie(value: string, isSecure: boolean, maxAgeSeconds: number): string {
  const parts = [
    `${STATE_COOKIE_NAME}=${encodeURIComponent(value)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/api/callback',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isSecure) parts.push('Secure');
  return parts.join('; ');
}

function renderOAuthPopupResponse(
  status: 'success' | 'error',
  payload: Record<string, string>,
  expectedOrigin: string,
  extraHeaders?: HeadersInit
): Response {
  const message = `authorization:github:${status}:${JSON.stringify(payload)}`;
  const serializedMessage = JSON.stringify(message).replace(/</g, '\\u003c');
  const serializedOrigin = JSON.stringify(expectedOrigin).replace(/</g, '\\u003c');

  const html = `<!doctype html>
<html lang="de">
  <head>
    <meta charset="utf-8" />
    <meta name="robots" content="noindex, nofollow" />
    <title>Anmeldung wird abgeschlossen …</title>
  </head>
  <body>
    <p>${status === 'success' ? 'Anmeldung erfolgreich. Dieses Fenster wird automatisch geschlossen …' : 'Anmeldung fehlgeschlagen. Bitte versuchen Sie es erneut.'}</p>
    <script>
      (function () {
        var message = ${serializedMessage};
        var expectedOrigin = ${serializedOrigin};

        function sendResult(targetOrigin) {
          if (window.opener) {
            window.opener.postMessage(message, targetOrigin);
          }
          window.close();
        }

        window.addEventListener('message', function receiveMessage(event) {
          if (event.origin !== expectedOrigin) return;
          if (event.data !== 'authorizing:github') return;
          window.removeEventListener('message', receiveMessage);
          sendResult(event.origin);
        });

        if (window.opener) {
          window.opener.postMessage('authorizing:github', expectedOrigin);
        }
      })();
    </script>
  </body>
</html>`;

  const headers = new Headers(extraHeaders);
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  headers.set('Referrer-Policy', 'no-referrer');

  return new Response(html, {
    status: status === 'success' ? 200 : 400,
    headers,
  });
}

function handleAuth(request: Request, url: URL, env: Env): Response {
  if (!env.GITHUB_CLIENT_ID) {
    return new Response(
      'GitHub OAuth ist nicht konfiguriert (GITHUB_CLIENT_ID fehlt).',
      { status: 500, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
    );
  }

  const provider = url.searchParams.get('provider') ?? 'github';
  if (provider !== 'github') {
    return new Response('Nicht unterstützter OAuth-Provider.', {
      status: 400,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  const state = crypto.randomUUID();
  const scope = url.searchParams.get('scope') ?? DEFAULT_SCOPE;
  const redirectUri = `${url.origin}/api/callback`;

  const githubAuthUrl = new URL('https://github.com/login/oauth/authorize');
  githubAuthUrl.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
  githubAuthUrl.searchParams.set('redirect_uri', redirectUri);
  githubAuthUrl.searchParams.set('scope', scope);
  githubAuthUrl.searchParams.set('state', state);

  const headers = new Headers();
  headers.set('Location', githubAuthUrl.toString());
  headers.set('Cache-Control', 'no-store');
  headers.append('Set-Cookie', buildStateCookie(state, url.protocol === 'https:', 600));

  return new Response(null, { status: 302, headers });
}

async function handleCallback(request: Request, url: URL, env: Env): Promise<Response> {
  const clearCookie = buildStateCookie('', url.protocol === 'https:', 0);
  const responseHeaders = { 'Set-Cookie': clearCookie };

  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
    return renderOAuthPopupResponse(
      'error',
      { error: 'OAuth-Secrets fehlen in der Worker-Konfiguration.' },
      url.origin,
      responseHeaders
    );
  }

  const oauthError = url.searchParams.get('error');
  if (oauthError) {
    return renderOAuthPopupResponse(
      'error',
      { error: oauthError },
      url.origin,
      responseHeaders
    );
  }

  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const cookies = parseCookies(request.headers.get('Cookie'));
  const expectedState = cookies[STATE_COOKIE_NAME];

  if (!code || !state || !expectedState || state !== expectedState) {
    return renderOAuthPopupResponse(
      'error',
      { error: 'Ungültiger oder abgelaufener OAuth-Status (CSRF-Prüfung).' },
      url.origin,
      responseHeaders
    );
  }

  try {
    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: env.GITHUB_CLIENT_ID,
        client_secret: env.GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: `${url.origin}/api/callback`,
      }),
    });

    if (!tokenRes.ok) {
      return renderOAuthPopupResponse(
        'error',
        { error: `GitHub-Antwort fehlgeschlagen (HTTP ${tokenRes.status}).` },
        url.origin,
        responseHeaders
      );
    }

    const data = (await tokenRes.json()) as {
      access_token?: string;
      error?: string;
      error_description?: string;
    };

    if (!data.access_token) {
      return renderOAuthPopupResponse(
        'error',
        { error: data.error_description || data.error || 'Kein Access-Token erhalten.' },
        url.origin,
        responseHeaders
      );
    }

    return renderOAuthPopupResponse(
      'success',
      { token: data.access_token, provider: 'github' },
      url.origin,
      responseHeaders
    );
  } catch {
    return renderOAuthPopupResponse(
      'error',
      { error: 'Verbindung zu GitHub fehlgeschlagen.' },
      url.origin,
      responseHeaders
    );
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'GET' && url.pathname === '/api/auth') {
      return handleAuth(request, url, env);
    }

    if (request.method === 'GET' && url.pathname === '/api/callback') {
      return handleCallback(request, url, env);
    }

    return env.ASSETS.fetch(request);
  },
};
