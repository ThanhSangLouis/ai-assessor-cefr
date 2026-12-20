// The product page for a visitor who is not signed in (D026), redrawn in D093: few
// words, and the product itself in place of paragraphs. Every claim is something the
// system does today; the limits quoted are the ones in force (pages.py reads them).
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Icon } from "../ui/Icon";

const BANDS = ["A1", "A2", "B1", "B2", "C1", "C2"];
const WAVE = [30, 52, 44, 70, 38, 62, 80, 46, 58, 34, 20, 12, 10, 26, 64, 74, 50, 42, 68, 56, 36, 48, 72, 40, 30, 54, 22, 16];
const MINI_WAVE = [40, 70, 55, 90, 35, 65, 80, 45, 60, 30, 75, 50, 85, 40, 62, 48, 72, 38];
const WORDS: [string, "ok" | "miss" | "unsure", string][] = [
  ["I", "ok", "I · rõ"],
  ["like", "ok", "like · rõ"],
  ["my", "ok", "my · rõ"],
  ["neighborhood", "ok", "neighborhood · trọng âm đúng"],
  ["because", "ok", "because · ngập ngừng 1,2 giây ngay sau từ này"],
  ["the", "ok", "the · rõ"],
  ["people", "ok", "people · rõ"],
  ["are", "miss", "are · chưa nghe ra, nghe lại ở 0:09"],
  ["friendly.", "unsure", "friendly · chưa chắc, âm cuối /li/ nhẹ"],
];
const LENGTH_S = 14;
const PLAY_MS = 4200;

const css = (vars: Record<string, string>) => vars as CSSProperties;

/**
 * The example report (D093). Its words are buttons: pressing one shows what the report
 * says about it. On arrival it plays once (the playhead crosses the waveform and each
 * word is "heard" in turn), then rests with every mark showing. With reduced motion
 * asked for, nothing plays. The playhead is painted straight onto the DOM, frame by frame.
 */
