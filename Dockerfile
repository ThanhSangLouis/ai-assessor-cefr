# Two images from one file (D043):
#
#   target `service` -- identity, assessment, learning, billing, web. Python and
#                       the services extra (Redis/BullMQ; MongoDB via pymongo); which service
#                       runs is AICEFR_SERVICE.
#   target `speech`  -- the speech worker: adds ffmpeg and the recogniser, the
#                       only image that carries them.
#
# Both run as an unprivileged user: the speech image hands files that arrive
# from the internet to ffmpeg.

FROM python:3.12-slim AS builder

ENV PIP_DISABLE_PIP_VERSION_CHECK=1 PIP_NO_CACHE_DIR=1
WORKDIR /build
COPY pyproject.toml README.md ./
COPY src ./src
RUN python -m venv /opt/venv \
 && /opt/venv/bin/pip install --upgrade pip \
 && /opt/venv/bin/pip install ".[services,coach]"

FROM builder AS builder-speech
# faster-whisper (MIT) for the real recogniser; the energy detector is used when
# Silero (torch, about 2 GB) is not installed. Build with --build-arg VAD=1 to add it.
ARG VAD=0
# --build-arg TEXT=1 adds the text half of the fusion scorer (`text` extra:
# transformers, safetensors, sentencepiece on top of torch). The weights are not
# in the image: they come from AICEFR_MODEL_DIR, and an administrator must still
# activate a fusion artifact before any response is scored with them.
ARG TEXT=0
# EC2 runs on CPU. Install the CPU wheel before the vad and text extras so
# neither pulls CUDA libraries into the speech image.
# shortcut: torch 2.16 removed torch.jit.load, which silero-vad 6.3 still calls, so
# the speech image silently fell back to EnergyVad; lift the cap once silero-vad loads on 2.16.
RUN /opt/venv/bin/pip install ".[services,asr]" \
 && if [ "$VAD" = "1" ] || [ "$TEXT" = "1" ]; then \
      /opt/venv/bin/pip install "torch>=2.2,<2.16" --index-url https://download.pytorch.org/whl/cpu; \
    fi \
 && if [ "$VAD" = "1" ]; then /opt/venv/bin/pip install ".[vad]"; fi \
 && if [ "$TEXT" = "1" ]; then /opt/venv/bin/pip install ".[text]"; fi \
 && /opt/venv/bin/pip install --upgrade "setuptools>=78.1.1"

# ---------------------------------------------------------------------------

FROM python:3.12-slim AS base

# Nothing installs packages at run time, and pip carries its own copies of
# urllib3, msgpack and setuptools, older than ours and with known CVEs (Trivy
# in CI). The image's pip goes here, the venv's in each target below.
RUN python -m pip uninstall --yes --quiet pip \
 && rm -rf /usr/local/lib/python3.12/ensurepip
# libsndfile1 is what `soundfile` binds to; curl for the health checks.
RUN apt-get update \
 && apt-get install -y --no-install-recommends libsndfile1 curl \
 && rm -rf /var/lib/apt/lists/*
RUN useradd --create-home --uid 10001 aicefr \
 && mkdir -p /data/uploads && chown -R aicefr:aicefr /data
ENV PATH="/opt/venv/bin:$PATH" \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    AICEFR_ENV=production \
    AICEFR_UPLOADS=/data/uploads
WORKDIR /app
EXPOSE 8000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD curl -fsS http://localhost:8000/healthz || exit 1

FROM base AS service
COPY --from=builder /opt/venv /opt/venv
RUN /opt/venv/bin/python -m pip uninstall --yes --quiet pip
USER aicefr
# No --reload in production. --proxy-headers trusts X-Forwarded-* only from
# FORWARDED_ALLOW_IPS (the gateway's address), never from everyone.
# --timeout-graceful-shutdown: a live stream (D086) never ends by itself before
# AICEFR_LIVE_MAX_SECONDS; on a deploy it is cut after 5 s and the browser
# reconnects to the new container, instead of holding the old one until killed.
CMD ["sh", "-c", "exec uvicorn --factory aicefr.services.${AICEFR_SERVICE:?set AICEFR_SERVICE}.app:create_app --host 0.0.0.0 --port 8000 --proxy-headers --timeout-graceful-shutdown 5"]

FROM base AS speech
# ffmpeg transcodes the browser's WebM/MP4 recordings (FR-39).
USER root
RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg \
 && rm -rf /var/lib/apt/lists/*
COPY --from=builder-speech /opt/venv /opt/venv
RUN /opt/venv/bin/python -m pip uninstall --yes --quiet pip
ENV HF_HOME=/home/aicefr/.cache/huggingface
# The `models` volume mounts here. A new named volume takes the owner of the
# image's directory; without it Docker creates the path as root and Whisper
# cannot download its model ("Permission denied", every response FAILED).
RUN mkdir -p "$HF_HOME" && chown -R aicefr:aicefr /home/aicefr/.cache
USER aicefr
CMD ["uvicorn", "--factory", "aicefr.services.speech.app:create_app", "--host", "0.0.0.0", "--port", "8000"]
