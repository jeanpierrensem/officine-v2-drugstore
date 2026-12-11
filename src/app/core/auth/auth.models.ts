export const API_BASE = '/api';

export interface JwtAuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType?: string;
  username: string;
  roles: string[];
  expiration?: string;
}

export interface Session {
  accessToken: string;
  refreshToken: string;
  username: string;
  roles: string[];
}

export interface EntityRef {
  id: number;
  code?: string;
  label?: string;
}

export interface CurrentUser {
  id: number;
  login: string;
  name: string;
  email?: string;
  enabled: boolean;
  group?: EntityRef | null;
  roles: string[];
  menuPathCodes: string[];
  apiPathCodes: string[];
}

/** Codes de navigation (équivalent de NavPathCodes / UiPathCodes côté JavaFX). */
export const PATH = {
  access: 'nav.access',
  accessMain: 'nav.access.main',
  accessMainManage: 'nav.access.main.default',
  accessMainDelete: 'nav.access.main.delete',
  accessUsers: 'nav.access.users',
  accessUsersManage: 'nav.access.users.manage',
  accessUsersDelete: 'nav.access.users.delete',
  accessUsersExport: 'nav.access.users.export',
} as const;
