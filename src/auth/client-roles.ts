import type { JWTPayload } from 'jose';

export function getClientRoles(
  payload: JWTPayload,
  audience: string,
): string[] {
  const access = payload.resource_access;
  if (!access || typeof access !== 'object') return [];

  const resource = (access as Record<string, unknown>)[audience];
  if (!resource || typeof resource !== 'object') return [];

  const roles = (resource as { roles?: unknown }).roles;

  return Array.isArray(roles)
    ? roles.filter((role): role is string => typeof role === 'string')
    : [];
}
