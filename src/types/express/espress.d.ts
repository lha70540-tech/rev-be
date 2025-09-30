import { JwtPayload } from "jsonwebtoken";

export interface AuthenticatedUser extends JwtPayload {
  userId: number;
  role: string | null;
  iat?: number;
  exp?: number;
}

declare global {
  namespace Express {
    export interface Request {
      user?: AuthenticatedUser;
    }
  }
}
