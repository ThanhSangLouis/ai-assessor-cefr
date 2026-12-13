// The reads and writes of the lesson builder (D025, M17): the working draft, its
// autosave, publishing, and the media of a step. The lesson API's refusals are read
// by `errorText` (the first field a 422 names), which the shared client does not keep,
// so these calls go through `send` below.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { errorText, type Draft, type LintItem, type Loaded } from "./steps";

/** A refused call: the HTTP status and the server's sentence. */
export class LessonError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "LessonError";
  }
}

/** One call to the lesson API; a 401 goes to the login page. */
async function send<T>(method: string, url: string, body?: unknown): Promise<T> {
  const form = body instanceof FormData;
  let r: Response;
  try {
    r = await fetch(url, {
      method,
      credentials: "same-origin",
      headers: body === undefined || form ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : form ? body : JSON.stringify(body),
    });
  } catch {
    throw new LessonError(0, "Không kết nối được máy chủ.");
  }
  if (r.status === 401) {
    window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
    throw new LessonError(401, "Phiên đăng nhập đã hết.");
  }
  const data: unknown = await r.json().catch(() => ({}));
  if (!r.ok) throw new LessonError(r.status, errorText(data));
  return data as T;
}

const lessonUrl = (id: string, rest = "") => `/api/v1/teach/lessons/${encodeURIComponent(id)}${rest}`;
const stepUrl = (id: string, stepId: string, what: string) => lessonUrl(id, `/steps/${encodeURIComponent(stepId)}/${what}`);
const lessonKey = (id: string) => ["teach", "lesson", id] as const;

/** The draft, its place in a path and its warnings. Refused once, refused again: no retry. */
export const useLessonDraft = (lessonId: string) =>
  useQuery({
    queryKey: lessonKey(lessonId),
    queryFn: () => send<Loaded>("GET", lessonUrl(lessonId)),
    retry: false,
    // The builder owns the draft once it is open: a refetch would overwrite what is typed.
    staleTime: Infinity,
  });

/** What the server answers for an uploaded medium; the audio comes with its check against the text. */
export interface Uploaded {
  media_key: string;
  url: string;
  check?: { warning?: string | null; heard?: number; total?: number } | null;
}

export function useLessonChanges(lessonId: string) {
  const qc = useQueryClient();
  // The path screen lists lessons with their state: it reads them again next time.
  const pathsChanged = () => qc.invalidateQueries({ queryKey: ["teach", "paths"] });
  return {
    save: useMutation({
      mutationFn: (draft: Draft) => send<{ lint?: LintItem[] }>("PUT", lessonUrl(lessonId), draft),
    }),
    publish: useMutation({
      mutationFn: () => send<{ version: number }>("POST", lessonUrl(lessonId, "/publish")),
      onSuccess: pathsChanged,
    }),
    uploadAudio: useMutation({
      mutationFn: ({ stepId, audio, name }: { stepId: string; audio: Blob; name: string }) => {
        const body = new FormData();
        body.append("audio", audio, name);
        return send<Uploaded>("POST", stepUrl(lessonId, stepId, "model-audio"), body);
      },
    }),
    uploadImage: useMutation({
      mutationFn: ({ stepId, file }: { stepId: string; file: File }) => {
        const body = new FormData();
        body.append("image", file, file.name);
        return send<Uploaded>("POST", stepUrl(lessonId, stepId, "image"), body);
      },
    }),
  };
}

export type LessonChanges = ReturnType<typeof useLessonChanges>;
