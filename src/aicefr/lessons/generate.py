"""Build a lesson from one model text and a few key words (D025).

The teacher writes a short model text, picks the key words and a free-speaking
prompt; this module lays out the four-stage ladder by fixed rules. No language
model writes any content: every sentence a learner sees comes from the
teacher's text or from the templates below, and the teacher edits all of it
before publishing.

Support fades with the band (Kalyuga et al. 2003: help that serves a beginner
gets in the way of a stronger speaker):

    A1  read aloud, repeat, key words, [picture], [starter], free in two short rounds
    A2  read aloud, repeat, gap, key words, [picture], [starter], outline, free (2 rounds)
    B1  read aloud, look up, key words, [picture], [starter], outline, free (3 rounds)
    B2+ read aloud, look up, key words, outline, free (3 rounds)

D113: a picture to describe and a sentence frame are the two gentlest guided
steps, so a lesson that has one of them never jumps from one sentence straight
to a long talk; lessons alternate between them so the ladder does not look the
same every time. A1 and A2 are marked on the easy thresholds, need 60 % of
their steps rather than 80 %, and talk freely in two rounds instead of three.

Planning time shrinks the same way (60, 30, 15 seconds) and the free talk grows
longer, repeated in rounds with shrinking time (4/3/2).
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from aicefr.contracts import Band, Criterion, Mission, MissionKind
from aicefr.lessons.model import Lesson, Step, StepKind, Strictness
from aicefr.lessons.text import find_phrase, phrase_tokens, tokens

# Words per minute a learner at each band can comfortably read aloud; used to
# size the recording window of a reading step. Conservative on purpose.
# D059: A1 reads slower and gets more time to prepare than A2; C1 and C2 read
# faster, prepare less and speak longer than B2. Same shape, extended both ways.
READING_WPM = {Band.A1: 60, Band.A2: 80, Band.B1: 100, Band.B2: 120, Band.C1: 135, Band.C2: 150}
PREP_SECONDS = {Band.A1: 90, Band.A2: 60, Band.B1: 30, Band.B2: 15, Band.C1: 10, Band.C2: 5}
OUTLINE_SECONDS = {
    Band.A1: (20, 45),
    Band.A2: (30, 60),
    Band.B1: (45, 75),
    Band.B2: (60, 90),
    Band.C1: (75, 120),
    Band.C2: (90, 150),
}
FREE_ROUNDS = {
    Band.A1: [30, 25, 20],
    Band.A2: [45, 35, 25],
    Band.B1: [60, 45, 35],
    Band.B2: [90, 70, 50],
    Band.C1: [120, 90, 70],
    Band.C2: [150, 120, 90],
}
# D113: the two lowest bands talk in two shorter rounds, marked on time alone.
LADDER_ROUNDS = {Band.A1: [30, 20], Band.A2: [40, 30]}
EASY_BANDS = frozenset({Band.A1, Band.A2})
# Share of steps a lesson needs (besides the free step): lower where a learner
# is most likely to stumble on one step and should not be stuck behind it.
PASS_RATIO = {Band.A1: 0.6, Band.A2: 0.6}
DEFAULT_PASS_RATIO = 0.8
# Picture and sentence-frame steps are offered up to B1; above that the
# support gets in the way (Kalyuga et al. 2003).
SCAFFOLD_BANDS = frozenset({Band.A1, Band.A2, Band.B1})


@dataclass(frozen=True)
class PictureSpec:
    """A picture to describe: a lesson-art key (`art:<name>`) or an uploaded media key."""

    image: str
    alt: str
    words: tuple[str, ...]
    question: str = "What can you see in the picture?"


@dataclass(frozen=True)
class StarterSpec:
    """A question answered from a sentence frame, with words worth using."""

    question: str
    frame: str
    keywords: tuple[str, ...] = ()


def picture_step(band: Band, spec: PictureSpec) -> Step:
    a1 = band is Band.A1
    return Step(
        kind=StepKind.PICTURE,
        instruction=(
            "Nhìn tranh và tả những gì bạn thấy bằng vài câu ngắn. Dùng các từ trong ngân "
            "hàng từ; nói thành câu, đừng chỉ đọc danh sách từ."
        ),
        text=spec.question,
        hint_words=list(spec.words),
        use_at_least=2 if a1 else 3,
        image=spec.image,
        image_alt=spec.alt,
        min_seconds=10 if a1 else (15 if band is Band.A2 else 20),
        max_seconds=45 if a1 else 60,
        strictness=Strictness.EASY if band in EASY_BANDS else Strictness.NORMAL,
    )


def starter_step(band: Band, spec: StarterSpec) -> Step:
    a1 = band is Band.A1
    return Step(
        kind=StepKind.STARTER,
        instruction=(
            "Trả lời câu hỏi, bắt đầu bằng khung câu cho sẵn rồi nói tiếp bằng lời của bạn. "
            "Thêm một lý do hay một ví dụ."
        ),
        text=spec.question,
        starter=spec.frame,
        keywords=list(spec.keywords),
        min_words=5 if a1 else (7 if band is Band.A2 else 10),
        max_seconds=30 if a1 else 40,
        strictness=Strictness.EASY if band in EASY_BANDS else Strictness.NORMAL,
    )


MARKERS = {
    Band.A1: [["first"], ["then", "and"], ["finally"]],
    Band.A2: [["first", "firstly"], ["then", "next", "after that"], ["finally", "in the end"]],
    Band.B1: [
        ["first", "to begin with"],
        ["after that", "then", "next"],
        ["finally", "in the end"],
    ],
    Band.B2: [
        ["first of all", "to begin with", "firstly"],
        ["on the other hand", "however", "although"],
        ["as a result", "in conclusion", "overall"],
    ],
    Band.C1: [
        ["to begin with", "first and foremost", "it is worth noting that"],
        ["admittedly", "nevertheless", "on the contrary"],
        ["consequently", "taking everything into account", "all things considered"],
    ],
    Band.C2: [
        ["to set the scene", "first and foremost", "at the outset"],
        ["granted", "be that as it may", "by the same token"],
        ["in the final analysis", "it follows that", "all things considered"],
    ],
}
OUTLINE_POINTS = {
    Band.A1: ["Đó là gì", "Một hai chi tiết", "Bạn thích hay không"],
    Band.A2: ["Nói đó là gì, ở đâu", "Kể hai hay ba chi tiết", "Nói cảm nghĩ của bạn"],
    Band.B1: ["Mở đầu: chuyện gì, khi nào", "Diễn biến theo thứ tự", "Kết thúc và cảm nghĩ"],
    Band.B2: ["Nêu quan điểm", "Một lý do và một ví dụ", "Một ý phản biện", "Kết luận"],
    Band.C1: [
        "Đặt vấn đề và nêu lập trường",
        "Hai lý lẽ có dẫn chứng",
        "Phản biện và bác bỏ",
        "Kết luận có hàm ý",
    ],
    Band.C2: [
        "Đặt vấn đề trong bối cảnh rộng",
        "Lập luận nhiều tầng, có sắc thái",
        "Cân nhắc quan điểm trái chiều",
        "Tổng hợp và kết luận thuyết phục",
    ],
}

_SENTENCE = re.compile(r"(?<=[.!?])\s+")


def sentences(text: str) -> list[str]:
    return [s.strip() for s in _SENTENCE.split(" ".join(text.split())) if s.strip()]


def _keyword_hits(sentence: str, keywords: list[str]) -> list[str]:
    said = tokens(sentence)
    return [k for k in keywords if find_phrase(said, phrase_tokens(k)) is not None]


def _ranked(text: str, keywords: list[str]) -> list[tuple[str, list[str]]]:
    """Sentences with the key words they contain, most key words first, then shorter."""
    found = [(s, _keyword_hits(s, keywords)) for s in sentences(text)]
    return sorted(found, key=lambda x: (-len(x[1]), len(tokens(x[0]))))


def _blank(sentence: str, words: list[str]) -> tuple[str, list[str]]:
    """Replace the first occurrence of each single key word with a blank, in text order."""
    out = sentence
    blanked: list[tuple[int, str]] = []
    for w in words:
        if " " in w.strip():
            continue  # a blank stands for one word
        m = re.search(rf"\b{re.escape(w)}\b", out, flags=re.IGNORECASE)
        if m:
            blanked.append((m.start(), m.group(0)))
            out = out[: m.start()] + "___" + out[m.end() :]
    blanked.sort()
    return out, [w for _, w in blanked]


def build_lesson(
    title: str,
    band: Band,
    model_text: str,
    keywords: list[str],
    free_prompt: str,
    criterion: Criterion | None = None,
    summary: str = "",
    picture: PictureSpec | None = None,
    starter: StarterSpec | None = None,
) -> Lesson:
    """Lay out the ladder for one lesson. Every field stays editable afterwards."""
    text = " ".join(model_text.split())
    kws = [k for k in (" ".join(k.split()) for k in keywords) if k]
    ranked = _ranked(text, kws)
    words = len(tokens(text))
    read_seconds = max(15, min(180, round(words / READING_WPM[band] * 60 * 1.6) + 5))
    easy = band in EASY_BANDS
    loose = Strictness.EASY if easy else Strictness.NORMAL

    steps: list[Step] = [
        Step(
            kind=StepKind.READ_ALOUD,
            instruction=(
                "Nghe giọng mẫu (nếu có) rồi đọc to cả đoạn. Từ gợi ý được tô đậm; "
                "đọc rõ, đúng nhịp, không cần nhanh."
            ),
            text=text,
            hint_words=kws,
            max_seconds=read_seconds,
            strictness=Strictness.EASY if band is Band.A1 else Strictness.NORMAL,
        )
    ]

    # Sentences already given a step, as the teacher wrote them: a gap step
    # stores its sentence with blanks, so its text alone does not tell.
    used: set[str] = set()
    if easy and ranked:
        # The shortest sentence with a key word: a beginner repeats one idea.
        sentence = min(ranked[: max(1, len(ranked) // 2)], key=lambda x: len(tokens(x[0])))[0]
        used.add(sentence)
        steps.append(
            Step(
                kind=StepKind.REPEAT,
                instruction="Nghe câu mẫu một lần rồi nhắc lại. Lần thứ hai thử không nhìn chữ.",
                text=sentence,
                max_seconds=max(8, min(30, len(tokens(sentence)) + 5)),
                strictness=loose,
            )
        )

    if band is Band.A2:
        fillable = [(s, hits) for s, hits in ranked if any(" " not in h for h in hits)]
        # A sentence not used yet when there is one, so the ladder covers more
        # of the text and more of its key words.
        candidates = [c for c in fillable if c[0] not in used] or fillable
        if candidates:
            gap_sentence, hits = candidates[0]
            used.add(gap_sentence)
            gapped, answers = _blank(gap_sentence, hits[:3])
            distractors = [k for k in kws if k not in answers and " " not in k][:2]
            steps.append(
                Step(
                    kind=StepKind.GAP,
                    instruction=(
                        "Đọc to câu, tự điền từ vào chỗ trống. Chọn từ trong ngân hàng từ; "
                        "có từ không dùng đến."
                    ),
                    text=gapped,
                    answers=answers,
                    hint_words=answers + distractors,
                    max_seconds=max(10, min(40, len(tokens(gap_sentence)) + 8)),
                )
            )

    used.add(text)
    if not easy:
        look = next(((s, h) for s, h in ranked if len(h) >= 2 and s not in used), None) or next(
            ((s, h) for s, h in ranked if s not in used), None
        )
        if look:
            n = len(tokens(look[0]))
            steps.append(
                Step(
                    kind=StepKind.LOOK_UP,
                    instruction=(
                        "Đọc câu trong lúc nó còn hiện. Khi chữ ẩn đi, nhìn lên và nói lại câu."
                    ),
                    text=look[0],
                    show_seconds=max(4, min(10, round(n * 0.6))),
                    max_seconds=max(8, min(30, n + 6)),
                )
            )

    take = 2 if band is Band.A1 else 3
    chosen = [k for k in kws if " " not in k][:take] or kws[:take]
    if chosen:
        steps.append(
            Step(
                kind=StepKind.KEYWORDS,
                instruction=(
                    "Nói một hay hai câu của riêng bạn có các từ dưới đây. Mọi dạng của từ "
                    "đều được tính (go, went, going)."
                ),
                keywords=chosen,
                min_words=len(chosen) + (3 if band is Band.A1 else 4),
                max_seconds=30,
                strictness=loose,
            )
        )

    if band in SCAFFOLD_BANDS:
        if picture:
            steps.append(picture_step(band, picture))
        if starter:
            steps.append(starter_step(band, starter))

    if band is not Band.A1:
        low, high = OUTLINE_SECONDS[band]
        steps.append(
            Step(
                kind=StepKind.OUTLINE,
                instruction=(
                    "Chuẩn bị trong thời gian cho phép, rồi nói theo dàn ý. Dùng từ nối để "
                    "chuyển ý" + (" và các từ của bài." if easy else ".")
                ),
                text=free_prompt,
                outline=OUTLINE_POINTS[band],
                markers=MARKERS[band],
                # A2 keeps the lesson's words at hand while it plans its talk.
                keywords=kws[:6] if easy else [],
                prep_seconds=PREP_SECONDS[band],
                min_seconds=low,
                max_seconds=high,
                strictness=loose,
            )
        )
    rounds = LADDER_ROUNDS.get(band, FREE_ROUNDS[band])
    steps.append(
        Step(
            kind=StepKind.FREE,
            instruction=(
                f"Nói tự do về đề dưới đây, {len(rounds)} lượt. Mỗi lượt ngắn hơn lượt trước: "
                "nói lại cùng nội dung, nhanh và ít ngừng hơn."
            ),
            text=free_prompt,
            rounds=rounds,
            max_seconds=rounds[0],
            strictness=loose,
        )
    )
    return Lesson(
        title=title,
        summary=summary,
        band=band,
        criterion=criterion,
        model_text=text,
        keywords=kws,
        steps=steps,
        pass_ratio=PASS_RATIO.get(band, DEFAULT_PASS_RATIO),
    )


def build_word_lesson(
    title: str,
    band: Band,
    keywords: list[str],
    free_prompt: str,
    criterion: Criterion | None = None,
    summary: str = "",
) -> Lesson:
    """A lesson with no model text: key words in threes, then free speech.

    For the words a class keeps leaving out (the insights screen): without a
    text there is nothing to read aloud, so the ladder starts at the guided
    rung and ends, like every lesson, in free speech.
    """
    kws = [k for k in (" ".join(k.split()) for k in keywords) if k]
    steps = [
        Step(
            kind=StepKind.KEYWORDS,
            instruction=(
                "Nói một hay hai câu của riêng bạn có các từ dưới đây. Mọi dạng của từ "
                "đều được tính (go, went, going)."
            ),
            keywords=group,
            min_words=len(group) + 4,
            max_seconds=30,
        )
        for group in (kws[i : i + 3] for i in range(0, len(kws), 3))
    ]
    reuse = kws[:6]
    need = min(3, len(reuse))
    steps.append(
        Step(
            kind=StepKind.FREE,
            instruction="Nói tự do về đề dưới đây, cố dùng lại các từ vừa luyện.",
            text=free_prompt,
            rounds=FREE_ROUNDS[band][:2],
            max_seconds=FREE_ROUNDS[band][0],
            # Measured, so "use the words again" is a promise the feedback keeps.
            missions=(
                [
                    Mission(
                        kind=MissionKind.USE_WORDS,
                        target=need,
                        label=f"Dùng lại ít nhất {need} từ vừa luyện",
                        words=tuple(reuse),
                    )
                ]
                if need
                else []
            ),
        )
    )
    return Lesson(
        title=title,
        summary=summary,
        band=band,
        criterion=criterion,
        keywords=kws,
        steps=steps,
    )
