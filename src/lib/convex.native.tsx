import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import { deleteItemAsync, getItemAsync, setItemAsync } from "expo-secure-store";
import type { ReactNode } from "react";
import { api } from "@convex/_generated/api";

const url = process.env.EXPO_PUBLIC_CONVEX_URL;
if (!url) throw new Error("Set EXPO_PUBLIC_CONVEX_URL. `bun run convex` writes it to .env.local.");

// There is no page whose closing could be stopped.
const client = new ConvexReactClient(url, { unsavedChangesWarning: false });
const { refreshSession, signOut, isAuthenticated } = api.auth;

/** The session is encrypted, and stays after closing the app. */
const storage = { getItem: getItemAsync, setItem: setItemAsync, removeItem: deleteItemAsync };

export function BackendProvider({ children }: { children: ReactNode }) {
  return (
    <ConvexAuthProvider
      client={client}
      api={{ refreshSession, signOut, isAuthenticated }}
      storage={storage}
    >
      {children}
    </ConvexAuthProvider>
  );
}
