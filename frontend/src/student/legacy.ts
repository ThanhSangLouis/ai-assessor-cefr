// The classic scripts a student screen still shares with the pages that are not
// React yet (D115 + SCRUM-171): the shell's services (shell/services.ts: names, push, badges),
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
  /** Starts a take at once (the preparation countdown ended); false when it cannot. */
  startNow(): boolean;
  /** Whether the page can record in the browser right now (microphone allowed, server ready). */
  canRecordLive(): boolean;
  /** Marks the preparation countdown as running or not, so the recorder waits for it. */
  setPrep(running: boolean): void;
}

/** The take the recorder reports: its length in seconds and its state. */
export interface Take {
  seconds: number;
}

export interface RecorderOptions {
  minSeconds: () => number;
  maxSeconds: () => number;
  onSubmit: (audio: Blob, name: string) => Promise<void> | void;
  /** After every state change; the state is one of idle, recording, review, submitting, submitted. */
  onChange?: (state: string, take: unknown) => void;
  /** A note under the player about the take (e.g. it will be cut into windows); "" for none. */
  onTake?: (take: Take) => string;
}

type PushState = "on" | "off" | "denied" | "unsupported" | "unavailable";

declare global {
  interface Window {
    ui?: {
      statusName?: (status: string) => string;
      reasonName?: (code: string) => string;
      pronunciationList?: (d: unknown, opts?: { lessonLinks?: boolean }) => string;
      refreshBadges?: () => void;
      /** The live stream (shell/services.ts): a page may ask less often while it is up. */
      live?: { connected: boolean };
      confirm?: (o: { title: string; message?: string; ok?: string; cancel?: string; danger?: boolean }) => Promise<boolean>;
      push?: {
        state(): Promise<PushState>;
        enable(): Promise<boolean>;
        disable(): Promise<void>;
      };
    };
    /** The shell (shell/services.ts) draws a native select as the app's own dropdown; safe to call twice. */
    enhanceSelect?: (select: HTMLSelectElement) => void;
    setUpRecorder?: (opts: RecorderOptions) => RecorderControl;
    setUpShadowing?: (host: HTMLElement, text: string, ipa?: string[]) => Promise<void>;
    speakButton?: (text: string, label: string, rate?: number) => string;
  }
}

/** The status's Vietnamese name, as every screen writes it (shell/services.ts STATUS_NAMES). */
export const statusName = (status: string): string => window.ui?.statusName?.(status) ?? status;

/** A flag reason's Vietnamese name, as the review screens write it (shell/services.ts REASON_NAMES). */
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

export const push = () => window.ui?.push;
