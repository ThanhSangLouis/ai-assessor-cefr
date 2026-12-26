"""How a word is said (pronunciation/ipa.py): CMUdict written as learner's dictionaries do."""

from __future__ import annotations

import pytest

from aicefr.pronunciation.ipa import _entries, _written, ipa

pytestmark = pytest.mark.unit


@pytest.mark.parametrize(
    ("text", "said"),
    [
        ("world", "wɜːrld"),  # one syllable: no stress mark
        ("accomplish", "əˈkɑːmplɪʃ"),
        ("discuss", "dɪˈskʌs"),  # the mark goes before all that can open the syllable
        ("recommendation", "ˌrekəmənˈdeɪʃən"),
        ("photograph", "ˈfoʊtəɡræf"),  # no second stress after the main one
        ("On balance,", "ɑːn ˈbæləns"),
        ("it’s well-being", "ɪts wel ˈbiːɪŋ"),
        ("organise colourful", "ˈɔːrɡənaɪz ˈkʌlərfəl"),  # British spelling
        ("AI", "ˌeɪˈaɪ"),
    ],
)
def test_words_and_phrases(text, said):
    assert ipa(text) == said


@pytest.mark.parametrize(
    ("text", "said"),
    [
        ("I live here", "aɪ lɪv hɪr"),
        ("a live show", "ə laɪv ʃoʊ"),
        ("to record", "tuː rəˈkɔːrd"),
        ("a record", "ə ˈrekərd"),
        ("I read", "aɪ riːd"),
        ("I have read", "aɪ hæv red"),
        ("make use of", "meɪk juːs ʌv"),
    ],
)
def test_the_word_before_decides_between_two_ways_to_say_one_spelling(text, said):
    assert ipa(text) == said


def test_an_unknown_word_is_left_out_and_never_guessed():
    assert ipa("take part in COVID-19 tests") == "teɪk pɑːrt ɪn … tests"
    assert ipa("xyzzy") == "" and ipa("") == "" and ipa("2026") == ""


def test_every_entry_of_the_dictionary_can_be_written():
    assert len(_entries()) > 130_000
    assert all(_written(sounds) for sounds in _entries().values())
