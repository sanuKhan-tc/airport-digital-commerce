export interface StaffIdentity {
  id: number;
  displayName: string;
}

// WordPress injects the endpoint and nonce only into the authenticated shell.
export async function getStaffIdentity(): Promise<StaffIdentity> {
  const root = document.querySelector('airport-admin');
  const url = root?.getAttribute('data-session-url');
  const nonce = root?.getAttribute('data-rest-nonce');
  if (!url || !nonce) throw new Error('WordPress staff session is unavailable');
  const response = await fetch(url, {
    credentials: 'same-origin',
    headers: { 'X-WP-Nonce': nonce },
    cache: 'no-store'
  });
  if (!response.ok) throw new Error('Staff session is unavailable');
  const body: unknown = await response.json();
  if (!body || typeof body !== 'object' ||
      !('id' in body) || typeof body.id !== 'number' ||
      !('displayName' in body) || typeof body.displayName !== 'string') {
    throw new Error('Invalid staff session response');
  }
  return { id: body.id, displayName: body.displayName };
}
