"""How an English word or sentence is said, in IPA, for a learner to read along.

The sounds come from CMUdict (American English, `data/cmudict.dict.gz`, commit
74790861 of github.com/cmusphinx/cmudict), written the way learner's dictionaries
write them. Looked up when a screen is read, so nothing is stored and a phrase saved
last month has it too. No language model: a made-up sound would be learned as is.
"""

from __future__ import annotations

import gzip
import re
from functools import lru_cache
from importlib import resources

_TOKEN = re.compile(r"[A-Za-z0-9]+(?:'[A-Za-z]+)*")
# A word the dictionary does not have, inside a longer text.
UNKNOWN = "…"

_CONSONANTS = {
    "B": "b", "CH": "tʃ", "D": "d", "DH": "ð", "F": "f", "G": "ɡ", "HH": "h", "JH": "dʒ",
    "K": "k", "L": "l", "M": "m", "N": "n", "NG": "ŋ", "P": "p", "R": "r", "S": "s",
    "SH": "ʃ", "T": "t", "TH": "θ", "V": "v", "W": "w", "Y": "j", "Z": "z", "ZH": "ʒ",
}  # fmt: skip
_VOWELS = {
    "AA": "ɑː", "AE": "æ", "AH": "ʌ", "AO": "ɔː", "AW": "aʊ", "AY": "aɪ", "EH": "e",
    "ER": "ɜːr", "EY": "eɪ", "IH": "ɪ", "IY": "iː", "OW": "oʊ", "OY": "ɔɪ", "UH": "ʊ",
    "UW": "uː",
}  # fmt: skip
_UNSTRESSED = {"AH": "ə", "ER": "ər", "IY": "i"}
# Consonants that can open an English syllable: the stress mark goes before them.
_ONSETS = {
    *_CONSONANTS.keys() - {"NG"},
    *"P L,P R,B L,B R,T R,D R,K L,K R,K W,G L,G R,F L,F R,TH R,SH R,T W,D W".split(","),
    *"S P,S T,S K,S L,S M,S N,S W,P Y,B Y,K Y,F Y,M Y,V Y,HH Y".split(","),
    *"S P L,S P R,S T R,S K R,S K W,S P Y,S K Y".split(","),
}

# Words spelled the same and said in two ways: which entry of the dictionary to take.
# shortcut: the word before decides, a noun after an adjective can be read as the verb;
# use a part-of-speech tagger if learners report wrong ones.
_USUAL = {
    "a": 1, "address": 2, "ai": 2, "an": 2, "bow": 2, "excuse": 2, "lead": 2, "live": 2,
    "perfect": 2, "read": 2, "record": 2, "records": 2, "separate": 2, "sow": 2,
    "subject": 2, "transport": 2, "use": 2, "uses": 3, "wind": 2, "wound": 2,
}  # fmt: skip
_AS_VERB = {
    "advocate": 2, "close": 2, "conduct": 2, "conflict": 2, "contract": 2, "contrast": 2,
    "deliberate": 2, "estimate": 2, "graduate": 2, "moderate": 2, "object": 2, "perfect": 1,
    "present": 2, "progress": 2, "project": 2, "protest": 2, "record": 1, "records": 1,
    "separate": 1, "subject": 1, "transport": 1,
}  # fmt: skip
_AS_NOUN = {
    "decrease": 2, "excuse": 1, "import": 2, "increase": 2, "insult": 2, "live": 1,
    "permit": 2, "refuse": 2, "use": 1, "uses": 1,
}  # fmt: skip
_BEFORE_VERB = frozenset(
    "to i you we they who not don't didn't can can't could will would should must may might".split()
)
_BEFORE_NOUN = frozenset(
    "a an the my your his her its our their this that no any of make makes made making".split()
)
_BEFORE_PAST = frozenset("have has had i've you've we've they've was were be been".split())


@lru_cache(maxsize=1)
def _entries() -> dict[str, str]:
    """`word` or `word(2)` -> its sounds, as the file writes them."""
    packed = resources.files("aicefr.pronunciation").joinpath("data/cmudict.dict.gz").read_bytes()
    lines = gzip.decompress(packed).decode("utf-8").splitlines()
    return dict(line.split(" #")[0].split(" ", 1) for line in lines if line)


def _american(word: str) -> str:
    """The American spelling of a word the dictionary lacks in the British one."""
    word = re.sub(r"(?<=[a-z]{3})is(?=(?:e[ds]?|ing|ations?)$)", "iz", word)
    return re.sub(r"(?<=[a-z]{2})our(?=(?:s|ed|ing|ful|able|ably|ite|ites)?$)", "or", word)


def _sounds(token: str, before: str) -> str | None:
    word = token.lower()
    pick = _USUAL.get(word, 1)
    if token == "US":  # noqa: S105 - the country, not a secret
        pick = 2
    elif word == "read" and before in _BEFORE_PAST:
        pick = 1
    elif before in _BEFORE_VERB:
        pick = _AS_VERB.get(word, pick)
    elif before in _BEFORE_NOUN:
        pick = _AS_NOUN.get(word, pick)
    entries = _entries()
    chosen = word if pick == 1 else f"{word}({pick})"
    return entries.get(chosen) or entries.get(_american(word))


def _written(sounds: str) -> str:
    """ARPAbet to IPA, a stress mark before the syllable that carries it."""
    # "here" is written hɪr, not hiːr.
    phones = re.sub(r"\bIY([12]) R\b", r"IH\1 R", sounds).split()
    vowels = [i for i, p in enumerate(phones) if p[-1].isdigit()]
    out = [
        _CONSONANTS[p]
        if i not in vowels
        else (_UNSTRESSED.get(p[:-1]) if p[-1] == "0" else None) or _VOWELS[p[:-1]]
        for i, p in enumerate(phones)
    ]
    if len(vowels) < 2:
        return "".join(out)
    # Two main stresses only in letters read out (AI, TV): the last one is the stronger.
    main = next((i for i in reversed(vowels) if phones[i][-1] == "1"), vowels[0])
    marks = {}
    for n, i in enumerate(vowels):
        # A second stress is marked only before the main one, as dictionaries do.
        if i != main and not (phones[i][-1] in "12" and i < main):
            continue
        start = vowels[n - 1] + 1 if n else 0
        while n and start < i and " ".join(phones[start:i]) not in _ONSETS:
            start += 1
        marks[start] = "ˈ" if i == main else "ˌ"
    return "".join(marks.get(i, "") + s for i, s in enumerate(out))


def ipa(text: str) -> str:
    """`text` in IPA, word by word; empty when the dictionary knows none of its words."""
    out: list[str] = []
    before = ""
    for token in _TOKEN.findall((text or "").replace("’", "'")):
        sounds = _sounds(token, before)
        if sounds or out[-1:] != [UNKNOWN]:
            out.append(_written(sounds) if sounds else UNKNOWN)
        before = token.lower()
    return " ".join(out) if any(s != UNKNOWN for s in out) else ""
