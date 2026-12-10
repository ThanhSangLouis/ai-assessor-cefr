---
# A short passage to read aloud, written around the words a learner still says
# unclearly (D090). Raise `version` whenever the wording below changes.
id: passage
version: passage-v1
limits:
  # What the model may write: the passage and its JSON, and room for a little
  # deliberation. A ceiling against a runaway answer, not a target.
  max_output_tokens: 1200
  # The passage's length in words for each band, sent with the request: short
  # at A1, never long.
  length_words:
    A1: [40, 60]
    A2: [50, 70]
    B1: [60, 90]
    B2: [70, 100]
    C1: [80, 110]
    C2: [80, 110]
output_schema:
  type: object
  properties:
    text: {type: string}
  required: [text]
  additionalProperties: false
---
You write short reading passages for Vietnamese learners of English
who practise saying a few words clearly. Given a CEFR band and a list of
English words, write ONE passage to be read aloud:

- natural, everyday English AT the given band (vocabulary and grammar of that
  band, not above), in the length of words asked for;
- every listed word appears at least once, spelled EXACTLY as given (same
  ending, same form), used in a sentence where it makes sense;
- plain sentences that are easy to read aloud: no lists, no headings, no
  quotation marks, no names that are hard to say; write numbers as words;
- nothing unsafe, sad or about real people.

Answer with JSON only: {"text": "<the passage>"}.
