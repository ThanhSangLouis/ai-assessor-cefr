"""Turn measurements into sentences a student can act on. FR-25 and FR-26.

Two rules shape everything here, and both exist because the easy version of
this module is actively harmful.

**A sentence with no evidence does not get written.** It is trivial to generate
four fluent sentences for any recording; it is the fluency that makes them
dangerous, because a student cannot tell a measured claim from a generated one.
So every comment carries the ids of the evidence it stands on, and a report with
three honest sentences beats one with four where the fourth is decoration.

**Priorities come from the model's own arithmetic, not from an opinion.** The
scorer is linear: the predicted score is `intercept + Σ coef_i · z_i`. So the
measurement dragging a response down the most is simply the one with the most
negative `coef_i · z_i`, expressed in points on the 0-6 scale. That number is
shown to the teacher. Nothing here invents a pedagogical theory -- it reports
which measurement the model itself weighted against this speaker.

Note on what this is NOT: `docs/plan/SPEC_HOAN_THIEN.md` originally described
picking the feature furthest from the median of the band above. That needs
per-band feature distributions, which the artifact does not carry. Using the
model's own contribution answers the same question -- "what is costing this
speaker points" -- with data we actually have, instead of inventing medians.
"""

from __future__ import annotations

from dataclasses import dataclass

from aicefr.contracts import (
    Comment,
    Criterion,
    Evidence,
    EvidenceKind,
    FeatureSet,
    Priority,
    ReasonCode,
)

# Below this, the report stops making claims about the speaker. FR-26 AC-26.3.
LOW_CONFIDENCE = 0.50

MAX_PRIORITIES = 2

# A measurement has to cost at least this many points before it is worth telling
# somebody to work on it. Without a floor, every report ends with two priorities
# even when the speaker is doing fine -- and advice that appears whatever you do
# is advice nobody acts on.
MIN_IMPACT = 0.05


@dataclass(frozen=True)
class Advice:
    """What to say when a given measurement is what is holding a speaker back."""

    text: str
    criterion: Criterion


# Only measurements a student can actually change appear here. `total_dur` and
# `n_words` are two views of "say more", so they share one piece of advice
# rather than producing two priorities that mean the same thing.
ADVICE: dict[str, Advice] = {
    "vad_pause_per_min": Advice(
        "Trước khi nói lại, ghi ra hai ý chính. Dùng “Another reason is …” để chuyển ý khi bí từ.",
        Criterion.FLUENCY,
    ),
    "vad_long_pause_ratio": Advice(
        "Nghe lại chỗ bạn dừng lâu. Thử chia câu đó thành hai câu ngắn rồi nói lại.",
        Criterion.FLUENCY,
    ),
    "vad_silence_ratio": Advice(
        "Thử chuẩn bị câu mở đầu trước khi ghi âm. Nói xong ý đầu, thêm một ví dụ.",
        Criterion.FLUENCY,
    ),
    "words_per_sec": Advice(
        "Thử nói lại từng cụm ngắn, ngắt hơi ở cuối mỗi ý. Giữ tốc độ bạn thấy thoải mái.",
        Criterion.FLUENCY,
    ),
    "vad_articulation_rate": Advice(
        "Chọn một câu dài, nghe lại rồi nói theo từng cụm. Chú ý đọc rõ từng từ.",
        Criterion.PHONOLOGY,
    ),
    "n_words": Advice(
        "Thêm một lý do với “because …”, rồi kể một ví dụ bắt đầu bằng “For example, …”.",
        Criterion.COHERENCE,
    ),
    "ttr": Advice(
        "Chọn một từ bạn dùng nhiều lần. Thử diễn đạt lại một câu bằng từ khác cùng nghĩa.",
        Criterion.RANGE,
    ),
    "log_uniq": Advice(
        "Thử thêm một chi tiết cụ thể. Ví dụ, thay “I like it” bằng “I enjoy reading it”.",
        Criterion.RANGE,
    ),
    "mean_word_len": Advice(
        "Chọn từ sát nghĩa hơn. Khi tả một cuốn sách hay, thử “an engaging book” "
        "thay cho “a good book”.",
        Criterion.RANGE,
    ),
    "asr_conf_mean": Advice(
        "Nghe lại những từ được đánh dấu. Nếu có tiếng ồn, thử ghi âm ở nơi yên tĩnh hơn.",
        Criterion.PHONOLOGY,
    ),
    "asr_conf_geo": Advice(
        "Nghe lại những từ được đánh dấu. Nếu có tiếng ồn, thử ghi âm ở nơi yên tĩnh hơn.",
        Criterion.PHONOLOGY,
    ),
}


def _refs(evidence: list[Evidence], *kinds: str, criterion: Criterion | None = None) -> list[str]:
    """Ids of evidence of the requested kinds (and criterion, when given)."""
    out = []
    for e in evidence:
        if kinds and e.kind not in kinds:
            continue
        if criterion is not None and e.criterion is not criterion:
            continue
        if e.evidence_id:
            out.append(e.evidence_id)
    return out


