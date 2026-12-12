import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";
const authClient = createAuthClient({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:3000",
  plugins: [
    inferAdditionalFields({
      user: { lastName: { type: "string", required: true } },
    }),
  ],
  fetchOptions: { credentials: "include" },
});
export { authClient };
