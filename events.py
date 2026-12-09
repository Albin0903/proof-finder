"""Event bridge for pushing live proof-finder updates to Hermes Desktop."""

from __future__ import annotations

import logging
from typing import Any, Optional

logger = logging.getLogger(__name__)

PLUGIN_ID = "proof-finder"


def emit_event(event: str, payload: Optional[dict[str, Any]] = None) -> None:
    """Broadcast a plugin event on the gateway stream; safe no-op outside the gateway."""
    try:
        from hermes_cli.plugin_events import broadcast_plugin_event

        broadcast_plugin_event(PLUGIN_ID, event, payload or {})
    except Exception:
        # Outside a running gateway/Desktop host (CLI, unit tests) delivery is a no-op.
        logger.debug("proof-finder event %s skipped outside gateway", event, exc_info=True)
