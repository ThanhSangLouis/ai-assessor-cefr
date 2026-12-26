// The student screens in React (SCRUM-156..161 moved over from the page scripts,
// after D115 did the admin page). One entry for these screens: the server gives a
// <div id="student-root" data-screen="…"> and this file mounts that screen, its code
// loaded on demand so a page downloads only its own.
//
// The frame is the shell's (shell/Shell.tsx, D136: header, rail, toasts, the login and role check in
// pages.py); the stylesheets stay those of the approved design (results_stage.css,
// practice_stage.css, classes_stage.css, account_stage.css), linked by pages.py.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { ApiError } from "../api/client";
import type { AccountProps } from "./account/props";
import type { ReceiptProps } from "./billing/Receipt";
import type { ResultProps } from "./billing/PaymentResult";
import type { TermsProps } from "./billing/Terms";

/** A page's props as its template wrote them: one JSON block, read once when the screen draws. */
const propsOf = <T,>(id: string): T => JSON.parse(document.getElementById(id)?.textContent ?? "{}") as T;

const client = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // A refusal (401/403/404) is refused again; a network blip is worth one more try.
      retry: (count, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 1,
      refetchOnWindowFocus: false,
    },
  },
});

async function screen(root: HTMLElement): Promise<ReactNode> {
  const d = root.dataset;
  // Loaded on demand, not imported above: a static import would put Recorder into this
  // file's chunk, and the screens that use it would then import this file by its bare
  // path, which evaluates the entry a second time and mounts a second React root here.
  const { uploadHint } = await import("./Recorder");
  const hint = uploadHint(d.maxSizeMib ?? "", d.sampleRateHz ?? "16000");
  switch (d.screen) {
    case "my-responses": {
      const { MyResponses } = await import("./results/MyResponses");
      return <MyResponses />;
    }
    case "my-progress": {
      const { MyProgress } = await import("./results/MyProgress");
      return <MyProgress name={d.name ?? ""} />;
    }
    case "my-classes": {
      const { MyClasses } = await import("./classes/MyClasses");
      return <MyClasses />;
    }
    case "my-class": {
      const { ClassPage } = await import("./classes/ClassPage");
      return <ClassPage classId={d.classId ?? ""} />;
    }
    case "retell": {
      const { Retell } = await import("./practice/Retell");
      return <Retell responseId={d.responseId ?? ""} hint={hint} />;
    }
    case "drill": {
      const { Drill } = await import("./practice/Drill");
      return <Drill responseId={d.responseId ?? ""} hint={hint} />;
    }
    case "passage": {
      const { Passage } = await import("./practice/Passage");
      return <Passage hint={hint} />;
    }
    case "submit": {
      const { SubmitScreen } = await import("./submit/Submit");
      const limits = {
        prepSeconds: Number(d.prepSeconds ?? 30),
        minDurationS: Number(d.minDurationS ?? 0),
        maxDurationS: Number(d.maxDurationS ?? 300),
        maxSizeMib: Number(d.maxSizeMib ?? 25),
        sampleRateHz: Number(d.sampleRateHz ?? 16000),
      };
      return <SubmitScreen limits={limits} />;
    }
    case "progress": {
      const { ProgressScreen } = await import("./progress/Progress");
      return <ProgressScreen responseId={d.responseId ?? ""} />;
    }
    case "phrases": {
      const { Phrases } = await import("./phrases/Phrases");
      return <Phrases />;
    }
    case "path": {
      const { PathScreen } = await import("./path/PathScreen");
      const goals = (d.goals ?? "").split(",").filter(Boolean).map(Number);
      return <PathScreen goals={goals} />;
    }
    case "credits": {
      const { CreditsScreen } = await import("./billing/Credits");
      return <CreditsScreen />;
    }
    case "report": {
      const { ReportScreen } = await import("./report/ReportScreen");
      const limits = {
        minSeconds: Number(d.minSeconds) || 20,
        maxSeconds: Number(d.maxSeconds) || 300,
        maxMib: Number(d.maxMib) || 25,
      };
      return <ReportScreen responseId={d.responseId ?? ""} role={d.role ?? "student"} limits={limits} />;
    }
    case "lesson": {
      const { LessonScreen } = await import("./lesson/LessonScreen");
      const mode = d.mode === "review" || d.mode === "preview" ? d.mode : "lesson";
      return <LessonScreen mode={mode} lessonId={d.lessonId ?? ""} maxSizeMib={Number(d.maxSizeMib ?? 25)} />;
    }
    case "terms": {
      const { TermsScreen } = await import("./billing/Terms");
      return <TermsScreen props={propsOf<TermsProps>("terms-props")} />;
    }
    case "receipt": {
      const { ReceiptScreen } = await import("./billing/Receipt");
      return <ReceiptScreen props={propsOf<ReceiptProps>("receipt-props")} />;
    }
    case "result": {
      const { PaymentResult } = await import("./billing/PaymentResult");
      return <PaymentResult props={propsOf<ResultProps>("result-props")} />;
    }
    case "account": {
      const { AccountApp } = await import("./account/AccountApp");
      const json = document.getElementById("account-props")?.textContent ?? "{}";
      return <AccountApp props={JSON.parse(json) as AccountProps} />;
    }
    default:
      return null;
  }
}

const root = document.getElementById("student-root");
if (root) {
  void screen(root).then((node) => {
    // Busy only until the screen is drawn; each card then says when it is loading.
    root.removeAttribute("aria-busy");
    createRoot(root).render(
      <StrictMode>
        <QueryClientProvider client={client}>{node}</QueryClientProvider>
      </StrictMode>,
    );
  });
}
