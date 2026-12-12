"""D113: easier A1–B1 ladders, with a picture or a sentence frame between the
short guided steps and the long talk, and the sample path upgraded in place."""

from __future__ import annotations

from pathlib import Path

import pytest

from aicefr.contracts import Band
from aicefr.lessons.generate import PictureSpec, StarterSpec, build_lesson
from aicefr.lessons.model import Stage, StepKind, Strictness
from aicefr.lessons.scenes import SCENES, art_url
from aicefr.lessons.seed import SAMPLE_LAYOUT, sample_lessons
from aicefr.storage.db import set_setting
from aicefr.storage.lesson_repository import SETTING, LessonRepository

STATIC = Path(__file__).resolve().parents[1] / "src" / "aicefr" / "api" / "static"
TEXT = (
    "I live in a small apartment near the city center. My street is quiet, but there are "
    "many shops and a park nearby. I like my neighborhood because the people are friendly."
)
KEYWORDS = ["apartment", "quiet", "nearby", "neighborhood", "friendly"]
PICTURE = PictureSpec("art:street", "Một con phố", ("shops", "trees", "bus stop"))
STARTER = StarterSpec("Where do you live?", "I live", ("near",))


def all_sample_lessons():
    return [lesson for unit in sample_lessons().values() for lesson in unit]


@pytest.mark.unit
@pytest.mark.parametrize("band", [Band.A1, Band.A2, Band.B1])
def test_picture_and_frame_sit_between_the_short_steps_and_the_long_talk(band):
    lesson = build_lesson("Khu phố", band, TEXT, KEYWORDS, "Tả khu phố của bạn.",
                          picture=PICTURE, starter=STARTER)  # fmt: skip
    kinds = [s.kind for s in lesson.steps]

    picture = kinds.index(StepKind.PICTURE)
    starter = kinds.index(StepKind.STARTER)
    assert kinds.index(StepKind.KEYWORDS) < picture < starter
    assert starter < len(kinds) - 1 and kinds[-1] is StepKind.FREE
    if band is not Band.A1:  # A1 has no outline: the frame leads straight to free speech
        assert starter < kinds.index(StepKind.OUTLINE)
    step = lesson.steps[picture]
    assert step.stage is Stage.GUIDED
    assert step.image == "art:street" and step.hint_words == ["shops", "trees", "bus stop"]
    assert step.use_at_least == (2 if band is Band.A1 else 3)
    easy = band in (Band.A1, Band.A2)
    assert step.strictness is (Strictness.EASY if easy else Strictness.NORMAL)
    assert lesson.steps[-1].strictness is (Strictness.EASY if easy else Strictness.NORMAL)


@pytest.mark.unit
def test_above_b1_the_picture_and_frame_are_left_out():
    lesson = build_lesson("Khu phố", Band.B2, TEXT, KEYWORDS, "Tả khu phố của bạn.",
                          picture=PICTURE, starter=STARTER)  # fmt: skip
    kinds = {s.kind for s in lesson.steps}
    assert StepKind.PICTURE not in kinds and StepKind.STARTER not in kinds


@pytest.mark.unit
def test_a2_outline_keeps_the_lesson_words_at_hand():
    lesson = build_lesson("Khu phố", Band.A2, TEXT, KEYWORDS, "Tả khu phố của bạn.")
    outline = next(s for s in lesson.steps if s.kind is StepKind.OUTLINE)
    assert outline.keywords == KEYWORDS


@pytest.mark.unit
def test_every_sample_lesson_up_to_a2_climbs_from_a_model():
    for lesson in all_sample_lessons():
        if lesson.band in (Band.A1, Band.A2):
            first = lesson.steps[0].kind
            assert first is StepKind.READ_ALOUD, lesson.lesson_id
            assert lesson.pass_ratio == 0.6
            assert len(lesson.steps[-1].round_limits()) == 2


@pytest.mark.unit
def test_consecutive_a1_a2_lessons_do_not_all_climb_the_same_ladder():
    ladders = [
        tuple(s.kind for s in lesson.steps)
        for lesson in all_sample_lessons()
        if lesson.band in (Band.A1, Band.A2)
    ]
    assert len(set(ladders)) >= 6
    guided = [set(ladder) for ladder in ladders]
    assert sum(StepKind.PICTURE in g for g in guided) >= 8
    assert sum(StepKind.STARTER in g for g in guided) >= 6


@pytest.mark.unit
def test_every_sample_picture_is_shipped_art_with_a_description():
    pictures = [s for lesson in all_sample_lessons() for s in lesson.steps
                if s.kind is StepKind.PICTURE]  # fmt: skip
    assert pictures
    for step in pictures:
        url = art_url(step.image)
        assert url and (STATIC / url.removeprefix("/static/")).is_file(), step.image
        assert step.image_alt and len(step.hint_words) >= 5
    for name, spec in SCENES.items():
        assert (STATIC / "art" / "lessons" / f"{name}.svg").is_file()
        assert spec.image == f"art:{name}"


@pytest.mark.unit
@pytest.mark.parametrize("key", ["art:../secret", "art:Street", "art:", "m-123", "art:a/b"])
def test_only_plain_art_names_become_static_urls(key):
    assert art_url(key) is None


@pytest.mark.integration
def test_upgrade_replaces_untouched_sample_lessons_and_keeps_edited_ones(tmp_path):
    repo = LessonRepository(tmp_path / "lessons.db")
    untouched, edited = "lesson-a2-school", "lesson-pr-flu-a1"
    new_school = repo.published(untouched)[0]
    # Make both look like the layout 3 seed: one published version of the old ladder.
    for lid in (untouched, edited):
        row = repo.col("lesson").find_one({"lesson_id": lid})
        old = dict(row["draft"], title=row["draft"]["title"] + " (bản cũ)")
        repo.col("lesson").update_one(
            {"lesson_id": lid},
            {"$set": {"draft": old, "versions": [{"version": 1, "lesson": old}],
                      "published_version": 1}},
        )  # fmt: skip
    # A teacher edited and published one of them.
    lesson, _ = repo.draft(edited)
    repo.save_draft(edited, lesson.model_copy(update={"title": "Bài của giảng viên"}))
    repo.publish(edited)
    set_setting(repo.db, SETTING + "sample_layout", "3")

    repo.seed_sample()

    lesson, version = repo.published(untouched)
    assert version == 2 and lesson.model_dump() == new_school.model_dump()
    lesson, version = repo.published(edited)
    assert version == 2 and lesson.title == "Bài của giảng viên"
    repo.seed_sample()  # runs once per layout
    assert repo.published(untouched)[1] == 2
    assert SAMPLE_LAYOUT == 4
