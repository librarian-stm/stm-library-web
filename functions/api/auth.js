export async function onRequestGet(context) {
  const { request, env } = context;
  const clientId = env.GITHUB_OAUTH_CLIENT_ID;
  if (!clientId) {
    return new Response("Missing GITHUB_OAUTH_CLIENT_ID in Cloudflare environment variables.", { status: 500 });
  }
  const url = new URL(request.url);
  const redirectUri = `${url.origin}/api/callback`;
  const state = crypto.randomUUID();
  const githubAuthUrl = `https://github.com/login/oauth/authorize?client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=repo,user&state=${encodeURIComponent(state)}`;
  return Response.redirect(githubAuthUrl, 302);
}
