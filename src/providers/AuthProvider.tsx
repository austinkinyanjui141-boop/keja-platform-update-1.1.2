import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, type ReactNode } from "react";
import type { User } from "../types";
import { api, ApiError } from "../lib/api";

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["auth", "me"],
    queryFn: () => api<User | null>("/auth/me"),
    retry: (count, error) => !(error instanceof ApiError && error.status === 401) && count < 1,
    staleTime: 60_000,
  });
  const user = query.error instanceof ApiError && query.error.status === 401 ? null : (query.data ?? null);
  return <AuthContext.Provider value={{
    user,
    loading: query.isLoading,
    refresh: async () => { await queryClient.invalidateQueries({ queryKey: ["auth", "me"] }); },
    logout: async () => {
      await api<void>("/auth/logout", { method: "POST" });
      queryClient.setQueryData(["auth", "me"], null);
      await queryClient.invalidateQueries();
    },
  }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
