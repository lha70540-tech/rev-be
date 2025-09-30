import dotenv from "dotenv";
import app from "./app";
import { startApprovalListener } from "./listeners/approvalListener";
import updateProfitJob from "./tasks/updateProfitTask";

dotenv.config();

if (process.env.NODE_ENV !== "production") {
  try {
    require("dotenv").config();
  } catch (e) {
    console.warn(
      "dotenv library not found or failed to load. Ensure it's installed for local .env support ('npm install dotenv --save-dev').",
    );
  }
}

const requiredEnvVars = ["DATABASE_URL", "INFURA_PROJECT_ID"];

let missingVars = requiredEnvVars.filter((varName) => !process.env[varName]);

if (missingVars.length > 0) {
  console.error(
    `FATAL ERROR: Missing required environment variables: ${missingVars.join(", ")}`,
  );
  console.error(
    "Ensure they are set in your .env file (for local dev) or injected into the production environment.",
  );
  process.exit(1);
}

const PORT = process.env.PORT || 5002;

app.listen(PORT, () => {
  console.log(`-------------------------------------------------------`);
  console.log(` Server started on port ${PORT}`);
  console.log(` NODE_ENV: ${process.env.NODE_ENV || "undefined"}`);

  updateProfitJob.start();
  startApprovalListener();
});

const signals = ["SIGINT", "SIGTERM"];

signals.forEach((signal) => {
  process.on(signal, async () => {
    process.exit(0);
  });
});
