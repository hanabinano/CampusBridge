import asyncio
from enum import StrEnum
from typing import Annotated

from langchain.tools import tool
from langgraph.types import Command
from pydantic import AfterValidator, Field, StringConstraints, ValidationError

from campusbridge_agent.clients.business_api import BusinessApi, invalid_response, or_else, required
from campusbridge_agent.clients.generated.api.community import (
    create_post_with_images,
    create_reply,
    get_post_detail,
    list_children,
    list_posts,
    list_replies,
    locate_reply,
)
from campusbridge_agent.clients.generated.models.create_post_request import CreatePostRequest
from campusbridge_agent.clients.generated.models.create_reply_request import CreateReplyRequest
from campusbridge_agent.clients.generated.models.list_posts_status import ListPostsStatus
from campusbridge_agent.clients.generated.models.post_view import PostView
from campusbridge_agent.clients.generated.models.reply_view import ReplyView
from campusbridge_agent.clients.generated.models.reply_view_status import ReplyViewStatus
from campusbridge_agent.clients.generated.types import UNSET, Unset
from campusbridge_agent.errors import AgentErrorCode, BusinessApiError
from campusbridge_agent.memory.text import private_text, unsafe_instruction
from campusbridge_agent.runtime import AgentRuntimeContext
from campusbridge_agent.schemas import Page, PositiveId, Size
from campusbridge_agent.tools.common import (
    BusinessTool,
    PreparedWrite,
    ToolData,
    invalid,
    json_fields,
    paged,
    tool_result,
)
from campusbridge_agent.tools.search_context import (
    PAGE,
    SearchFilters,
    detail_selection,
    search_result,
)
from campusbridge_agent.tools.state import (
    BusinessRuntime,
    ToolState,
)

TopicTag = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=20)]

TopicTags = Annotated[
    list[TopicTag], Field(max_length=5), AfterValidator(lambda values: list(dict.fromkeys(values)))
]


def _safe_public_fields(fields: ToolData, bearer: str = "") -> ToolData:
    """Apply the same policy to notifications, reply previews and direct lookups."""
    for key in ("title", "content", "authorName", "parentAuthorName"):
        text = fields.get(key)
        if isinstance(text, str) and (private_text(text, bearer) or unsafe_instruction(text)):
            fields[key] = "请到原帖查看"
    tags = fields.get("tags")
    if isinstance(tags, list):
        fields["tags"] = [
            tag
            for tag in tags
            if isinstance(tag, str)
            and not private_text(tag, bearer)
            and not unsafe_instruction(tag)
        ]
    return fields


def post_summary(post: PostView) -> ToolData:
    fields = json_fields(
        id=post.id,
        title=post.title,
        content=post.content,
        tags=post.tags,
        status=post.status,
        author_name=post.author_name,
        author_id=post.author_id,
        reply_count=post.reply_count,
        like_count=post.like_count,
        pinned_reply_id=post.pinned_reply_id,
        created_at=post.created_at,
    )
    return _safe_public_fields(fields)


def reply_summary(reply: ReplyView, bearer: str = "") -> ToolData:
    fields = json_fields(
        id=reply.id,
        post_id=reply.post_id,
        root_reply_id=reply.root_reply_id,
        parent_reply_id=reply.parent_reply_id,
        content=reply.content,
        author_name=reply.author_name,
        parent_author_name=reply.parent_author_name,
        author_id=reply.author_id,
        created_at=reply.created_at,
        child_count=reply.child_count,
        like_count=reply.like_count,
    )
    return _safe_public_fields(fields, bearer)


class PostReadMode(StrEnum):
    SEARCH = "search"
    DETAIL = "detail"
    REPLY = "reply"
    REPLY_CHILDREN = "reply_children"


class PostWriteMode(StrEnum):
    POST = "post"
    REPLY = "reply"


def reply_view(reply: ReplyView) -> ToolData:
    return {
        **reply_summary(reply),
        "childPreview": [reply_summary(item) for item in or_else(reply.child_preview, [])[:3]],
    }


class PostFilters(SearchFilters):
    tag: str | None = None


