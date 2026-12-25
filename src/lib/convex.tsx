import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import type { ReactNode } from "react";
import { api } from "@convex/_generated/api";

const url = process.env.EXPO_PUBLIC_CONVEX_URL;
if (!url) throw new Error("Set EXPO_PUBLIC_CONVEX_URL. `bun run convex` writes it to .env.local.");

const client = new ConvexReactClient(url);
const { refreshSession, signOut, isAuthenticated } = api.auth;

export function BackendProvider({ children }: { children: ReactNode }) {
  return (
    <ConvexAuthProvider client={client} api={{ refreshSession, signOut, isAuthenticated }}>
      {children}
    </ConvexAuthProvider>
  );
}
