// The teacher forms in React (SCRUM-172, after D115 did the admin page and SCRUM-171 the
// student screens): the class list and one class, the assessment prompt bank, and the
// paths with their units and lessons. One entry for the screens: the server gives a
// <div id="teacher-root" data-screen="…"> and this file mounts that screen, its code
// loaded on demand so a page downloads only its own.
//
// The frame is the shell's (shell/Shell.tsx, D136: header, staff rail, toasts, the login and role check in
// pages.py); the stylesheets stay style.css and staff.css, which already style these forms.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { ApiError } from "../api/client";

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
  switch (d.screen) {
    case "classes": {
      const { ClassesApp } = await import("./classes/ClassesApp");
      return <ClassesApp classId={d.classId ?? ""} isAdmin={d.role === "admin"} />;
    }
    case "tasks": {
      const { TaskBank } = await import("./tasks/TaskBank");
      const { PageHead } = await import("./PageHead");
      // D076: the prompts by band; a new wording is a new version (the heading was the page's until D136).
      return (
        <>
          <PageHead icon="mic" title="Đề đánh giá theo band" lede="Học viên được bốc ngẫu nhiên 3 đề đang dùng trong band của mình." />
          <TaskBank />
        </>
      );
    }
    case "paths": {
      const { PathsApp } = await import("./paths/PathsApp");
      return <PathsApp />;
    }
    case "stats": {
      const { StatsApp } = await import("./stats/StatsApp");
      return <StatsApp isAdmin={d.role === "admin"} />;
    }
    case "queue": {
      const { QueueApp } = await import("./queue/QueueApp");
      return <QueueApp isAdmin={d.role === "admin"} />;
    }
    case "review-one": {
      const { ReviewOne } = await import("./review/ReviewOne");
      return <ReviewOne responseId={d.responseId ?? ""} />;
    }
    case "lesson": {
      const { LessonApp } = await import("./lesson/LessonApp");
      return <LessonApp lessonId={d.lessonId ?? ""} maxSizeMib={d.maxSizeMib ?? ""} />;
    }
    default:
      return null;
  }
}

const root = document.getElementById("teacher-root");
if (root) {
  void screen(root).then((node) => {
    root.removeAttribute("aria-busy");
    createRoot(root).render(
      <StrictMode>
        <QueryClientProvider client={client}>{node}</QueryClientProvider>
      </StrictMode>,
    );
  });
}
