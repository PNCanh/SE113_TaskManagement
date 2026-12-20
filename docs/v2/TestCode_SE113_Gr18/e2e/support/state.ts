import fs from 'node:fs';
import path from 'node:path';
import { STATE_FILE } from './env';

export type Role = 'owner' | 'manager' | 'member' | 'viewer' | 'outsider' | 'victim' | 'pwchange' | 'admin';
export const ROLES: Role[] = ['owner', 'manager', 'member', 'viewer', 'outsider', 'victim', 'pwchange', 'admin'];

export interface TestUser {
  role: Role;
  id: string;
  email: string;
  fullName: string;
  password: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  /** Dạng toUser của BE (dùng để chèn phiên vào localStorage cho UI test). */
  profile: Record<string, unknown>;
}

export interface E2EState {
  runId: string;
  users: Record<Role, TestUser>;
}

let cached: E2EState | null = null;

export function writeState(state: E2EState) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  cached = state;
}

export function state(): E2EState {
  if (!cached) cached = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as E2EState;
  return cached;
}

export const user = (role: Role) => state().users[role];
