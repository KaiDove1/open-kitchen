FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    DEMO_MODE=true

RUN groupadd --system cafe && useradd --system --gid cafe --home-dir /app --shell /usr/sbin/nologin cafe

WORKDIR /app

COPY agents/requirements.txt agents/requirements.txt
RUN pip install -r agents/requirements.txt

COPY db/ db/
COPY agents/ agents/

WORKDIR /app/agents
USER cafe

CMD ["python", "-m", "cafe_agents.worker", "--fake"]
