from typing import Literal

from langchain_core.messages import ToolCall
from langgraph.types import Command
from pydantic import BaseModel, ConfigDict, TypeAdapter, ValidationError

from campusbridge_agent.memory.text import private_text, unsafe_instruction
from campusbridge_agent.schemas import Page
from campusbridge_agent.tools.common import ToolData, tool_result
from campusbridge_agent.tools.state import (
    BusinessRuntime,
    SearchContext,
    SearchTool,
    ToolUpdates,
    parallel_calls,
)

PAGE = TypeAdapter(Page)
SEARCH_CONTEXT = TypeAdapter(SearchContext)
SEARCH_READS = {
    "search_open_tasks",
    "list_my_tasks",
    "search_community_posts",
    "continue_search",
    "get_task_detail",
    "get_fulfillment_detail",
}


def starts_search(call: ToolCall) -> bool:
    if call["name"] == "search_community_posts":
        return call["args"].get("mode") not in ("detail", "reply", "reply_children")
    return call["name"] in {"search_open_tasks", "list_my_tasks"}


class SearchFilters(BaseModel):
    """Only allow declared filters on replay, never tool names, credentials or record IDs."""

    model_config = ConfigDict(extra="forbid")
    keyword: str | None = None

    def for_checkpoint(self, runtime: BusinessRuntime) -> dict[str, str] | None:
        values = self.model_dump(mode="json", exclude_none=True)
        if any(
            len(value) > 100
            or private_text(value, runtime.context.bearer_token)
            or unsafe_instruction(value)
            for value in values.values()
        ):
            # Truncating a filter would change the query. Detail by recorded ID is still safe.
            return None
        return values


def checked_search(value: object) -> SearchContext | None:
    try:
        search = SEARCH_CONTEXT.validate_python(value, strict=True)
    except ValidationError:
        return None
    ids = search["item_ids"]
    if (
        len(ids) > search["size"]
        or len(set(ids)) != len(ids)
        or search.get("selected_position", 0) > len(ids)
    ):
        return None
    return search


def search_result(
    runtime: BusinessRuntime,
    data: ToolData,
    *,
    tool: SearchTool,
    filters: SearchFilters,
    page: int,
    size: int,
) -> Command[str]:
    items = data.get("items")
    search = None
    if (
        isinstance(items, list)
        and data.get("page") == page
        and data.get("size") == size
        and not parallel_calls(runtime, SEARCH_READS)
    ):
        # Keep the exact displayed order. A missing ID must not shift later ordinals.
        search = checked_search(
            {
                "tool": tool,
                "filters": filters.for_checkpoint(runtime),
                "page": page,
                "size": size,
                "has_more": data.get("hasMore"),
                "item_ids": [row.get("id") if isinstance(row, dict) else None for row in items],
            }
        )
    return tool_result(
        runtime,
        data,
        card=("TaskList", data) if tool == "search_open_tasks" else None,
        active_search=search,
    )


def detail_selection(
    runtime: BusinessRuntime, kind: Literal["task", "post"], item_id: int
) -> ToolUpdates:
    if parallel_calls(runtime, SEARCH_READS):
        return {"active_search": None}
    return select_search_item(runtime.state.get("active_search"), kind, item_id)


def select_search_item(value: object, kind: Literal["task", "post"], item_id: int) -> ToolUpdates:
    search = checked_search(value)
    if not search:
        return {}
    search.pop("selected_position", None)
    same_kind = (search["tool"] == "search_community_posts") == (kind == "post")
    if same_kind and item_id in search["item_ids"]:
        search["selected_position"] = search["item_ids"].index(item_id) + 1
    return {"active_search": search}
