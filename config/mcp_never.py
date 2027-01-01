"""What no client does through the MCP door of a business (``base.mcp_door``), whatever its key may do in the API: what
the assistant never does from the chat, the secrets among it (``base.secret_operations``), and what the agent has
prohibited. A person does all of it, on its own screen.
"""

from apps.agent.prohibited import BY_OPERATION
from base.assistant.tools import NOT_FROM_CHAT

NEVER = frozenset(NOT_FROM_CHAT) | BY_OPERATION.keys()
