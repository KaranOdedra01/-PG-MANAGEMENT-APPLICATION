import { createSecureContext } from 'node:tls';
import { URL } from 'node:url';

// Keep database URIs and parser errors out of deployment logs.
export function atlasTransport(uri) {
  let url;
  try {
    url = new URL(uri);
  } catch {
    throw new Error('INVALID_ATLAS_URI');
  }
  if (url.protocol !== 'mongodb+srv:' || !/^[a-z0-9.-]+\.mongodb\.net$/i.test(url.hostname) ||
      !url.username || !url.password || !/^\/[a-z0-9_-]+$/i.test(url.pathname)) {
    throw new Error('INVALID_ATLAS_URI');
  }
  for (const [name, value] of url.searchParams) {
    if (/^(tls|ssl)$/i.test(name)) {
      if (value !== 'true') throw new Error('ATLAS_TLS_REQUIRED');
    } else if (/^(tls|ssl|proxy)/i.test(name)) {
      throw new Error('UNSUPPORTED_ATLAS_TRANSPORT_OPTION');
    }
  }
  return { tls: true, secureContext: createSecureContext({ minVersion: 'TLSv1.2' }) };
}

