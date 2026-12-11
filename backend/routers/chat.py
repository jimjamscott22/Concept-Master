"""Stream tutor replies without retaining conversations on the server."""

import asyncio
import json
import logging
from collections.abc import AsyncGenerator
from contextlib import aclosing
from time import monotonic
from uuid import uuid4

import httpx
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator
from starlette.types import Receive, Scope, Send

from ..chat import (
    MAX_ANSWER_BYTES, MAX_HISTORY, MAX_QUESTION_BYTES, PROVIDER_NAMES, ChatError,
    ChatSettings, Provider, build_prompt, get_settings, stream_reply, utf8_size,
)
from .terms import _get_term_row

router = APIRouter()
logger = logging.getLogger(__name__)
MAX_BODY_BYTES = 768 * 1024
CONNECT_TIMEOUT = 5.0
IDLE_TIMEOUT = 45.0
TOTAL_TIMEOUT = 120.0


class ChatStreamResponse(StreamingResponse):
    def __init__(self, events: AsyncGenerator[str, None], request_id: str):
        super().__init__(
            events,
            media_type="application/x-ndjson",
            headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no", "X-Request-ID": request_id},
        )
        self.events = events

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        # Watch for disconnects while a model is idle, even on ASGI servers
        # that normally report them only on the next response write.
        stream = asyncio.create_task(self.stream_response(send))
        disconnect = asyncio.create_task(self.listen_for_disconnect(receive))
        try:
            done, _ = await asyncio.wait((stream, disconnect), return_when=asyncio.FIRST_COMPLETED)
            for task in done:
                task.result()
        except OSError:
            pass  # The server detected a closed client connection during a write.
        finally:
            stream.cancel()
            disconnect.cancel()
            await asyncio.gather(stream, disconnect, return_exceptions=True)
            # A disconnect during a write can leave the iterator suspended at a yield.
            await self.events.aclose()


def bounded_text(value: str, limit: int) -> str:
    value = value.strip()
    if not value or utf8_size(value) > limit:
        raise ValueError("Text is empty or too long")
    return value


class Exchange(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    user: str = Field(max_length=MAX_QUESTION_BYTES)
    assistant: str = Field(max_length=MAX_ANSWER_BYTES)

    @field_validator("user")
    @classmethod
    def bounded_user(cls, value: str) -> str:
        return bounded_text(value, MAX_QUESTION_BYTES)

    @field_validator("assistant")
    @classmethod
    def bounded_assistant(cls, value: str) -> str:
        return bounded_text(value, MAX_ANSWER_BYTES)


class ChatMessage(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    term_slug: str = Field(min_length=1, max_length=255)
    provider: Provider
    question: str = Field(max_length=MAX_QUESTION_BYTES)
    include_code: bool = False
    history: list[Exchange] = Field(default_factory=list, max_length=MAX_HISTORY)
    gemini_confirmed: bool = False

    @field_validator("question")
    @classmethod
    def bounded_question(cls, value: str) -> str:
        return bounded_text(value, MAX_QUESTION_BYTES)


@router.get("/providers")
def get_providers():
    settings = get_settings()
    return {
        "enabled": settings.enabled,
        "providers": [
            {"id": provider, "name": name, "configured": settings.configured(provider)}
            for provider, name in PROVIDER_NAMES.items()
        ],
    }


async def read_message(request: Request) -> ChatMessage:
    if request.headers.get("content-type", "").partition(";")[0].lower().strip() != "application/json":
        raise HTTPException(415, "Send the chat request as JSON.")
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > MAX_BODY_BYTES:
            raise HTTPException(413, "The chat request is too large.")
        body.extend(chunk)
    try:
        return ChatMessage.model_validate_json(body)
    except ValidationError:
        raise HTTPException(422, "Send a question of up to 4 KiB and at most four completed exchanges.") from None


def line(event: str, **values: str) -> str:
    return json.dumps({"event": event, **values}) + "\n"


async def chat_events(settings: ChatSettings, provider: Provider, system: str,
                      messages: list[dict[str, str]], request_id: str) -> AsyncGenerator[str, None]:
    start = monotonic()
    loop = asyncio.get_running_loop()
    deadline = loop.time() + TOTAL_TIMEOUT
    outcome = "cancelled"
    try:
        timeout = httpx.Timeout(IDLE_TIMEOUT, connect=CONNECT_TIMEOUT)
        async with httpx.AsyncClient(timeout=timeout, trust_env=False, follow_redirects=False) as client:
            async with aclosing(stream_reply(client, settings, provider, system, messages)) as reply:
                while True:
                    async with asyncio.timeout_at(min(deadline, loop.time() + IDLE_TIMEOUT)):
                        text = await anext(reply, None)
                    if text is None:
                        break
                    yield line("chunk", text=text)
        outcome = "done"
        yield line("done")
    except httpx.ConnectError:
        outcome = "unreachable"
        message = (
            "Local is unreachable. Start the model server, then retry. Ask the operator to check the configured address if it is already running."
            if provider == "local" else "Gemini is unreachable. Check the connection and retry."
        )
        yield line("error", code=outcome, message=message)
    except (TimeoutError, httpx.TimeoutException):
        outcome = "timeout"
        yield line("error", code=outcome, message=f"{PROVIDER_NAMES[provider]} timed out. Retry or ask a shorter question.")
    except ChatError as error:
        outcome = error.code
        yield line("error", code=outcome, message=str(error))
    except (httpx.HTTPError, ValueError, AttributeError, TypeError, KeyError, IndexError):
        outcome = "invalid_response"
        yield line("error", code=outcome, message=f"{PROVIDER_NAMES[provider]} returned an incomplete or invalid response. Try again.")
    finally:
        logger.info("chat provider=%s outcome=%s duration_ms=%d request_id=%s",
                    provider, outcome, (monotonic() - start) * 1000, request_id)


@router.post("/messages", response_class=StreamingResponse)
async def post_message(request: Request):
    settings = get_settings()
    if not settings.enabled:
        raise HTTPException(403, "Chat is disabled.")
    body = await read_message(request)
    if not settings.configured(body.provider):
        raise HTTPException(409, "This provider is unavailable. Ask the operator to check its configuration.")
    if body.provider == "gemini" and not body.gemini_confirmed:
        raise HTTPException(403, "Confirm sending to Google Gemini first.")

    # Release the glossary connection before opening a long-running model stream.
    async with request.app.state.pool.acquire() as conn:
        term = await _get_term_row(conn, body.term_slug)
    try:
        system, messages = build_prompt(settings, term, body.question, body.include_code,
                                        [(row.user, row.assistant) for row in body.history])
    except ChatError as error:
        raise HTTPException(422, str(error)) from None

    request_id = uuid4().hex
    return ChatStreamResponse(chat_events(settings, body.provider, system, messages, request_id), request_id)