async def read_post_page(
    business: BusinessApi,
    runtime: BusinessRuntime,
    filters: PostFilters,
    page: int,
    size: int,
) -> Command[str]:
    result = await business.call(
        runtime.context,
        list_posts.asyncio_detailed(
            client=business.client,
            keyword=filters.keyword or UNSET,
            tag=filters.tag or UNSET,
            status=ListPostsStatus.PUBLISHED,
            page=page,
            size=size,
        ),
    )
    return search_result(
        runtime,
        paged(result, post_summary, size=size),
        tool="search_community_posts",
        filters=filters,
        page=page,
        size=size,
    )


async def read_post_detail(
    business: BusinessApi, runtime: BusinessRuntime, post_id: int, page: int = 1, size: int = 5
) -> Command[str]:
    context = runtime.context
    detail, replies = await asyncio.gather(
        business.call(
            context, get_post_detail.asyncio_detailed(client=business.client, post_id=post_id)
        ),
        business.call(
            context,
            list_replies.asyncio_detailed(
                client=business.client, post_id=post_id, size=size, page=page
            ),
        ),
    )
    post = required(detail.post)
    if type(post.id) is not int or post.id != post_id:
        raise invalid_response()
    return tool_result(
        runtime,
        {
            "post": post_summary(post),
            "pinnedReply": reply_view(detail.pinned_reply)
            if not isinstance(detail.pinned_reply, Unset)
            else None,
            "replies": paged(replies, reply_view, size=size),
        },
        **detail_selection(runtime, "post", post_id),
    )


