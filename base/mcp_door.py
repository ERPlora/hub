"""The MCP door of a business, ``/api/mcp``: where the AI program of a client works on it with one of its API keys.

The protocol (Streamable HTTP, without sessions or streams) is the official SDK's. A tool is a published operation
(``base.mcp_tools``) and a call is a request to that operation's own route with the same key, so the API's checks are
the only ones: the business, the app on, what the key may do, its pace. What is never left to a model is neither
offered nor run, though the key may do it through the API.
"""

import copy
import json
import logging
from collections.abc import Callable, Collection

import httpx
from asgiref.sync import iscoroutinefunction, sync_to_async
from django.contrib.auth.models import AnonymousUser
from django.http import HttpRequest, HttpResponse, JsonResponse, QueryDict
from django.urls import resolve
from django.views.decorators.csrf import csrf_exempt
from live.errors import OperationError
from mcp.server.lowlevel import Server
from mcp.server.streamable_http_manager import StreamableHTTPSessionManager
from mcp.server.transport_security import TransportSecuritySettings
from mcp.shared.exceptions import MCPError
from mcp.types import INVALID_PARAMS, INVALID_REQUEST, CallToolResult, ListToolsResult, TextContent

from base import services
from base.mcp_tools import ToolRoute, page, tools

logger = logging.getLogger(__name__)


def mcp_door(never: Collection[str]) -> Callable:
    """The view of the door, which keeps the operations of ``never`` from every client."""

    # No session opens it, only a key, which no other site's page can send for somebody.
    @csrf_exempt
    async def door(request: HttpRequest) -> HttpResponse:
        token = _token(request)
        try:
            await sync_to_async(services.api_keys.open_mcp)(request, token)
        except OperationError as refused:
            headers = {"WWW-Authenticate": "Bearer"} if refused.status == 401 else None
            return JsonResponse(refused.envelope(), status=refused.status, headers=headers)
        return await _answered(request, _server(request, token, frozenset(never)))

    return door


def _token(request: HttpRequest) -> str:
    scheme, _, token = request.headers.get("Authorization", "").partition(" ")
    return token.strip() if scheme.lower() == "bearer" else ""


def _server(request: HttpRequest, token: str, never: frozenset[str]) -> Server:
    async def list_tools(ctx, params) -> ListToolsResult:
        try:
            operations = await sync_to_async(services.api_keys.mcp_operations)(request, token)
        except OperationError as refused:
            raise MCPError(INVALID_REQUEST, refused.message, refused.envelope()["error"]) from refused
        listed, following = page(operations - never, params.cursor if params else None)
        return ListToolsResult(tools=listed, next_cursor=following)

    async def call_tool(ctx, params) -> CallToolResult:
        route = tools().get(params.name)
        if route is None or route.operation in never:
            raise MCPError(INVALID_PARAMS, f"Unknown tool: {params.name}")
        return await _call(request, route, params.arguments or {})

    return Server("ERPlora", on_list_tools=list_tools, on_call_tool=call_tool)


async def _answered(request: HttpRequest, server: Server) -> HttpResponse:
    """What the SDK answers to ``request``. A manager per request: daphne has no start-up of ours to share one from."""
    origin = f"{request.scheme}://{request.get_host()}"
    manager = StreamableHTTPSessionManager(
        server,
        stateless=True,
        json_response=True,
        security_settings=TransportSecuritySettings(validate_host=False, allowed_origins=[origin]),
    )
    asked = httpx.Request(request.method, origin + request.path, headers=dict(request.headers), content=request.body)
    async with manager.run():
        answer = await httpx.ASGITransport(app=manager.handle_request).handle_async_request(asked)
        content = await answer.aread()
    return HttpResponse(content, status=answer.status_code, headers=dict(answer.headers))


async def _call(request: HttpRequest, route: ToolRoute, arguments: dict) -> CallToolResult:
    """The route's answer, or its error envelope, as the tool's."""
    view = resolve(route.path).func
    asked = _request_to(request, route, arguments)
    answer = await view(asked) if iscoroutinefunction(view) else await sync_to_async(view)(asked)
    if answer.status_code >= 500:
        logger.warning("The tool %s was answered %s.", route.operation, answer.status_code)
    return CallToolResult(
        content=[TextContent(type="text", text=answer.content.decode())], is_error=answer.status_code >= 400
    )


def _request_to(request: HttpRequest, route: ToolRoute, arguments: dict) -> HttpRequest:
    """A request to ``route`` with the key ``request`` came with, and no session: the key is all it holds."""
    asked = copy.copy(request)
    asked.method = route.method
    asked.path = asked.path_info = route.path
    asked.META = {**request.META, "REQUEST_METHOD": route.method, "PATH_INFO": route.path, "CONTENT_TYPE": "application/json"}
    asked.COOKIES = {}
    asked.user = AnonymousUser()
    asked.GET = _query(arguments) if route.method == "GET" else QueryDict()
    asked._body = b"" if route.method == "GET" else json.dumps(arguments).encode()
    return asked


def _query(arguments: dict) -> QueryDict:
    query = QueryDict(mutable=True)
    for name, value in arguments.items():
        if value is not None:
            query.setlist(name, [_text(one) for one in (value if isinstance(value, list) else [value])])
    return query


def _text(value: object) -> str:
    return value if isinstance(value, str) else json.dumps(value)
