# SignBridge ASL inference service.
#
# Builds on CPU and on GPU from the same file: PyPI's torch wheel carries CUDA
# 12.4, so a host with the NVIDIA container toolkit gets the GPU automatically.
# On Hugging Face Spaces, choose the "Docker" SDK and a GPU hardware tier.
FROM python:3.11-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    HF_HOME=/srv/.hf \
    ASL_MODEL_DIR=/srv/models

WORKDIR /srv

# libgl1/libglib2.0-0 are needed by mediapipe's bundled opencv; ffmpeg lets
# OpenCV open mov and webm uploads as well as mp4.
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        libgl1 libglib2.0-0 libgomp1 ffmpeg curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app
COPY scripts ./scripts
COPY models ./models
COPY entrypoint.sh ./

RUN chmod +x entrypoint.sh \
    && mkdir -p /srv/models /srv/.hf \
    && useradd --create-home --uid 10001 signer \
    && chown -R signer /srv
USER signer

EXPOSE 7860

# A long start period: the first boot may download about 5 GB of weights.
HEALTHCHECK --interval=30s --timeout=5s --start-period=900s --retries=3 \
    CMD curl -fsS "http://127.0.0.1:${PORT:-7860}/health" || exit 1

CMD ["./entrypoint.sh"]