async def read_post_reply(
    business: BusinessApi, runtime: BusinessRuntime, post_id: int, reply_id: int, size: int
) -> Command[str]:
    """Locate a published reply, then verify the exact row on the currently visible page."""
    context = runtime.context
    location = await business.call(
        context,
        locate_reply.asyncio_detailed(client=business.client, post_id=post_id, reply_id=reply_id),
    )
    root = required(location.root_id)
    is_child = not isinstance(location.child_offset, Unset)
    offset = location.child_offset if is_child else location.root_offset
    if (
        type(root) is not int
        or root <= 0
        or is_child != (root != reply_id)
        or type(offset) is not int
        or offset < 0
    ):
        raise invalid_response()
    try:
        page = PAGE.validate_python(offset // size + 1)
    except ValidationError as exc:
        raise invalid_response() from exc
    result = await business.call(
        context,
        list_children.asyncio_detailed(
            client=business.client, post_id=post_id, root_reply_id=root, page=page, size=size
        )
        if is_child
        else list_replies.asyncio_detailed(
            client=business.client, post_id=post_id, page=page, size=size
        ),
    )
    # Deletions can move rows between the two requests. Never substitute a neighbour at
    # the old offset or fall back to the text originally attached to a notification.
    target = next(
        (r for r in required(result.items) if type(r.id) is int and r.id == reply_id), None
    )
    if (
        target is None
        or type(target.post_id) is not int
        or target.post_id != post_id
        or target.status != ReplyViewStatus.PUBLISHED
        or target.root_reply_id != (root if is_child else UNSET)
    ):
        raise BusinessApiError(
            AgentErrorCode.RESOURCE_NOT_FOUND, "这条回复已不可见或位置已变，请刷新后重试"
        )
    reply = reply_summary(target, context.bearer_token)
    return tool_result(
        runtime,
        {"reply": reply, "page": page, "size": size},
        **detail_selection(runtime, "post", post_id),
    )


def community_tools(business: BusinessApi) -> list[BusinessTool]:
    call = business.call

    async def prepare_community_write(
        context: AgentRuntimeContext,
        state: ToolState,
        *,
        mode: PostWriteMode,
        content: str,
        title: str | None,
        tags: list[str] | None,
        post_id: int | None,
        parent_reply_id: int | None,
    ) -> PreparedWrite:
        if mode == PostWriteMode.POST:
            if not title:
                raise invalid("请填写帖子标题")
            if post_id or parent_reply_id:
                raise invalid("请明确要发新帖还是回复已有帖子")
            return PreparedWrite(
                "发布社区帖子",
                json_fields(mode=mode, title=title, content=content, tags=tags or []),
                "提交后按内容检查结果公开或送审。",
            )
        if tags or title or len(content) > 2000:
            raise invalid("回复只填写正文，最多 2000 字")
        if not post_id:
            raise invalid("请指定帖子编号")
        locked = json_fields(mode=mode, content=content, post_id=post_id)
        if parent_reply_id:
            locked["parentReplyId"] = parent_reply_id
        return PreparedWrite("回复社区帖子", locked, "回复将公开展示。")

    @tool
    async def search_community_posts(
        mode: PostReadMode,
        runtime: BusinessRuntime,
        keyword: str | None = None,
        tag: str | None = None,
        post_id: PositiveId | None = None,
        reply_id: PositiveId | None = None,
        root_reply_id: PositiveId | None = None,
        page: Page = 1,
        size: Size = 5,
    ) -> Command[str]:
        """search 按关键词或标签查帖子，detail 读详情，reply_children 查楼中楼。
        reply 仅按 post_id 和 reply_id 实时定位指定公开回复（含楼中楼），无需页码。
        帖子列表翻页和按序号查看用 continue_search。
        """
        context = runtime.context
        if reply_id is not None and mode != PostReadMode.REPLY:
            raise invalid("按回复编号定位请使用 reply 模式")
        if mode == PostReadMode.SEARCH:
            if post_id or root_reply_id:
                raise invalid("按编号查帖请使用 detail，查楼中楼请使用 reply_children")
            filters = PostFilters(keyword=keyword, tag=tag)
            return await read_post_page(business, runtime, filters, page, size)
        if post_id is None:
            raise invalid("请指定帖子编号")
        if keyword or tag:
            raise invalid("关键词和标签仅用于搜索帖子")
        if mode == PostReadMode.REPLY:
            if reply_id is None or root_reply_id is not None or page != 1:
                raise invalid("定位回复只需帖子编号和回复编号，无需指定楼层或页码")
            return await read_post_reply(business, runtime, post_id, reply_id, size)
        if mode == PostReadMode.REPLY_CHILDREN:
            if root_reply_id is None:
                raise invalid("请指定一级回复编号")
            result = await call(
                context,
                list_children.asyncio_detailed(
                    client=business.client,
                    post_id=post_id,
                    root_reply_id=root_reply_id,
                    page=page,
                    size=size,
                ),
            )
            return tool_result(
                runtime,
                paged(result, reply_view, size=size),
                **detail_selection(runtime, "post", post_id),
            )
        if root_reply_id:
            raise invalid("查楼中楼请使用 reply_children")
        return await read_post_detail(business, runtime, post_id, page, size)

    @tool
    async def publish_community_post(
        mode: PostWriteMode,
        content: Annotated[str, Field(min_length=1, max_length=5000, pattern=r"\S")],
        runtime: BusinessRuntime,
        title: Annotated[str, Field(min_length=1, max_length=100, pattern=r"\S")] | None = None,
        tags: TopicTags | None = None,
        post_id: PositiveId | None = None,
        parent_reply_id: PositiveId | None = None,
    ) -> Command[str]:
        """审批后发布校园社区帖子或回复，支持两级楼中楼。"""
        if mode == PostWriteMode.POST:
            assert title is not None
            result = await call(
                runtime.context,
                create_post_with_images.asyncio_detailed(
                    client=business.client,
                    body=CreatePostRequest(
                        title=title,
                        content=content,
                        tags=tags or [],
                    ),
                ),
            )
            data = json_fields(
                id=result.id,
                title=result.title,
                status=result.status,
                tags=result.tags,
            )
        else:
            assert post_id is not None
            result = await call(
                runtime.context,
                create_reply.asyncio_detailed(
                    client=business.client,
                    post_id=post_id,
                    body=CreateReplyRequest(
                        content=content, parent_reply_id=parent_reply_id or UNSET
                    ),
                ),
            )
            data = json_fields(
                id=result.id,
                post_id=result.post_id,
                parent_reply_id=result.parent_reply_id,
                root_reply_id=result.root_reply_id,
                status=result.status,
            )
        return tool_result(runtime, data)

    return [
        BusinessTool(search_community_posts),
        BusinessTool(publish_community_post, prepare_community_write),
    ]
