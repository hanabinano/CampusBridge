from enum import StrEnum

from langchain.tools import tool
from langgraph.types import Command
from pydantic import ValidationError

from campusbridge_agent.clients.business_api import BusinessApi
from campusbridge_agent.schemas import Size
from campusbridge_agent.tools.common import BusinessTool, check_selected_task, invalid
from campusbridge_agent.tools.community import PostFilters, read_post_detail, read_post_page
from campusbridge_agent.tools.search_context import PAGE, SEARCH_READS, checked_search
from campusbridge_agent.tools.state import BusinessRuntime, parallel_calls
from campusbridge_agent.tools.tasks import (
    MyTaskFilters,
    OpenTaskFilters,
    read_task_detail,
    read_task_page,
)


class SearchAction(StrEnum):
    NEXT = "next"
    PREVIOUS = "previous"
    REFRESH = "refresh"
    DETAIL = "detail"


def continuation_tools(business: BusinessApi) -> list[BusinessTool]:
    @tool
    async def continue_search(
        action: SearchAction,
        runtime: BusinessRuntime,
        position: Size | None = None,
    ) -> Command[str]:
        """沿用当前会话最近的公开任务、本人任务或帖子列表。next/previous 翻页，refresh 刷新本页。
        detail 按本页原顺序读取实时详情，仅此操作必填 position（从 1 开始的序号，非业务编号）。
        只读，单独调用。没有明确列表或序号时请用户先澄清。
        """
        search = checked_search(runtime.state.get("active_search"))
        if not search:
            raise invalid("没有唯一可用的搜索列表，请先明确要查询的任务或帖子")
        if parallel_calls(runtime, SEARCH_READS):
            raise invalid("请单独翻页或按序号查看详情，避免混淆不同列表")

        source = search["tool"]
        if action == SearchAction.DETAIL:
            if position is None or not 1 <= position <= len(search["item_ids"]):
                raise invalid("请指定本页已有条目的序号，从 1 开始计数")
            item_id = search["item_ids"][position - 1]
            if source == "search_community_posts":
                return await read_post_detail(business, runtime, item_id)
            check_selected_task(runtime.context, item_id)
            return await read_task_detail(business, runtime, item_id)

        if position is not None:
            raise invalid("仅查看详情时填写序号，翻页或刷新后再选择条目")
        filters = search["filters"]
        if filters is None:
            raise invalid("未保留本次筛选条件，请重新提供不含隐私的简短关键词")
        page = search["page"]
        size = search["size"]
        if action == SearchAction.NEXT:
            if not search["has_more"]:
                raise invalid("上次查询已到最后一页，可刷新本页或更改筛选条件")
            page += 1
        elif action == SearchAction.PREVIOUS:
            if page == 1:
                raise invalid("当前已是第一页")
            page -= 1
        try:
            PAGE.validate_python(page)
            if source == "search_community_posts":
                query = PostFilters.model_validate(filters)
            elif source == "search_open_tasks":
                query = OpenTaskFilters.model_validate(filters)
            else:
                query = MyTaskFilters.model_validate(filters)
        except ValidationError as exc:
            raise invalid("页码或筛选条件已失效，请重新查询") from exc
        if isinstance(query, PostFilters):
            return await read_post_page(business, runtime, query, page, size)
        return await read_task_page(business, runtime, query, page, size)

    return [BusinessTool(continue_search)]
