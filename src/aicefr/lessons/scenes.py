"""Pictures for the describe-a-picture step of the sample lessons (D113).

Each scene is a flat illustration drawn by the team for this project
(`src/aicefr/api/static/art/lessons/<name>.svg`), so the public repository
carries no third-party image. The word bank names only things that are
actually in the picture, so a learner who describes what they see uses it.
A teacher can replace any of them by uploading a photo in the lesson editor.
"""

from __future__ import annotations

import re

from aicefr.lessons.generate import PictureSpec

# `art:<name>` in Step.image; served from /static/art/lessons/<name>.svg.
ART_PREFIX = "art:"
_ART_NAME = re.compile(r"^[a-z][a-z0-9-]{0,40}$")


def art_url(key: str) -> str | None:
    """The static URL of a lesson-art key, or None when the key is not one."""
    if not key.startswith(ART_PREFIX):
        return None
    name = key[len(ART_PREFIX) :]
    return f"/static/art/lessons/{name}.svg" if _ART_NAME.match(name) else None


def _scene(name: str, alt: str, words: tuple[str, ...], question: str) -> PictureSpec:
    return PictureSpec(image=ART_PREFIX + name, alt=alt, words=words, question=question)


SCENES: dict[str, PictureSpec] = {
    "bedroom": _scene(
        "bedroom",
        "Một phòng ngủ nhỏ: giường, bàn học có đèn và chồng sách, ghế, cửa sổ, đồng hồ "
        "trên tường và một chậu cây.",
        ("bed", "desk", "lamp", "books", "window", "chair", "clock", "plant"),
        "What can you see in this room?",
    ),
    "family": _scene(
        "family",
        "Một gia đình bốn người ăn tối quanh bàn: bố, mẹ, con trai và con gái đang cười.",
        ("mother", "father", "brother", "sister", "table", "dinner", "happy"),
        "Who is in the picture? What are they doing?",
    ),
    "pet": _scene(
        "pet",
        "Một con mèo nhỏ màu cam nằm trên ghế sofa cạnh cửa sổ, dưới sàn có một quả bóng.",
        ("cat", "sofa", "ball", "small", "orange", "window"),
        "Tell me about the cat in the picture.",
    ),
    "morning": _scene(
        "morning",
        "Ba khung tranh buổi sáng của một bạn nam: thức dậy khi đồng hồ reo, ăn sáng, "
        "rồi đi xe buýt tới trường.",
        ("wake up", "clock", "breakfast", "bus", "school", "first", "then"),
        "What does the boy do in the morning?",
    ),
    "park": _scene(
        "park",
        "Một công viên buổi sáng: một người chạy bộ, hai bạn nhỏ đá bóng, một gia đình "
        "picnic dưới gốc cây, một chú chó và một băng ghế.",
        ("park", "jogging", "football", "picnic", "trees", "dog", "bench"),
        "What are the people doing in the park?",
    ),
    "classroom": _scene(
        "classroom",
        "Một lớp học: cô giáo đứng cạnh bảng, ba sinh viên ngồi ở bàn có sách và máy tính "
        "xách tay.",
        ("teacher", "board", "students", "desk", "books", "laptop"),
        "What is happening in this classroom?",
    ),
    "food-stall": _scene(
        "food-stall",
        "Một quán ăn sáng vỉa hè: người nấu đứng sau nồi phở, khách ngồi ghế nhựa thấp "
        "ăn bát phở và uống cà phê.",
        ("stall", "noodle soup", "bowl", "coffee", "stool", "cook"),
        "What can you see at this food stall?",
    ),
    "beach": _scene(
        "beach",
        "Một bãi biển nắng: biển xanh, bãi cát, ô che nắng, một chiếc thuyền, một người "
        "đang bơi và mặt trời.",
        ("beach", "sea", "sand", "umbrella", "boat", "swimming", "sun"),
        "What are the people doing at the beach?",
    ),
    "street": _scene(
        "street",
        "Một con phố: toà chung cư, vài cửa hàng, trạm xe buýt, hàng cây và xe máy trên đường.",
        ("apartment", "shops", "bus stop", "trees", "motorbikes", "traffic"),
        "What can you see on this street?",
    ),
}
