import type { Request } from 'express';

export interface AuthenticatedSession {
  id: string;
  tokenHash: string;
}

export interface AuthenticatedRequest extends Request {
  user: { id: string };
  session: AuthenticatedSession;
}
