import {
  StaffHttpError,
  fetchProtectedJson,
  readWordPressMountConfig
} from './core/staff-http.client';

export interface StaffIdentity {
  id: number;
  displayName: string;
}

export async function getStaffIdentity(): Promise<StaffIdentity> {
  const config = readWordPressMountConfig();
  if (!config.sessionUrl || !config.restNonce) {
    throw new StaffHttpError(
      'misconfigured',
      'Staff session boundary is missing session URL or REST nonce.'
    );
  }

  const body = await fetchProtectedJson(config.sessionUrl, config.restNonce);
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    typeof (body as Record<string, unknown>)['id'] !== 'number' ||
    !Number.isInteger((body as Record<string, unknown>)['id']) ||
    typeof (body as Record<string, unknown>)['displayName'] !== 'string'
  ) {
    throw new StaffHttpError('invalid-json', 'Invalid staff identity payload.');
  }

  return {
    id: (body as Record<string, unknown>)['id'] as number,
    displayName: (body as Record<string, unknown>)['displayName'] as string
  };
}
