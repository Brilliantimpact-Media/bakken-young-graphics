// A studio's photo library inside the app: its manifest with the team's uploads and removals
// applied, and the uploaded photos themselves (library/u/…). Everything else is the static site.
import { CLIENT_SLUGS, teamUser } from '../../api/[[path]].js';
import { libraryManifest, libraryFile } from '../../../lib/library.js';

export async function onRequest({ request, env, params, next }) {
  const client = Object.keys(CLIENT_SLUGS).find(k => CLIENT_SLUGS[k] === params.client);
  const path = (params.path || []).join('/');
  if (!client || request.method !== 'GET' || (path !== 'manifest.json' && !path.startsWith('u/'))) return next();
  if (!teamUser(request, env)) return new Response('Sign in through the team login first', { status: 401 });
  if (path === 'manifest.json') return libraryManifest(env, client, await next());
  return libraryFile(env, client, path.slice(2));
}