function Demo() {
  const [picked, setPicked] = useState<number | null>(null);
  const box = useRef<HTMLElement>(null);
  const finish = useRef<() => void>(() => {});

  useEffect(() => {
    const demo = box.current!;
    const words = [...demo.querySelectorAll<HTMLElement>(".hm-w")];
    const line = demo.querySelector<HTMLElement>("[data-words]")!;
    const head = demo.querySelector<HTMLElement>("[data-head]")!;
    const clock = demo.querySelector<HTMLElement>("[data-clock]")!;
    const bars = [...demo.querySelectorAll<HTMLElement>(".hm-wave-bars i")];
    const paint = (progress: number) => {
      head.style.setProperty("--p", `${(progress * 100).toFixed(2)}%`);
      clock.textContent = `0:${String(Math.round(progress * LENGTH_S)).padStart(2, "0")}`;
      bars.forEach((bar, i) => bar.classList.toggle("on", i / bars.length < progress));
      const heard = Math.floor(progress * words.length + 0.15);
      words.forEach((w, i) => w.classList.toggle("is-heard", i < heard));
    };
    let frame = 0;
    let timer = 0;
    const rest = () => {
      cancelAnimationFrame(frame);
      line.classList.remove("is-playing");
      paint(1);
      bars.forEach((bar) => bar.classList.remove("on"));
    };
    finish.current = rest;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      rest();
      return;
    }
    const play = () => {
      const start = performance.now();
      line.classList.add("is-playing");
      const step = (now: number) => {
        const progress = Math.min(1, (now - start) / PLAY_MS);
        paint(progress);
        if (progress < 1) {
          frame = requestAnimationFrame(step);
        } else {
          rest();
          setPicked(WORDS.findIndex(([, kind]) => kind === "miss"));
        }
      };
      frame = requestAnimationFrame(step);
    };
    paint(0);
    // Play once, when the report is on screen.
    const seen = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          seen.disconnect();
          timer = window.setTimeout(play, 500);
        }
      },
      { threshold: 0.4 },
    );
    seen.observe(demo);
    return () => {
      seen.disconnect();
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <figure ref={box} className="hm-demo" data-demo aria-labelledby="demo-cap">
      <figcaption id="demo-cap" className="visually-hidden">
        Ví dụ một báo cáo bài nói: từ chưa nghe rõ được đánh dấu, band ước lượng B1, giảng viên đã xác nhận.
      </figcaption>
      <div className="hm-demo-head">
        <span className="hm-demo-title">
          <Icon name="file-check" /> Báo cáo bài nói
        </span>
        <span className="hm-demo-tag">Ví dụ</span>
      </div>
      <p className="hm-demo-task">
        <b>A2</b> Kể về khu phố nơi bạn sống
      </p>
      <div className="hm-wave" aria-hidden="true">
        <span className="hm-wave-bars">
          {WAVE.map((h, i) => (
            <i key={i} style={css({ "--h": `${h}%` })}></i>
          ))}
        </span>
        <span className="hm-pause" style={css({ "--at": "38%", "--w": "12%" })}></span>
        <span className="hm-head" data-head></span>
        <span className="hm-time">
          <b data-clock>0:14</b> / 0:14
        </span>
      </div>
      {/* Any press on a word ends the play. */}
      <p className="hm-words" lang="en" data-words onClickCapture={() => finish.current()}>
        {WORDS.map(([word, kind, note], i) => (
          <button key={word} type="button" className={`hm-w ${kind}`} data-note={note} aria-pressed={picked === i} onClick={() => setPicked(i)}>
            {word}
          </button>
        ))}
      </p>
      <p className="hm-note" data-note-out aria-live="polite">
        {picked === null ? "Bấm vào một từ để xem nhận xét." : WORDS[picked]?.[2]}
      </p>
      <div className="hm-band" aria-hidden="true">
        {BANDS.map((b) => (
          <span key={b} className={b === "B1" ? "on" : undefined}>
            {b}
          </span>
        ))}
      </div>
      <p className="hm-verify">
        <Icon name="check-circle" />{" "}
        <span>
          <b>Giảng viên đã xác nhận</b> · giữ nguyên B1
        </span>
      </p>
    </figure>
  );
}

const Scale = ({ className }: { className: string }) => (
  <div className={className} aria-hidden="true">
    {BANDS.map((b) => (
      <span key={b} className={b === "B1" ? "on" : undefined}>
        {b}
      </span>
    ))}
  </div>
);

function Skill({ icon, name, pct }: { icon: string; name: string; pct: number }) {
  return (
    <li>
      <Icon name={icon} />
      <span className="hm-skill-name">{name}</span>
      <span className="hm-bar" aria-hidden="true">
        <i style={{ width: `${pct}%` }}></i>
      </span>
      <b>{pct}%</b>
    </li>
  );
}

function Pillar(props: { color: string; icon: string; tag: string; title: string; children: ReactNode }) {
  return (
    <article className="hm-pillar" style={css({ "--c": `var(--hm-${props.color})`, "--c-soft": `var(--hm-${props.color}-soft)` })}>
      <p className="hm-pillar-tag">
        <Icon name={props.icon} /> {props.tag}
      </p>
      <h3>{props.title}</h3>
      <div className="hm-pillar-demo">{props.children}</div>
    </article>
  );
}

const Item = ({ icon, title, text }: { icon: string; title: string; text: string }) => (
  <li>
    <Icon name={icon} />
    <span>
      <b>{title}</b>
      <small>{text}</small>
    </span>
  </li>
);

const Faq = ({ q, children }: { q: string; children: ReactNode }) => (
  <details>
    <summary>
      {q} <Icon name="chevron-down" />
    </summary>
    <p>{children}</p>
  </details>
);

const QUEUE = [
  ["Lan Anh", "Khu phố nơi tôi sống", "A2", "wait", "Chờ duyệt"],
  ["Minh Khoa", "Kỳ nghỉ cuối tuần", "B1", "wait", "Chờ duyệt"],
  ["Thu Hà", "Công việc mơ ước", "B2", "ok", "Đã duyệt"],
  ["Quốc Bảo", "Gia đình tôi", "A1", "ok", "Đã duyệt"],
];

