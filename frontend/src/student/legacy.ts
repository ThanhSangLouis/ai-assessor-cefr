// The classic scripts a student screen still shares with the pages that are not
// React yet (D115 + SCRUM-171): common.js (names, preferences, push, badges),
// recorder.js (the microphone widget of every spoken answer) and shadow.js (the
// browser's English voice). The template loads them before the React module, so
// they are on `window` when a screen mounts. Typed here once; every screen goes
// through these wrappers instead of touching `window` itself.

/** What recorder.js's setUpRecorder returns (static/recorder.js). */
export interface RecorderControl {
  enable(serverCanTranscode: boolean): void;
  repaint(): void;
  reset(): void;
  done(): void;
}

export interface RecorderOptions {
  minSeconds: () => number;
  maxSeconds: () => number;
  onSubmit: (audio: Blob, name: string) => Promise<void> | void;
}

type PushState = "on" | "off" | "denied" | "unsupported" | "unavailable";

declare global {
  interface Window {
    ui?: {
      statusName?: (status: string) => string;
      reasonName?: (code: string) => string;
      pronunciationList?: (d: unknown, opts?: { lessonLinks?: boolean }) => string;
      refreshBadges?: () => void;
      confirm?: (o: { title: string; message?: string; ok?: string; cancel?: string; danger?: boolean }) => Promise<boolean>;
      prefs?: {
        theme(): string;
        font(): string;
        setTheme(value: string): void;
        setFont(value: string): void;
      };
      push?: {
        state(): Promise<PushState>;
        enable(): Promise<boolean>;
        disable(): Promise<void>;
      };
    };
    setUpRecorder?: (opts: RecorderOptions) => RecorderControl;
    setUpShadowing?: (host: HTMLElement, text: string) => Promise<void>;
    speakButton?: (text: string, label: string, rate?: number) => string;
  }
}

/** The status's Vietnamese name, as every screen writes it (common.js STATUS_NAMES). */
export const statusName = (status: string): string => window.ui?.statusName?.(status) ?? status;

/** A flag reason's Vietnamese name, as the review screens write it (common.js REASON_NAMES). */
export const reasonName = (code: string): string => window.ui?.reasonName?.(code) ?? code;

/** The pronunciation list the progress page and the class page share, as HTML. */
export const pronunciationHtml = (d: unknown): string =>
  window.ui?.pronunciationList?.(d, { lessonLinks: true }) ?? "";

export const refreshBadges = (): void => window.ui?.refreshBadges?.();

/**
 * A button that reads `text` in the browser's English voice (shadow.js), as HTML:
 * shadow.js answers its clicks itself. Empty when the browser has no voice.
 */
export const speakHtml = (text: string, label: string, rate: number): string =>
  window.speakButton?.(text, label, rate) ?? "";

/** The app's confirm sheet, else the browser's. */
export async function confirmSheet(title: string, message: string, ok: string): Promise<boolean> {
  if (window.ui?.confirm) return window.ui.confirm({ title, message, ok, danger: true });
  return window.confirm(`${title}\n${message}`);
}

export const prefs = () => window.ui?.prefs;
export const push = () => window.ui?.push;
