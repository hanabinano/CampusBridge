from enum import StrEnum
from typing import Annotated, NotRequired

from langchain_core.runnables import RunnableConfig
from pydantic import Field

from campusbridge_agent.clients.generated.models.task_detail_view_my_role import (
    TaskDetailViewMyRole,
)
from campusbridge_agent.schemas import ApiInput, ApiModel, ApprovalParams, JsonObject, Page, Size
from campusbridge_agent.tools.search_context import checked_search
from campusbridge_agent.tools.state import ActiveTaskContext, SearchTool, ToolState


def graph_config(thread_id: str) -> RunnableConfig:
    return {"configurable": {"thread_id": thread_id}}


class ApprovalDecision(StrEnum):
    APPROVE = "approve"
    REJECT = "reject"


class Decision(ApiInput):
    type: ApprovalDecision


class ApprovalReply(ApiInput):
    approval_id: str = Field(min_length=1, max_length=64)
    decisions: Annotated[list[Decision], Field(min_length=1, max_length=1)]


class InterruptReason(StrEnum):
    ASK_USER = "ask_user"
    TOOL_APPROVAL = "tool_approval"
    AUTHENTICATION_REQUIRED = "AUTHENTICATION_REQUIRED"
    CONNECTION_RETRY = "CONNECTION_RETRY"


# LangGraph calls the channel type to initialize the reducer's empty map.
SurfaceMap = dict[str, list[JsonObject]]


def merge_surfaces(current: SurfaceMap, updates: SurfaceMap) -> SurfaceMap:
    surfaces = dict(current)
    for key, operations in updates.items():
        surfaces.pop(key, None)
        if operations:
            surfaces[key] = operations
    return dict(list(surfaces.items())[-12:])


class CampusBridgeAgentState(ToolState):
    ui_surfaces: NotRequired[Annotated[SurfaceMap, merge_surfaces]]
    context_summary: NotRequired[str | None]
    summary_until_message_id: NotRequired[str | None]
    cleared_tools_until_message_id: NotRequired[str | None]


class TaskContextView(ApiModel):
    task_id: int
    terms_version: int | None = None
    proof_id: int | None = None
    role_in_task: TaskDetailViewMyRole | None = None


def public_task(task: ActiveTaskContext | None) -> TaskContextView | None:
    return TaskContextView.model_validate(task) if task else None


class SearchContextView(ApiModel):
    tool: SearchTool
    page: Page
    count: int = Field(ge=0, le=10)
    has_more: bool
    can_paginate: bool
    selected_position: Size | None


def public_search(value: object) -> SearchContextView | None:
    """Conversation controls need page boundaries and ordinals, never filters or IDs."""
    search = checked_search(value)
    if not search:
        return None
    return SearchContextView(
        tool=search["tool"],
        page=search["page"],
        count=len(search["item_ids"]),
        has_more=search["has_more"],
        can_paginate=search["filters"] is not None,
        selected_position=search.get("selected_position"),
    )


def model_search(value: object) -> JsonObject | None:
    """Keep search filters and IDs in the model view, outside public state and memory."""
    search = checked_search(value)
    if not search:
        return None
    return {
        "tool": search["tool"],
        "filters": dict(search["filters"]) if search["filters"] is not None else None,
        "page": search["page"],
        "size": search["size"],
        "hasMore": search["has_more"],
        "itemIds": [*search["item_ids"]],
        "selectedPosition": search.get("selected_position"),
    }


class ApprovalView(ApiModel):
    approval_id: str
    action_name: str
    risk_summary: str


class ApprovalDetail(ApprovalView):
    summary: ApprovalParams = Field(validation_alias="locked_params")
