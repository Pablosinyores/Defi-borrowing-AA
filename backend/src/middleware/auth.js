import { PrivyClient } from "@privy-io/server-auth";
import User from "../models/User.js";

const privy = new PrivyClient(
  process.env.PRIVY_APP_ID,
  process.env.PRIVY_APP_SECRET
);

/**
 * Middleware to verify Privy auth token and attach user to request.
 */
export const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "No auth token provided" });
    }

    const token = authHeader.split(" ")[1];

    // Verify the token with Privy
    const verifiedClaims = await privy.verifyAuthToken(token);
    const privyId = verifiedClaims.userId;

    // Find user in DB
    let user = await User.findOne({ privyId });

    // Attach to request
    req.privyId = privyId;
    req.user = user;
    req.privyClient = privy;

    next();
  } catch (error) {
    console.error("Auth middleware error:", error.message);
    return res.status(401).json({ error: "Invalid or expired token" });
  }
};
