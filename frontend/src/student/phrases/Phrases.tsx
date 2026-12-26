// The phrase book (D070): today's few cards, then every card with its box. A card shows
// the phrase, its meaning and the sentence of the upgraded answer that used it; the
// learner says a sentence of their own, then says whether it came. The server moves the
// card (coach/phrasebook.py) and keeps its box in a review item (D104); nothing here
// records or scores.
import { usePhraseBook } from "./usePhraseBook";
import { Icon } from "../../ui/Icon";
import { Ipa } from "../../ui/Ipa";
import { speakHtml } from "../legacy";
import { BOX_TEXT, dueDay, type PhraseBook, type PhraseCard } from "./model";

/** A play button drawn by the browser's voice (shadow.js); empty when there is no voice. */
function Speak({ text, label = "" }: { text: string; label?: string }) {
  return <span className="pr-speak-buttons" style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: speakHtml(text, label, 0) }} />;
}

export function Phrases() {
  const { query, review } = usePhraseBook();
  const book = query.data;

  return (
    <>
      <p className="crumb">
        <a href="/practice">← Lộ trình</a>
      </p>
      <div id="phrases">
        <div className="page-head">
          <h1>
            <span className="head-icon">
              <Icon name="book-open" />
            </span>
            Sổ cụm từ
          </h1>
          <p className="lede">
            Cụm từ lấy từ các bản nâng cấp bài nói của bạn. Mỗi ngày ôn vài cụm: tự nói một câu của riêng bạn có dùng cụm đó, rồi tự đánh giá. Nhớ thì cụm quay lại thưa dần, quên thì quay lại ngày mai.
          </p>
        </div>

        <section className="card phrase-today" id="phrase-today" aria-labelledby="phrase-today-h">
          <h2 id="phrase-today-h">Hôm nay</h2>
          <div id="phrase-today-body">
            {query.isError ? (
              <p className="error">Không tải được sổ cụm từ. Hãy tải lại trang sau ít phút.</p>
            ) : !book ? (
              <div className="skeleton skeleton-block" />
            ) : (
              <Today book={book} queue={book.due} busy={review.isPending} onReview={(key, remembered) => review.mutate({ key, remembered })} />
            )}
          </div>
        </section>

        {book && book.total > 0 && (
          <section className="card" id="phrase-all" aria-labelledby="phrase-all-h">
            <h2 id="phrase-all-h">Tất cả cụm từ</h2>
            <div id="phrase-all-body">
              <p className="muted">
                {book.total} cụm, đã thuộc {book.learned} (ôn đúng ba lần liền trở lên).
              </p>
              <ul className="phrase-list">
                {book.cards.map((c) => (
                  <li key={c.key}>
                    <span lang="en">
                      <b>{c.phrase}</b>
                    </span>{" "}
                    <Ipa text={c.ipa} />{" "}
                    <span className="muted">{c.meaning_vi}</span>
                    <span className="phrase-box" data-box={c.box}>
                      {BOX_TEXT[c.box] ?? ""} · {dueDay(c.due)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}
      </div>
    </>
  );
}

function Today({
  book,
  queue,
  busy,
  onReview,
}: {
  book: PhraseBook;
  queue: PhraseCard[];
  busy: boolean;
  onReview: (key: string, remembered: boolean) => void;
}) {
  if (!book.total) {
    return (
      <div className="empty-state">
        <h3>Sổ còn trống</h3>
        <p>
          Mở báo cáo một bài đánh giá đã có kết quả, bấm <b>Xem bài của tôi ở band cao hơn</b>: các cụm từ AI gợi ý sẽ vào đây.{" "}
          <a href="/my-responses">Bài đã nộp</a>
        </p>
      </div>
    );
  }
  const [card] = queue;
  if (!card) {
    return (
      <p className="phrase-done">
        <Icon name="check-circle" /> Xong phần hôm nay. Đã thuộc <b>{book.learned}</b>/{book.total} cụm.
      </p>
    );
  }
  return (
    <>
      <p className="muted">
        Còn <b>{queue.length}</b> cụm hôm nay (tối đa {book.per_day} mỗi ngày).
      </p>
      <article className="phrase-card">
        <p className="phrase-text" lang="en">
          <b>{card.phrase}</b> <Ipa text={card.ipa} /> <Speak text={card.phrase} />
        </p>
        <p className="phrase-meaning">{card.meaning_vi}</p>
        {card.example && (
          <details className="phrase-example">
            <summary>Câu mẫu trong bài của bạn</summary>
            <p lang="en">
              {card.example} <Speak text={card.example} />
            </p>
            <Ipa text={card.example_ipa} />
          </details>
        )}
        <p className="muted small-note">Nói to một câu của riêng bạn có dùng cụm này, về chủ đề bất kỳ.</p>
        <div className="button-row">
          <button type="button" className="button" data-key={card.key} disabled={busy} onClick={() => onReview(card.key, true)}>
            Nói được
          </button>
          <button type="button" className="button secondary" data-key={card.key} disabled={busy} onClick={() => onReview(card.key, false)}>
            Chưa nhớ
          </button>
        </div>
      </article>
    </>
  );
}
