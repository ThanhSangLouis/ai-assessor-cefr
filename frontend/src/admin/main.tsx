import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ApiError } from "../api/client";
import { ConfirmProvider } from "../ui/Confirm";
import { AdminApp } from "./AdminApp";
import "./admin.css";

const client = new QueryClient({
  defaultOptions: {
    queries: {
      // An administrator acts on what they see: refetch on focus, but do not retry
      // a refusal (401/403/404) that will only be refused again.
      staleTime: 30_000,
      retry: (count, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 2,
    },
  },
});

const root = document.getElementById("admin-root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <QueryClientProvider client={client}>
        <ConfirmProvider>
          <AdminApp />
        </ConfirmProvider>
      </QueryClientProvider>
    </StrictMode>,
  );
}
