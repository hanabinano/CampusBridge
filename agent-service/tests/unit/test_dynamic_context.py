from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from ag_ui.core import ResumeEntry
from langchain_anthropic import ChatAnthropic
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage, ToolMessage
from langgraph.types import Interrupt

from campusbridge_agent.api.inputs import prepare_questions
from campusbridge_agent.clients.business_api import BusinessApi
from campusbridge_agent.clients.generated.models.user_view_role import UserViewRole
from campusbridge_agent.errors import AgentErrorCode, ApiError
from campusbridge_agent.harness.agent import DynamicContextInjectionMiddleware
from campusbridge_agent.runtime import AgentRuntimeContext, TurnReferences
from campusbridge_agent.schemas import ThreadReferences
from campusbridge_agent.tools.registry import ToolRegistry


async def test_dynamic_context_preserves_native_anthropic_request_format():
    model = ChatAnthropic(model="claude-sonnet-4-5", api_key="example-unused-key")
    runtime = SimpleNamespace(
        context=AgentRuntimeContext(
            1,
            "test-session",
            UserViewRole.USER,
            True,
            "sensitive-test-token",
            "trace",
        )
    )
    messages = [
        HumanMessage("查看草稿"),
        AIMessage(
            content="",
            tool_calls=[
                {
                    "name": "list_my_task_drafts",
                    "args": {},
                    "id": "tool-1",
                }
            ],
        ),
        ToolMessage("草稿列表为空", tool_call_id="tool-1"),
        HumanMessage("继续"),
    ]
    request = SimpleNamespace(
        runtime=runtime,
        state={
            "active_draft_id": 3,
            "active_task_context": {"task_id": 42, "native_proof_id": 22, "proof_id": 22},
        },
        messages=messages,
        override=lambda **changes: changes,
    )

    async def render(prepared):
        return model._get_request_payload([SystemMessage("静态提示词"), *prepared["messages"]])

    payload = await DynamicContextInjectionMiddleware(frozenset()).awrap_model_call(request, render)
    assert payload["system"] == "静态提示词"
    assert "activeDraftId" in str(payload["messages"][-1]["content"])
    assert "sensitive-test-token" not in str(payload)
    assert '"taskId": 42' in str(payload["messages"][-1]["content"])
    assert "native_proof_id" not in str(payload)


async def test_unverified_users_can_access_community_but_not_drafts_or_recruitment():
    business = BusinessApi("http://business")
    try:
        registry = ToolRegistry.build(business)
        request = SimpleNamespace(
            runtime=SimpleNamespace(
                context=AgentRuntimeContext(
                    1, "session", UserViewRole.USER, False, "token", "trace"
                )
            ),
            state={},
            tools=list(registry.tools.values()),
            messages=[HumanMessage("我能做什么")],
            override=lambda **changes: changes,
        )

        async def names(prepared):
            return {tool.name for tool in prepared["tools"]}

        visible = await DynamicContextInjectionMiddleware(registry.verified_only).awrap_model_call(
            request, names
        )
        assert {"get_my_account_overview", "publish_community_post", "search_open_tasks"} <= visible
        assert not visible.intersection(
            {
                "save_task_draft",
                "publish_task",
                "edit_task",
                "accept_task_directly",
                "submit_task_application",
            }
        )
    finally:
        await business.close()


@pytest.mark.parametrize("draft_version", [None, 3])
def test_pre_upgrade_clarification_retains_explicit_selection_without_rebasing(draft_version):
    newer = ThreadReferences(draft_id=81, draft_version=5, task_id=71, proof_id=42)
    context = AgentRuntimeContext(
        1, "session", UserViewRole.USER, True, "token", "trace", refs=TurnReferences(viewed=newer)
    )
    selection = {"draft_id": 81, "draft_version": draft_version, "task_id": 92}
    pending = {"old": Interrupt(id="old", value={"type": "ask_user", "selection": selection})}
    reply = ResumeEntry(interrupt_id="old", status="resolved", payload="送到图书馆")
    answers, resumed = prepare_questions(pending, [reply], context)
    assert answers[0].payload == resumed.user_text == "送到图书馆"
    assert resumed.refs.selection.task_id == resumed.refs.viewed.task_id == 92
    assert resumed.refs.viewed.proof_id is None
    assert resumed.refs.viewed.draft_version == draft_version
    assert resumed.run.user_message is None

    broken = {"old": Interrupt(id="old", value={"type": "ask_user"})}
    with pytest.raises(ApiError) as error:
        prepare_questions(broken, [reply], context)
    assert error.value.code == AgentErrorCode.INTERRUPT_PENDING


async def test_opaque_resume_cannot_reuse_previous_text_for_personalized_recall():
    context = AgentRuntimeContext(1, "session", UserViewRole.USER, True, "token", "trace")
    memories = SimpleNamespace(recall=AsyncMock())
    request = SimpleNamespace(
        runtime=SimpleNamespace(context=context),
        state={},
        messages=[
            HumanMessage("查询我的偏好"),
            AIMessage("", tool_calls=[{"name": "ask_user", "args": {}, "id": "form"}]),
            ToolMessage(
                '{"note":"旧内容"}', tool_call_id="form", response_metadata={"userReply": True}
            ),
        ],
        override=lambda **changes: changes,
    )
    await DynamicContextInjectionMiddleware(frozenset(), memories).awrap_model_call(
        request, AsyncMock()
    )
    memories.recall.assert_not_awaited()
