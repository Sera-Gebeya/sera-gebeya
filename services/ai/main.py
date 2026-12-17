"""Sera Gebeya AI service.

Phase 0: a health check only. Skill extraction, embeddings, CV parsing and match scoring
arrive in MVP 2. Only the API calls this service; it is never exposed to browsers.
"""
from fastapi import FastAPI

app = FastAPI(title='Sera Gebeya AI service', version='0.0.0')


@app.get('/health')
def health() -> dict[str, bool]:
    return {'ok': True}
