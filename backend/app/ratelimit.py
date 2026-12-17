"""
ratelimit.py: a simple per-visitor (per-IP) rate limiter.

Why: the live endpoints spend your Groq quota. On a public demo, one person (or a
script) hammering them could use up your rate limit for everyone. This caps how
many runs a single IP may start in a time window, and returns HTTP 429 (Too Many
Requests) past that — the standard, polite "slow down" response.

How it works (fixed window per IP): we keep the timestamps of a given IP's recent
requests, drop the ones older than the window, and if what's left is already at
the limit, we refuse. This is in-memory, which is perfect for a single free-tier
instance; it resets on restart and isn't shared across multiple instances (not a
concern on the free tier, which runs one).
"""

import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request


def client_ip(request: Request) -> str:
    """The visitor's IP. Behind a host like Render we must read X-Forwarded-For,
    because request.client.host would be the proxy, not the real visitor."""
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


class RateLimiter:
    def __init__(self, max_requests: int, window_seconds: int):
        self.max = max_requests
        self.window = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, request: Request) -> None:
        """Allow the request, or raise HTTP 429 if this IP is over its limit."""
        ip = client_ip(request)
        now = time.time()
        hits = self._hits[ip]
        # forget requests older than the window
        while hits and hits[0] <= now - self.window:
            hits.popleft()
        if len(hits) >= self.max:
            retry_after = int(self.window - (now - hits[0])) + 1
            raise HTTPException(
                status_code=429,
                detail=(f"Rate limit reached: at most {self.max} per {self.window}s "
                        f"from one visitor. Try again in {retry_after}s."),
                headers={"Retry-After": str(retry_after)},
            )
        hits.append(now)
        # keep memory tidy: drop the entry entirely if it empties out later
        if not hits:
            self._hits.pop(ip, None)
