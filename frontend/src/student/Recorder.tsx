// The microphone widget of a spoken answer, in React. Its markup is that of
// templates/_recorder.html (same ids, same classes) and its behaviour stays in
// static/recorder.js, which the lesson and the submission pages share: one
// recorder for the whole app, not a second copy that drifts. React renders the
// markup once and never re-renders its inside, so recorder.js owns those nodes.
import { useEffect, useRef, type CSSProperties, type RefObject } from "react";
import type { RecorderControl, Take } from "./legacy";

const WAVE = [34, 58, 42, 76, 50, 88, 62, 40, 70, 96, 54, 80, 46, 66, 92, 58, 74, 44, 84, 60, 38, 72, 52, 90, 64, 48, 78, 56, 36, 68];

/** The upload hint of every practice recorder, from the server's audio limits. */
export const uploadHint = (maxSizeMib: string, sampleRateHz: string): string =>
  `Định dạng wav, flac, mp3, m4a hoặc webm, tối đa ${maxSizeMib} MiB. Máy chủ chuyển về ${Math.floor(Number(sampleRateHz) / 1000)} kHz một kênh.`;

/**
 * Wires recorder.js to the markup below once it is in the page. `controlRef` gets
 * the controller (reset, done); `enabled` is the server's answer on transcoding,
 * undefined until it is known; `maxSeconds` may change between rounds.
 */
export function Recorder({
  submitLabel,
  hint,
  floorSeconds = 0,
  minSeconds = 0,
  maxSeconds,
  enabled,
  onSubmit,
  onChange,
  onTake,
  controlRef,
}: {
  submitLabel: string;
  hint: string;
  /** The server's QC floor: a take under it is refused outright (0: the task's own minimum). */
  floorSeconds?: number;
  minSeconds?: number;
  maxSeconds: number;
  enabled: boolean | undefined;
  onSubmit: (audio: Blob, name: string) => Promise<void>;
  onChange?: (state: string) => void;
  onTake?: (take: Take) => string;
  controlRef: RefObject<RecorderControl | null>;
}) {
  const latest = useRef({ minSeconds, maxSeconds, onSubmit, onChange, onTake });
  const enabledRef = useRef(enabled);
  useEffect(() => {
    latest.current = { minSeconds, maxSeconds, onSubmit, onChange, onTake };
    controlRef.current?.repaint();
  }, [minSeconds, maxSeconds, onSubmit, onChange, onTake, controlRef]);

  // Set up for this markup; forgotten when it leaves the page, so markup drawn again
  // (a screen that recovers from a failed load) gets a controller of its own.
  // recorder.js keeps a document key listener, which skips a recorder no longer shown.
  useEffect(() => {
    if (!window.setUpRecorder) return;
    controlRef.current = window.setUpRecorder({
      minSeconds: () => latest.current.minSeconds,
      maxSeconds: () => latest.current.maxSeconds,
      onSubmit: (audio, name) => latest.current.onSubmit(audio, name),
      onChange: (state) => latest.current.onChange?.(state),
      onTake: (take) => latest.current.onTake?.(take) ?? "",
    });
    if (enabledRef.current !== undefined) controlRef.current.enable(enabledRef.current);
    return () => {
      controlRef.current = null;
    };
  }, [controlRef]);

  useEffect(() => {
    enabledRef.current = enabled;
    if (enabled !== undefined) controlRef.current?.enable(enabled);
  }, [enabled, controlRef]);

  return <RecorderMarkup submitLabel={submitLabel} hint={hint} floorSeconds={floorSeconds} />;
}

function RecorderMarkup({ submitLabel, hint, floorSeconds }: { submitLabel: string; hint: string; floorSeconds: number }) {
  return (
    <div className="rec" id="rec" data-state="idle" data-prep="ready" data-floor-seconds={Math.trunc(floorSeconds)}>
      <div className="rec-review" id="rec-review" hidden>
        <p className="rec-take" id="rec-take" />
        <audio id="rec-preview" controls preload="metadata" />
        <p className="rec-verdict" id="rec-verdict" />
        <p className="rec-note" id="rec-note" hidden />
        <div className="button-row">
          <button type="submit" id="rec-submit">
            {submitLabel}
          </button>
          <button type="button" className="secondary" id="rec-redo">
            Ghi lại
          </button>
        </div>
      </div>

      <div id="rec-live" className="rec-live" hidden>
        <div className="rec-stage">
          <span className="rec-wave" aria-hidden="true">
            {WAVE.map((h, i) => (
              <i key={i} style={{ "--h": `${h}%` } as CSSProperties} />
            ))}
          </span>
          <div className="rec-hero-mic-wrap">
            <div className="rec-action-group">
              <button type="button" className="rec-button rec-circle-hero" id="rec-button" aria-describedby="rec-hint">
                <span className="rec-dot" aria-hidden="true">
                  <svg className="mic-svg-icon" viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                    <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" />
                    <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
                  </svg>
                </span>
                <span id="rec-button-label" className="visually-hidden">
                  Bắt đầu ghi âm
                </span>
              </button>
              <div className="rec-cta-group">
                <span className="rec-cta-label" id="rec-cta-label">
                  Bắt đầu ghi âm
                </span>
                <span className="rec-cta-sub" id="rec-cta-sub">
                  Hoặc nhấn Space
                </span>
              </div>
            </div>

            <div className="rec-timer-group">
              <span className="rec-clock" id="rec-clock" aria-hidden="true">
                00:00
              </span>
              <span className="visually-hidden" id="rec-window" />
              <div className="rec-readout-center">
                <div className="duration-guide-wrap">
                  <div className="duration-guide" id="duration-guide" aria-hidden="true">
                    <div className="duration-track">
                      <span className="duration-window" id="duration-window" />
                      <span className="duration-fill" id="duration-fill" />
                    </div>
                  </div>
                  <div className="duration-scale-labels" aria-hidden="true">
                    <span>0s</span>
                    <span className="scale-target" id="duration-scale-target">
                      Khuyến nghị: 40–60s
                    </span>
                    <span id="duration-scale-max">120s</span>
                  </div>
                </div>
                <span className="meter visually-hidden" role="img" aria-label="Vạch mức âm thanh vào micro">
                  <span className="meter-bar" id="rec-level" />
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
      <p className="rec-hint visually-hidden" id="rec-hint">
        hoặc nhấn phím <kbd className="kbd-key">Space</kbd> để bắt đầu
      </p>
      <div id="recorder-off" className="notice" hidden />

      <div className="rec-footer-row">
        <details className="rec-upload" id="rec-upload">
          <summary>
            <span className="upload-icon" aria-hidden="true">
              ↑
            </span>{" "}
            Chọn file âm thanh
          </summary>
          <div className="dropzone-wrap">
            <label htmlFor="audio" className="dropzone" id="dropzone">
              <span className="drop-mark" aria-hidden="true">
                ⇪
              </span>
              <span className="drop-title">Kéo thả file vào đây</span>
              <span className="muted">hoặc bấm để chọn file từ máy</span>
              <input id="audio" type="file" name="audio" accept="audio/*" />
            </label>
          </div>
          <p className="field-hint">{hint}</p>
        </details>
        <div className="mic-device-status status-idle" id="mic-status-pill">
          <span className="mic-status-dot" id="mic-status-dot" />
          <span className="mic-status-text" id="mic-status-text">
            Mic sẵn sàng
          </span>
        </div>
      </div>
      <p className="visually-hidden" id="rec-status" role="status" aria-live="polite" />
    </div>
  );
}
