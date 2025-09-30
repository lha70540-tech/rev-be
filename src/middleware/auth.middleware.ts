import { Request, Response, NextFunction } from "express";
import { verifyAccessToken } from "../auth/jwt.utils";

declare global {
  namespace Express {
    interface Request {
      admin?: import("../auth/jwt.utils").JwtPayload;
    }
  }
}

export const authenticateToken = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const authHeader = req.headers["authorization"];

  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    res.status(401).json({ error: "Access token is required." });
    return;
  }

  const decoded = verifyAccessToken(token);

  if (!decoded) {
    res.status(401).json({ error: "Invalid or expired access token." });
    return;
  }

  req.admin = decoded;
  next();
};

export const authorizeRoles = (roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.admin) {
      res.status(401).json({ error: "Not authenticated." });
      return;
    }
    if (!roles.includes(req.admin.role)) {
      res.status(403).json({ error: "Forbidden: Insufficient permissions." });
      return;
    }
    next();
  };
};
