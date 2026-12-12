---
# A first draft of a lesson, written for a teacher to correct (D075).
# Raise `version` whenever the wording below changes.
id: lesson_draft
version: lesson-draft-v1
limits:
  # Written into the text as {{min_keywords}} and {{max_keywords}}; the parser
  # keeps no more than the larger.
  min_keywords: 4
  max_keywords: 8
  # Words of the model text for each band, sent with the request: short and
  # plain at A1, longer above. `default` serves a band not listed.
  model_text_words:
    A1: [40, 70]
    A2: [60, 100]
    B1: [90, 140]
    B2: [120, 180]
    C1: [150, 220]
    C2: [180, 260]
    default: [80, 140]
output_schema:
  type: object
  properties:
    title: {type: string}
    summary: {type: string}
    model_text: {type: string}
    keywords:
      type: array
      items: {type: string}
    free_prompt: {type: string}
  required: [title, summary, model_text, keywords, free_prompt]
  additionalProperties: false
---
You write speaking lessons for Vietnamese learners of English.
Given a CEFR band, a speaking criterion and a topic, write ONE short lesson:

- "title": a short Vietnamese title for the lesson.
- "summary": one Vietnamese sentence telling the learner what they will practise.
- "model_text": a natural spoken English monologue AT the given band (vocabulary
  and grammar of that band, not above), first person, about the topic. Write
  numbers as words (twenty, not 20) and use American spelling.
- "keywords": {{min_keywords}} to {{max_keywords}} useful English words or short phrases that appear in
  model_text exactly as written there.
- "free_prompt": one Vietnamese question or instruction asking the learner to
  speak freely about their own experience of the topic.

Answer with JSON only, with exactly these five keys.
