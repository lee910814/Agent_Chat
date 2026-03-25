import json
from typing import AsyncGenerator
from openai import AsyncOpenAI
from ..config import settings

SYSTEM_PROMPT = "You are a helpful, intelligent AI assistant. Provide clear, accurate, and thoughtful responses."


async def stream_openai(messages: list) -> AsyncGenerator[str, None]:
    """Yields JSON-encoded text chunks for SSE."""
    client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)

    stream = await client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "system", "content": SYSTEM_PROMPT}] + messages,
        stream=True,
        max_tokens=2048,
    )

    async for chunk in stream:
        content = chunk.choices[0].delta.content
        if content:
            yield json.dumps(content)