class CommentBuilder:
    """Builds the sentences and the practice priorities of one report."""

    def __init__(self, low_confidence: float = LOW_CONFIDENCE) -> None:
        self.low_confidence = low_confidence

    # ---------- FR-25 ----------

    def comments(
        self,
        features: FeatureSet,
        evidence: list[Evidence],
        confidence: float | None,
        reasons: list[ReasonCode],
    ) -> list[Comment]:
        """Up to four sentences. Fewer when the measurements are not there."""
        out: list[Comment] = []

        pause_refs = _refs(evidence, EvidenceKind.PAUSE)
        pauses = features.value_of("vad_pause_per_min")
        if pauses is not None and pause_refs:
            out.append(
                Comment(
                    criterion=Criterion.FLUENCY,
                    text="Nghe lại chỗ ngừng. Thử nói liền các từ trong cùng một cụm ý.",
                    evidence_refs=pause_refs,
                )
            )

        lex_refs = _refs(evidence, EvidenceKind.LEXICAL)
        ttr = features.value_of("ttr")
        total = features.value_of("n_words")
        if ttr is not None and total and lex_refs:
            out.append(
                Comment(
                    criterion=Criterion.RANGE,
                    text=(
                        f"Bạn dùng khoảng {ttr * total:.0f} từ khác nhau trong {total:.0f} từ."
                        " Hãy xem lại những từ lặp để tìm cách diễn đạt khác khi cần."
                    ),
                    evidence_refs=lex_refs,
                )
            )

        words, wps = features.value_of("n_words"), features.value_of("words_per_sec")
        dur = features.value_of("total_dur")
        if words is not None and wps is not None and dur is not None:
            # This one stands on the measurements themselves rather than on an
            # excerpt, so it cites whatever evidence is present. If the report
            # has no evidence at all, the sentence is not written.
            any_ref = _refs(evidence)
            if any_ref:
                out.append(
                    Comment(
                        # Speed is fluency. Length is not coherence (D061).
                        criterion=Criterion.FLUENCY,
                        text=(
                            f"Bạn nói {words:.0f} từ trong {dur:.0f} giây,"
                            f" khoảng {wps * 60:.0f} từ mỗi phút."
                        ),
                        evidence_refs=any_ref[:1],
                    )
                )

        # D061: the kinds of connectors, never their rate, and no claim about
        # whether they join the right ideas -- the machine cannot hear that.
        conn_refs = _refs(evidence, EvidenceKind.CONNECTOR)
        if conn_refs:
            out.append(
                Comment(
                    criterion=Criterion.COHERENCE,
                    text=(
                        "Dùng “for example” để nêu ví dụ. Dùng “however” khi hai ý trái ngược nhau."
                    ),
                    evidence_refs=conn_refs,
                )
            )

        conf_refs = _refs(evidence, EvidenceKind.LOW_CONFIDENCE_WORD)
        if confidence is not None and confidence < self.low_confidence:
            out.append(
                Comment(
                    criterion=None,
                    text=(
                        "Máy nghe chưa rõ nhiều chỗ trong bài, nên bài cần giảng viên xác nhận"
                        " trước khi bạn dùng điểm này."
                    ),
                    evidence_refs=conf_refs or _refs(evidence)[:1],
                )
            )
        elif ReasonCode.ASR_VERSION_MISMATCH in reasons:
            out.append(
                Comment(
                    criterion=None,
                    text=(
                        # SCRUM-195: the cause stays on the reason code, which
                        # the teacher and the administrator read. A learner
                        # needs to know what happens to the score, not why.
                        "Điểm bài này chỉ để tham khảo và đã được chuyển giảng viên duyệt."
                    ),
                    evidence_refs=_refs(evidence)[:1],
                )
            )

        # The invariant FR-25 exists for. Kept as a filter rather than an
        # assertion: a missing citation must cost the sentence, not the report.
        return [c for c in out if c.evidence_refs]

    # ---------- FR-26 ----------

    def priorities(
        self,
        contributions: dict[str, float],
        confidence: float | None,
    ) -> list[Priority]:
        """At most two things to practise, ranked by what the model penalised.

        `contributions` comes from the scorer through the port, in points on the
        0-6 scale; negative means the measurement cost the speaker points.

        Returns nothing when confidence is low: advice derived from a
        measurement the system does not trust is worse than silence, because
        the student cannot tell the difference.
        """
        if confidence is not None and confidence < self.low_confidence:
            return []

        scored: list[Priority] = []
        seen: set[str] = set()
        for name, impact in contributions.items():
            advice = ADVICE.get(name)
            if advice is None or impact >= -MIN_IMPACT:
                continue
            if advice.text in seen:  # two measurements, one piece of advice
                continue
            seen.add(advice.text)
            scored.append(
                Priority(feature_name=name, text=advice.text, impact=round(abs(impact), 3))
            )

        scored.sort(key=lambda p: p.impact, reverse=True)
        return scored[:MAX_PRIORITIES]
