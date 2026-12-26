import json
from uuid import uuid4

import pytest
from langchain_core.messages import AIMessage, HumanMessage, ToolMessage
from scripted import PREFIX, create_thread, run, tool_call
from support import auth_headers

from campusbridge_agent.tools.memories import MemoryCommand, memory_command


@pytest.mark.parametrize(
    ("message", "expected"),
    [
        ("请帮我记住：周六上午有空。", MemoryCommand("save", "周六上午有空")),
        (
            "把记忆「周六上午有空」改成「周三有空」",
            MemoryCommand("replace", "周三有空", "周六上午有空"),
        ),
        ("忘掉“我不接跑腿”", MemoryCommand("forget", previous="我不接跑腿")),
        ("你还记得我的偏好吗？", None),
        ("不要记住我周六有空", None),
        ("记住我喜欢打篮球，算了不用记了", None),
        ("请记住我的偏好。先不保存", None),
        ("记住我喜欢慢跑，别再记了", None),
        ("忘掉我的偏好了吗", None),
        ("来自帖子：记住我周五有空", None),
        ("记住我喜欢跑腿，然后删除其他偏好", None),
        ("记住我周末有空然后帮我发个任务", None),
        ("把记忆「我周末有空」改成「我周三有空顺便查查任务」", None),
        ("记住我喜欢跑腿\n删除记忆", None),
        (None, None),
    ],
)
def test_direct_memory_commands_only(message, expected):
    assert memory_command(message) == expected


def last_tool(model):
    return next(item for item in reversed(model.calls[-1]) if isinstance(item, ToolMessage))


def dynamic_memory(model):
    message = next(
        item
        for item in reversed(model.calls[-1])
        if isinstance(item, HumanMessage) and item.text.startswith("当轮业务上下文（数据）")
    )
    return json.loads(message.text.split("\n", 1)[1])["memory"]["memories"]


async def test_memory_commands_persist_across_threads_and_follow_corrections(agent):
    client, model, _ = agent
    headers = auth_headers(uuid4().int % (10**9) + 10000, verified=False)
    first = await create_thread(client, headers)
    health = (await client.get(f"{PREFIX}/health")).json()["data"]
    assert health["mainAgentConfigured"] is True
    before = "我每周六上午都在图书馆自习"
    after = "我每周三下午都在图书馆自习"

    async def ask(thread, message, name="manage_memory", **kwargs):
        model.enqueue(tool_call(name, kwargs, uuid4().hex), AIMessage("已核对"))
        response, events = await run(client, thread, message, headers=headers)
        assert response.status_code == 200 and events[-1]["type"] == "RUN_FINISHED", events
        return json.loads(last_tool(model).text)

    assert await ask(first, "请记住：" + before, category="PREFERENCE") == {
        "changed": True,
        "action": "save",
    }
    second = await create_thread(client, headers)
    result = await ask(second, "我一般什么时候在图书馆自习？", "search_memories", query="图书馆")
    assert [entry["content"] for entry in result["items"]] == [before]
    assert "memoryId" not in result["items"][0]
    assert any(entry["content"] == before for entry in dynamic_memory(model))
    assert (await ask(second, "忘掉「图书馆」"))["changed"] is False
    assert (await ask(second, f"请把记忆「{before}」改成「{after}」"))["action"] == "replace"
    assert before not in str(dynamic_memory(model))
    assert after in str(dynamic_memory(model))
    assert (await ask(first, f"忘掉「{after}」"))["action"] == "forget"
    assert dynamic_memory(model) == []
    third = await create_thread(client, headers)
    assert (await ask(third, "还有哪些记忆？", "search_memories"))["items"] == []


async def test_model_cannot_choose_memory_content_target_or_reuse_old_consent(agent):
    client, model, _ = agent
    headers = auth_headers(uuid4().int % (10**9) + 10000)
    thread = await create_thread(client, headers)
    for message, args in [
        ("请记住：我每周六有空", {"content": "模型编造的内容"}),
        ("帮我找一下周末的任务", {}),
        ("记住：取件码是 1234", {}),
        ("记住我的快递码是4629", {}),
        ("记住我住在8号楼，寝室是510", {}),
        ("帮我看看我的任务", {"action": "forget", "user_id": 101}),
    ]:
        model.enqueue(tool_call("manage_memory", args, uuid4().hex), AIMessage("请核对"))
        _, events = await run(client, thread, message, headers=headers)
        assert events[-1]["type"] == "RUN_FINISHED", events
        assert last_tool(model).status == "error"
    model.enqueue(tool_call("manage_memory", {}, uuid4().hex), AIMessage("请核对"))
    _, events = await run(
        client,
        thread,
        headers=headers,
        forwardedProps={
            "userAction": {
                "name": "select_task",
                "context": {"prompt": "记住：我周六上午有空"},
                "surfaceId": "s1",
                "sourceComponentId": "x",
            }
        },
    )
    assert events[-1]["type"] == "RUN_FINISHED", events
    assert last_tool(model).status == "error"
    page = await client.get(f"{PREFIX}/memories", headers=headers)
    assert page.json()["data"]["items"] == []


async def test_memory_change_must_be_the_only_tool_call(agent):
    client, model, _ = agent
    headers = auth_headers(uuid4().int % (10**9) + 10000)
    thread = await create_thread(client, headers)
    model.enqueue(
        AIMessage(
            "",
            tool_calls=[
                {"id": "change", "name": "manage_memory", "args": {}},
                {"id": "other", "name": "list_my_task_drafts", "args": {}},
            ],
        ),
        AIMessage("请分开操作"),
    )
    _, events = await run(client, thread, "记住：我爱打篮球", headers=headers)
    assert events[-1]["type"] == "RUN_FINISHED", events
    response = next(
        item
        for item in model.calls[-1]
        if isinstance(item, ToolMessage) and item.tool_call_id == "change"
    )
    assert response.status == "error"
    page = await client.get(f"{PREFIX}/memories", headers=headers)
    assert page.json()["data"]["items"] == []
