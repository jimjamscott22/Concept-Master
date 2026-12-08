import asyncio
import json
import logging
from contextlib import asynccontextmanager

import httpx
import pytest
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

from backend.chat import TUTOR, build_prompt, get_settings
from backend.routers import chat

TERM = {"name": "DNS Record", "definition": "A record answers a DNS query.",
        "example_code": "dig example.com A", "code_lang": "bash"}
REQUEST = {"term_slug": "dns-record", "provider": "local", "question": "What is an A record?"}
LOCAL_REPLY = [
    {"choices": [{"delta": {"content": "An A record "}, "finish_reason": None}]},
    {"choices": [{"delta": {"content": "maps to IPv4."}, "finish_reason": "stop"}]},
]


@pytest.fixture
def chat_api(monkeypatch):
    for name, value in {
        "CHAT_ENABLED": "true", "CHAT_LOCAL_BASE_URL": "http://model:1234/v1",
        "CHAT_LOCAL_MODEL": "local-model", "CHAT_LOCAL_API_TOKEN": "local-secret",
        "CHAT_GEMINI_MODEL": "gemini-test", "GEMINI_API_KEY": "google-secret",
        "CHAT_CONTEXT_TOKENS": "8192", "CHAT_MAX_OUTPUT_TOKENS": "1024",
    }.items():
        monkeypatch.setenv(name, value)

    class Pool:
        acquired = False

        @asynccontextmanager
        async def acquire(self):
            self.acquired = True
            try:
                yield None
            finally:
                self.acquired = False

    app = FastAPI()
    app.include_router(chat.router, prefix="/api/chat")
    app.state.pool = Pool()

    async def lookup(_conn, slug):
        if slug != "dns-record":
            raise HTTPException(404, "Term no longer exists")
        return TERM

    requests = []
    upstream = {"status": 200, "events": LOCAL_REPLY}

    def transport(request):
        assert not app.state.pool.acquired
        requests.append(request)
        if upstream["status"] != 200:
            return httpx.Response(upstream["status"], json=upstream["events"])
        body = "".join(f"data: {json.dumps(event)}\r\n\r\n" for event in upstream["events"])
        return httpx.Response(200, text=body, headers={"content-type": "text/event-stream"})

    async_client = httpx.AsyncClient
    monkeypatch.setattr(chat, "_get_term_row", lookup)
    monkeypatch.setattr(chat.httpx, "AsyncClient", lambda **kwargs: async_client(
        transport=httpx.MockTransport(transport), **kwargs,
    ))
    with TestClient(app) as client:
        yield client, requests, upstream


def events(response):
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    assert response.headers["x-request-id"]
    return [json.loads(line) for line in response.text.splitlines()]


def test_local_stream_and_private_request_logging(chat_api, caplog):
    client, requests, _ = chat_api
    caplog.set_level(logging.INFO, logger=chat.__name__)
    response = client.post("/api/chat/messages", json=REQUEST)
    assert events(response) == [
        {"event": "chunk", "text": "An A record "},
        {"event": "chunk", "text": "maps to IPv4."}, {"event": "done"},
    ]
    request, = requests
    assert str(request.url) == "http://model:1234/v1/chat/completions"
    assert request.headers["authorization"] == "Bearer local-secret"
    payload = json.loads(request.content)
    assert payload["model"] == "local-model" and payload["max_tokens"] == 1024
    assert TERM["definition"] in payload["messages"][0]["content"]
    assert TERM["example_code"] not in request.content.decode()
    assert "outcome=done" in caplog.text
    for private in ("local-secret", "google-secret", REQUEST["question"], TERM["definition"]):
        assert private not in caplog.text and private not in response.text


def test_gemini_needs_confirmation_and_sends_only_supplied_context(chat_api):
    client, requests, upstream = chat_api
    upstream["events"] = [{"candidates": [{"content": {"parts": [
        {"text": "hidden thinking", "thought": True}, {"text": "Here is what dig does."},
    ]}, "finishReason": "STOP"}]}]
    message = {**REQUEST, "provider": "gemini", "include_code": True,
               "history": [{"user": "Gemini question", "assistant": "Gemini answer"}]}
    assert client.post("/api/chat/messages", json=message).status_code == 403
    assert not requests
    response = client.post("/api/chat/messages", json={**message, "gemini_confirmed": True})
    assert events(response) == [{"event": "chunk", "text": "Here is what dig does."}, {"event": "done"}]
    request, = requests
    assert str(request.url) == "https://generativelanguage.googleapis.com/v1beta/models/gemini-test:streamGenerateContent?alt=sse"
    assert request.headers["x-goog-api-key"] == "google-secret"
    payload = json.loads(request.content)
    reference = json.loads(payload["systemInstruction"]["parts"][0]["text"].removeprefix(TUTOR))
    assert reference == {"term": TERM["name"], "definition": TERM["definition"],
                         "code_language": "bash", "code": TERM["example_code"]}
    assert payload["contents"] == [
        {"role": "user", "parts": [{"text": "Gemini question"}]},
        {"role": "model", "parts": [{"text": "Gemini answer"}]},
        {"role": "user", "parts": [{"text": REQUEST["question"]}]},
    ]
    assert "google-secret" not in str(request.url) + response.text


