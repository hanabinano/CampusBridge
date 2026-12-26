from unittest.mock import AsyncMock, Mock
from uuid import uuid4

import pytest
from langchain_core.messages import AIMessage, ToolMessage
from scripted import (
    PREFIX,
    BusinessStub,
    ScriptedModel,
    app_with_model,
    clarify,
    create_thread,
    http_client,
    run,
    thread_detail,
    tool_call,
)
from support import auth_headers


async def test_unconfigured_main_model_rejects_run_before_starting_stream(app):
    async with http_client(app) as client:
        thread = await create_thread(client)
        response, events = await run(client, thread, "帮我查询任务")
        assert response.status_code == 503
        assert response.json()["code"] == "SERVICE_UNAVAILABLE"
        assert not events
        assert (await thread_detail(client, thread))["lastMessagePreview"] is None


@pytest.mark.parametrize("via", ["text", "resume", "form"])
async def test_clarification_cannot_authorize_memory_edit_but_fresh_text_can(agent, via):
    client, model, _ = agent
    headers = auth_headers(uuid4().int % 10**9 + 10000)
    thread = await create_thread(client, headers)
    command = "记住我周六上午在图书馆学习"
    model.enqueue(clarify(), tool_call("manage_memory", {}, "resumed"), AIMessage("已收到"))
    _, events = await run(client, thread, "帮我补充这条任务", headers=headers)
    key = events[-1]["outcome"]["interrupts"][0]["id"]
    if via == "text":
        _, events = await run(client, thread, command, headers=headers)
    else:
        payload = command if via == "resume" else {"note": command}
        entry = {"interruptId": key, "status": "resolved", "payload": payload}
        _, events = await run(client, thread, resume=[entry], headers=headers)
    assert events[-1]["outcome"]["type"] == "success"
    assert isinstance(model.calls[-1][-1], ToolMessage)
    assert model.calls[-1][-1].status == "error"
    url = f"{PREFIX}/memories"
    assert (await client.get(url, headers=headers)).json()["data"]["items"] == []

    model.enqueue(tool_call("manage_memory", {}, "explicit"), AIMessage("已记住"))
    _, events = await run(client, thread, command, headers=headers)
    assert events[-1]["outcome"]["type"] == "success"
    (entry,) = (await client.get(url, headers=headers)).json()["data"]["items"]
    assert entry["content"] == "我周六上午在图书馆学习"


async def test_parallel_answers_only_send_fresh_free_text_to_recall_extraction_and_preview(
    settings,
):
    model = ScriptedModel()
    app = app_with_model(settings, model, BusinessStub())
    async with app.router.lifespan_context(app), http_client(app) as client:
        memories = app.state.services.memories
        memories.schedule = Mock()
        memories.recall = AsyncMock(return_value={})
        thread = await create_thread(client)
        calls = [clarify(key).tool_calls[0] for key in ("time", "place")]
        model.enqueue(AIMessage("", tool_calls=calls))
        prompt = "请帮我整理任务"
        _, events = await run(client, thread, prompt)
        ids = {
            item["metadata"]["surfaceId"]: item["id"]
            for item in events[-1]["outcome"]["interrupts"]
        }
        answer = "我一般周六上午方便"
        entries = [
            {"interruptId": ids["place"], "status": "resolved", "payload": {"place": "图书馆"}},
            {"interruptId": ids["time"], "status": "resolved", "payload": answer},
        ]
        _, events = await run(client, thread, resume=entries)
        assert events[-1]["outcome"]["type"] == "success"
        assert [c.args[1] for c in memories.schedule.call_args_list] == [prompt, answer]
        assert [c.args[1] for c in memories.recall.await_args_list] == [prompt, answer]
        assert (await thread_detail(client, thread))["lastMessagePreview"] == answer
