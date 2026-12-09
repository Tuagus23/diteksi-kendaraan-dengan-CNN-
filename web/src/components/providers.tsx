"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AnimateUIProvider } from "@animate-ui/react/provider";
import { ReducedMotionConfig } from "@animate-ui/react/utils/motion";
import { api } from "@/lib/api";
import type { DatabaseHealth } from "@/lib/types";

type Connection = {
  databaseState: "checking" | "online" | "offline";
  databaseHealth: DatabaseHealth | null;
  refresh: () => Promise<void>;
};
const DatabaseContext = createContext<Connection | null>(null);
export function Providers({ children }: { children: ReactNode }) {
  const [databaseState, setDatabaseState] =
    useState<Connection["databaseState"]>("checking");
  const [databaseHealth, setDatabaseHealth] = useState<DatabaseHealth | null>(
    null,
  );
  const request = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setDatabaseState("checking");
    try {
      const next = await api<DatabaseHealth>("/database/health", {
        signal: controller.signal,
      });
      if (!controller.signal.aborted) {
        setDatabaseHealth(next);
        setDatabaseState("online");
      }
    } catch {
      if (!controller.signal.aborted) {
        setDatabaseHealth(null);
        setDatabaseState("offline");
      }
    }
  }, []);
  useEffect(() => {
    void refresh();
    return () => request.current?.abort();
  }, [refresh]);
  return (
    <AnimateUIProvider tempo={0.85}>
      <ReducedMotionConfig>
        <DatabaseContext.Provider
          value={{
            databaseState,
            databaseHealth,
            refresh,
          }}
        >
          {children}
        </DatabaseContext.Provider>
      </ReducedMotionConfig>
    </AnimateUIProvider>
  );
}
export function useDatabase() {
  const context = useContext(DatabaseContext);
  if (!context) throw new Error("Database provider is missing.");
  return context;
}
