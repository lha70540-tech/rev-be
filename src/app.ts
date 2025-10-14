import express, { Request } from "express";
import cors, { CorsOptionsDelegate } from "cors";
import {
  approvalRoutes,
  balanceRoutes,
  investmentRoutes,
  transferRoutes,
  webhookRoutes,
  withdrawalRoutes,
  contractRoutes,
  authRoutes,
} from "./routes";
import {
  authenticateToken,
  authorizeRoles,
} from "./middleware/auth.middleware";

const app = express();

const whitelist: string[] = [
  "https://rev-admin.onrender.com",
  "https://rev-tszd.onrender.com",
  
];

const corsOptions = (
  req: Request,
  callback: (err: Error | null, allow?: boolean) => void,
) => {
  const origin = req.headers.origin;
  if (!origin || whitelist.includes(origin)) {
    callback(null, true);
  } else {
    callback(new Error("Not allowed by CORS"));
  }
};

app.use(cors(corsOptions as CorsOptionsDelegate));
app.use(cors(corsOptions as CorsOptionsDelegate));

app.use(express.json());

app.use("/api/auth", authRoutes);

app.use("/api/investments", investmentRoutes);
app.use("/api/withdrawals", withdrawalRoutes);
app.use("/api/balance", balanceRoutes);

app.use("/api/webhook", webhookRoutes);

app.use(
  "/api/transfers",
  authenticateToken,
  authorizeRoles(["ADMIN"]),
  transferRoutes,
);

app.use(
  "/api/approvals",
  authenticateToken,
  authorizeRoles(["ADMIN"]),
  approvalRoutes,
);
app.use("/api/contracts", contractRoutes);

// app.use("/api/transfers", transferRoutes);
// app.use("/api/approvals", approvalRoutes);
// app.use("/api/contracts", contractRoutes);
// app.use("/api/webhook", webhookRoutes);
// app.use("/api/balance", balanceRoutes);
// app.use("/api/investments", investmentRoutes);
// app.use("/api/withdrawals", withdrawalRoutes);

export default app;
