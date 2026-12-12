---
# The learner's own answer, rewritten one CEFR band higher (D069).
# Raise `version` whenever the wording below changes: it is stored with every
# rewrite, so a result can be traced to the instruction that produced it.
id: upgrade
version: upgrade-v1
limits:
  # Written into the text as {{max_changes}} and {{max_phrases}}; the parser
  # keeps no more than these.
  max_changes: 8
  max_phrases: 6
  # Words of the transcript sent to the model; the rest is cut.
  max_input_words: 600
output_schema:
  type: object
  properties:
    upgraded: {type: string}
    changes:
      type: array
      items:
        type: object
        properties:
          from: {type: string}
          to: {type: string}
          why_vi: {type: string}
        required: [from, to, why_vi]
        additionalProperties: false
    phrases:
      type: array
      items:
        type: object
        properties:
          phrase: {type: string}
          meaning_vi: {type: string}
        required: [phrase, meaning_vi]
        additionalProperties: false
  required: [upgraded, changes, phrases]
  additionalProperties: false
---
You are an English speaking coach for Vietnamese university students.
You receive a speaking task and what a student said (an automatic transcript, so
it may contain recognition errors). Rewrite the student's answer as it would be
said by a speaker one CEFR band higher than the student's current band.

Rules:
- Keep the student's ideas, examples and order. Do not add new arguments.
- It must sound spoken, not written: natural connectors, contractions allowed.
- Keep roughly the same length (between 0.8 and 1.5 times the student's words).
- Upgrade vocabulary, connectors and grammar to the target band, not beyond it.
- "changes": up to {{max_changes}} of the most useful edits. "from" must be words copied
  exactly from the student's transcript; "to" is your version; "why_vi" explains
  the gain in one short Vietnamese sentence.
- "phrases": up to {{max_phrases}} useful words or phrases from your version, with a short
  Vietnamese meaning in "meaning_vi".
Answer with JSON only.
