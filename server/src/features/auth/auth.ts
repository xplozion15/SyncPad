import { env } from "../../env.js";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "../../database/client.js";
const auth = betterAuth({
  secret: env.BETTER_AUTH_SECRET,
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  trustedOrigins: [env.CLIENT_ORIGIN],
  emailAndPassword: { enabled: true, autoSignIn: true },
  user: { additionalFields: { lastName: { type: "string", required: true } } },
});
export { auth };