def test_disabled_unconfigured_stale_and_invalid_requests(chat_api, monkeypatch):
    client, requests, _ = chat_api
    monkeypatch.setenv("CHAT_ENABLED", "false")
    assert client.get("/api/chat/providers").json()["enabled"] is False
    assert client.post("/api/chat/messages", json=REQUEST).status_code == 403
    monkeypatch.setenv("CHAT_ENABLED", "true")
    monkeypatch.delenv("GEMINI_API_KEY")
    providers = client.get("/api/chat/providers").json()
    assert providers == {"enabled": True, "providers": [
        {"id": "local", "name": "Local", "configured": True},
        {"id": "gemini", "name": "Google Gemini", "configured": False},
    ]}
    assert client.post("/api/chat/messages", json={**REQUEST, "provider": "gemini"}).status_code == 409
    assert client.post("/api/chat/messages", json={**REQUEST, "term_slug": "deleted"}).status_code == 404
    assert client.post("/api/chat/messages", json={**REQUEST, "question": "🧪" * 1025}).status_code == 422
    assert client.post("/api/chat/messages", json={**REQUEST, "history": [
        {"user": "Question", "assistant": "Answer"},
    ] * 5}).status_code == 422
    assert client.post("/api/chat/messages", content=json.dumps(REQUEST)).status_code == 415
    assert client.post("/api/chat/messages", content=b" " * (chat.MAX_BODY_BYTES + 1),
                       headers={"content-type": "application/json"}).status_code == 413
    assert not requests


@pytest.mark.parametrize(("provider", "status", "upstream_body", "code"), [
    ("local", 404, {"error": {"message": "model missing"}}, "model_missing"),
    ("local", 200, [], "empty"),
    ("local", 200, LOCAL_REPLY[:1], "interrupted"),
    ("gemini", 400, {"error": {"details": [{"reason": "API_KEY_INVALID"}]}}, "credentials"),
    ("gemini", 429, {}, "quota"),
    ("gemini", 200, [{"promptFeedback": {"blockReason": "SAFETY"}}], "blocked"),
])
def test_provider_failures_have_terminal_errors(chat_api, provider, status, upstream_body, code):
    client, _, upstream = chat_api
    upstream.update(status=status, events=upstream_body)
    response = client.post("/api/chat/messages", json={**REQUEST, "provider": provider, "gemini_confirmed": True})
    terminal = events(response)[-1]
    assert terminal["event"] == "error" and terminal["code"] == code
    assert terminal["message"]


def test_prompt_trims_older_exchanges_and_reserves_output(chat_api, monkeypatch):
    monkeypatch.setenv("CHAT_CONTEXT_TOKENS", "2048")
    settings = get_settings()
    system, messages = build_prompt(settings, TERM, "Next question", False, [
        ("Old " + "x" * 1000, "Old answer"), ("Recent question", "Recent answer"),
    ])
    assert [row["content"] for row in messages] == ["Recent question", "Recent answer", "Next question"]
    assert len((system + "".join(row["content"] for row in messages)).encode()) < 1024


@pytest.mark.parametrize(("exception", "expected"), [(httpx.ConnectError, "unreachable"), (httpx.ReadTimeout, "timeout")])
def test_connection_failures(chat_api, monkeypatch, exception, expected):
    client, _, _ = chat_api

    async def fail(*args):
        raise exception("secret upstream detail")
        yield

    monkeypatch.setattr(chat, "stream_reply", fail)
    response = client.post("/api/chat/messages", json=REQUEST)
    assert events(response)[-1]["code"] == expected
    assert "secret upstream detail" not in response.text


def test_cancelling_event_stream_closes_reply(chat_api, monkeypatch):
    closed = False

    async def upstream(*args):
        nonlocal closed
        try:
            yield "Partial reply"
            await asyncio.sleep(60)
        finally:
            closed = True

    async def cancel():
        reply = chat.chat_events(get_settings(), "local", "", [], "cancel-test")
        assert json.loads(await anext(reply))["event"] == "chunk"
        read_next = asyncio.create_task(anext(reply))
        await asyncio.sleep(0)
        read_next.cancel()
        with pytest.raises(asyncio.CancelledError):
            await read_next

    monkeypatch.setattr(chat, "stream_reply", upstream)
    asyncio.run(cancel())
    assert closed


def test_asgi_disconnect_closes_stream_while_response_write_is_pending():
    async def simulate_disconnect():
        writing = asyncio.Event()
        closed = False

        async def reply():
            nonlocal closed
            try:
                yield "partial reply\n"
            finally:
                closed = True

        async def receive():
            await writing.wait()
            return {"type": "http.disconnect"}

        async def send(message):
            if message["type"] == "http.response.body":
                writing.set()
                await asyncio.Event().wait()

        response = chat.ChatStreamResponse(reply(), "disconnect-test")
        await asyncio.wait_for(response({"type": "http", "asgi": {"spec_version": "2.4"}}, receive, send), 2)
        assert closed

    asyncio.run(simulate_disconnect())
