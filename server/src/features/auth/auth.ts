import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { database } from "../../database/client.js";
const auth = betterAuth({
  database: prismaAdapter(database, { provider: "postgresql" }),
  trustedOrigins: [process.env.CLIENT_ORIGIN || "http://localhost:5173"],
  emailAndPassword: { enabled: true, autoSignIn: true },
  user: { additionalFields: { lastName: { type: "string", required: true } } },
});
export { auth };
