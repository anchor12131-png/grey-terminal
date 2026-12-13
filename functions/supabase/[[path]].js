const SUPABASE_URL = 'https://ehuarcyhoczfrtfkshkc.supabase.co';
const SUPABASE_KEY = 'sb_publishable_51oZG6OnBjFvsonkWHMNHw_MCspzAlK';

export async function onRequest(context) {
  const incoming = context.request;
  const path = Array.isArray(context.params.path)
    ? context.params.path.join('/')
    : String(context.params.path || '');
  const upstreamUrl = new URL(SUPABASE_URL);
  upstreamUrl.pathname = upstreamUrl.pathname.replace(/\/$/, '') + '/' + path;
  upstreamUrl.search = new URL(incoming.url).search;

  const headers = new Headers(incoming.headers);
  if (!headers.has('apikey')) headers.set('apikey', SUPABASE_KEY);

  try {
    const response = await fetch(upstreamUrl.toString(), {
      method: incoming.method,
      headers,
      body: incoming.method === 'GET' || incoming.method === 'HEAD'
        ? undefined
        : incoming.body,
      redirect: 'follow'
    });

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers
    });
  } catch (error) {
    return new Response(JSON.stringify({
      message: 'Supabase upstream is unreachable',
      detail: error instanceof Error ? error.message : String(error)
    }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