export function Landing({ minDuration, maxDuration, maxMib }: { minDuration: number; maxDuration: number; maxMib: string }) {
  return (
    <div className="hm">
      <section className="hm-hero" aria-labelledby="hero-h">
        <div className="hm-wrap hm-hero-grid">
          <div className="hm-hero-copy">
            <h1 id="hero-h" className="hm-title">
              <span>Luyện nói có lộ trình.</span> <span>Tiến bộ có bằng chứng.</span>
            </h1>
            <p className="hm-lede">
              Nói một câu trả lời, xem từng chỗ cần sửa ngay trên bản ghi. Giảng viên xác nhận kết quả cuối cùng.
            </p>
            <div className="hm-actions">
              <a className="hm-btn hm-btn-primary" href="/signup">
                Đăng ký miễn phí <Icon name="arrow-right" />
              </a>
              <a className="hm-btn hm-btn-ghost" href="#how-it-works">
                Xem cách hoạt động
              </a>
              {/* The usability test without the team's link (SCRUM-209). shortcut: always round 1
                  (the page's default); add ?round= here when round 2 starts. */}
              <a className="hm-btn hm-btn-ghost" href="/usability">
                Tham gia thử nghiệm
              </a>
            </div>
            <ul className="hm-facts">
              {["Không cần cài đặt", "Đề từ A1 đến C2", "Máy tính hay điện thoại đều được"].map((t) => (
                <li key={t}>
                  <Icon name="check" /> {t}
                </li>
              ))}
            </ul>
          </div>
          <Demo />
        </div>
      </section>

      <section className="hm-section" id="how-it-works" aria-labelledby="how-h">
        <div className="hm-wrap">
          <h2 id="how-h" className="hm-h2">
            Ba bước cho mỗi lượt nói
          </h2>
          <ol className="hm-steps">
            <li>
              <h3>Chọn đề và nói</h3>
              <p>Đề theo band A1–C2. Ghi âm ngay trên trình duyệt, hoặc tải tệp lên.</p>
            </li>
            <li>
              <h3>Xem báo cáo</h3>
              <p>Năm tiêu chí CEFR, từng từ chưa rõ. Bấm vào là nghe lại đúng giây đó.</p>
            </li>
            <li>
              <h3>Giảng viên xác nhận</h3>
              <p>Kết quả chỉ được tính khi giảng viên nghe lại và đồng ý.</p>
            </li>
          </ol>
        </div>
      </section>

      <section className="hm-section hm-fade-section" id="scaffolding-method" aria-labelledby="fade-h">
        <div className="hm-wrap">
          <h2 id="fade-h" className="hm-h2">
            Gợi ý ít dần, đến khi bạn tự nói được
          </h2>
          <ol className="hm-fade" lang="en">
            <li style={css({ "--hint": "100%" })}>
              <p className="hm-fade-label" lang="vi">
                <b>Câu mẫu</b>
                <span>Nghe và nhắc lại</span>
              </p>
              <p className="hm-fade-line">I like my neighborhood because the people are friendly.</p>
            </li>
            <li style={css({ "--hint": "60%" })}>
              <p className="hm-fade-label" lang="vi">
                <b>Khung câu</b>
                <span>Điền phần còn trống</span>
              </p>
              <p className="hm-fade-line">
                I like my <i></i> because <i></i> are <i></i>.
              </p>
            </li>
            <li style={css({ "--hint": "25%" })}>
              <p className="hm-fade-label" lang="vi">
                <b>Từ khoá</b>
                <span>Tự ghép thành câu</span>
              </p>
              <p className="hm-fade-line hm-fade-keys">
                <span>neighborhood</span>
                <span>people</span>
                <span>friendly</span>
              </p>
            </li>
            <li style={css({ "--hint": "0%" })}>
              <p className="hm-fade-label" lang="vi">
                <b>Tự do</b>
                <span>Không còn gợi ý</span>
              </p>
              <p className="hm-fade-line hm-fade-free" lang="vi">
                <Icon name="mic" /> Bạn tự nói
              </p>
            </li>
          </ol>
        </div>
      </section>

      <section className="hm-section" id="for-teachers" aria-labelledby="teach-h">
        <div className="hm-wrap hm-teach">
          <div className="hm-teach-copy">
            <h2 id="teach-h" className="hm-h2">
              Giảng viên giữ quyết định cuối
            </h2>
            <ul className="hm-ticks">
              <li>
                <Icon name="headphones" />{" "}
                <span>
                  <b>Hàng đợi duyệt bài.</b> Nghe lại, giữ hoặc sửa band.
                </span>
              </li>
              <li>
                <Icon name="pencil" />{" "}
                <span>
                  <b>Soạn bài nhanh.</b> Một đoạn văn mẫu thành bài học 5–7 bước.
                </span>
              </li>
              <li>
                <Icon name="users" />{" "}
                <span>
                  <b>Theo dõi cả lớp.</b> Thấy ai tiến bộ, không xếp hạng.
                </span>
              </li>
            </ul>
            <a className="hm-link" href="/login">
              Đăng nhập cho giảng viên <Icon name="arrow-right" />
            </a>
          </div>
          <div className="hm-queue" aria-hidden="true">
            <div className="hm-queue-head">
              <b>Hàng đợi duyệt</b>
              <span className="hm-demo-tag">Ví dụ</span>
            </div>
            {QUEUE.map(([who, topic, band, state, label]) => (
              <div key={who} className="hm-queue-row">
                <span className="hm-q-id">{who}</span>
                <span className="hm-q-topic">{topic}</span>
                <span className="hm-q-band">{band}</span>
                <span className={`hm-q-state ${state}`}>{label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="hm-section hm-principles-section" id="principles" aria-labelledby="principles-h">
        <div className="hm-wrap">
          <h2 id="principles-h" className="hm-h2">
            Minh bạch về công nghệ, đặt người học làm trung tâm
          </h2>
          <ul className="hm-values" aria-label="Cam kết">
            {["Đánh giá công bằng", "Có giảng viên kiểm chứng", "Tôn trọng sự đa dạng", "Bảo vệ dữ liệu"].map((t) => (
              <li key={t}>
                <Icon name="check" /> {t}
              </li>
            ))}
          </ul>
          {/* Each card shows its promise working; the numbers are an example, said so. */}
          <div className="hm-pillars">
            <Pillar color="brand" icon="chart" tag="Năng lực thực tế" title="Biết rõ trình độ và kỹ năng cần cải thiện">
              <div className="hm-demo-row">
                <span>Trình độ CEFR</span>
                <span className="hm-demo-tag">Ví dụ</span>
              </div>
              <p className="hm-level">
                <b>B1</b>
                <span>3,48 / 6,0</span>
              </p>
              <Scale className="hm-scale" />
              <ul className="hm-skills">
                <Skill icon="mic" name="Phát âm" pct={82} />
                <Skill icon="trend" name="Trôi chảy" pct={78} />
                <Skill icon="book-open" name="Từ vựng" pct={75} />
                <Skill icon="layers" name="Ngữ pháp" pct={72} />
                <Skill icon="path" name="Mạch lạc" pct={80} />
              </ul>
            </Pillar>
            <Pillar color="ok" icon="cap" tag="Giảng viên đồng hành" title="AI hỗ trợ đánh giá, giảng viên kiểm chứng">
              <div className="hm-demo-row">
                <span>Quy trình đánh giá</span>
                <span className="hm-demo-tag">AI + Giảng viên</span>
              </div>
              <ol className="hm-flow">
                <li className="done">
                  <Icon name="chip" />
                  <span>
                    <b>AI đánh giá</b>
                    <small>Nhận diện kỹ năng trong bài nói</small>
                  </span>
                </li>
                <li className="done">
                  <Icon name="headphones" />
                  <span>
                    <b>Giảng viên xem xét</b>
                    <small>Nghe lại bài nói, giữ hoặc sửa band</small>
                  </span>
                </li>
                <li className="final">
                  <Icon name="shield" />
                  <span>
                    <b>Xác nhận kết quả</b>
                    <small>Kết quả được tính sau bước này</small>
                  </span>
                  <em>B1</em>
                </li>
              </ol>
            </Pillar>
            <Pillar color="blue" icon="headphones" tag="Công bằng ngôn ngữ" title="Tôn trọng chất giọng riêng, chú trọng giao tiếp hiệu quả">
              <div className="hm-demo-row">
                <span>Phân tích bài nói</span>
                <span className="hm-demo-tag">Ví dụ</span>
              </div>
              <div className="hm-player" aria-hidden="true">
                <span className="hm-play">
                  <Icon name="play" />
                </span>
                <span className="hm-mini-wave">
                  {MINI_WAVE.map((h, i) => (
                    <i key={i} style={css({ "--h": `${h}%` })}></i>
                  ))}
                </span>
                <span className="hm-player-time">0:14</span>
              </div>
              <ul className="hm-skills">
                <Skill icon="chat" name="Độ rõ nghĩa" pct={96} />
                <Skill icon="trend" name="Độ trôi chảy" pct={92} />
              </ul>
              <p className="hm-pillar-note">
                <Icon name="info" /> Chấm theo khả năng truyền đạt, không bắt bạn nói giống một giọng mẫu.
              </p>
            </Pillar>
            <Pillar color="violet" icon="lock" tag="Quyền riêng tư" title="Minh bạch dữ liệu, bạn nắm quyền kiểm soát">
              <ul className="hm-rights">
                <Item icon="download" title="Tải dữ liệu học tập" text="Bản ghi và kết quả, bất kỳ lúc nào" />
                <Item icon="users" title="Chỉ bạn và giảng viên" text="Không ai khác nghe được bản ghi" />
                <Item icon="trash" title="Xoá dữ liệu" text="Báo quản trị viên trung tâm là xoá" />
              </ul>
              <p className="hm-chips">
                <span>
                  <Icon name="check" /> Dữ liệu cá nhân
                </span>
                <span>
                  <Icon name="check" /> Không chia sẻ bên thứ ba
                </span>
              </p>
            </Pillar>
          </div>
        </div>
      </section>

      <section className="hm-section hm-faq-section" id="faq" aria-labelledby="faq-h">
        <div className="hm-wrap hm-faq">
          <h2 id="faq-h" className="hm-h2">
            Câu hỏi thường gặp
          </h2>
          <div className="hm-faq-list">
            <Faq q="Bài nói dài bao lâu, chấm những gì?">
              Từ {minDuration} đến {maxDuration} giây, tệp tối đa {maxMib} MiB. Máy ước lượng một band tổng và bằng chứng
              theo năm tiêu chí: vốn từ, độ chính xác, độ trôi chảy, mạch lạc và phát âm.
            </Faq>
            <Faq q="Có cần cài phần mềm không?">
              Không. Chrome, Edge, Firefox hay Safari trên máy tính hoặc điện thoại đều dùng được. Ghi âm trực tiếp hoặc
              tải tệp có sẵn.
            </Faq>
            <Faq q="Ai nghe được bản ghi của tôi?">
              Chỉ bạn và giảng viên của trung tâm. Bạn tải về được bất kỳ lúc nào; muốn xoá thì báo quản trị viên trung
              tâm.
            </Faq>
          </div>
        </div>
      </section>

      <section className="hm-cta" aria-labelledby="cta-h">
        <div className="hm-wrap hm-cta-inner">
          <h2 id="cta-h">Bắt đầu lượt nói đầu tiên của bạn.</h2>
          <a className="hm-btn hm-btn-light" href="/signup">
            Đăng ký miễn phí <Icon name="arrow-right" />
          </a>
        </div>
      </section>
    </div>
  );
}
