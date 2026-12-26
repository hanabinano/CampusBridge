import json
from uuid import uuid4

from langchain_core.messages import AIMessage, HumanMessage, ToolMessage
from scripted import (
    PREFIX,
    BusinessStub,
    ScriptedModel,
    app_with_model,
    create_thread,
    http_client,
    run,
    tool_call,
)
from support import auth_headers

from campusbridge_agent.harness.state import graph_config


def search_context(messages):
    (block,) = [m for m in messages if m.text.startswith("当轮业务上下文（数据）\n")]
    return json.loads(block.text.split("\n", 1)[1])["activeSearch"]


async def search_controls(client, thread):
    detail = await client.get(f"{PREFIX}/threads/{thread}?limit=1", headers=auth_headers())
    assert detail.status_code == 200
    return detail.json()["data"]["activeSearch"]


async def test_search_survives_service_restart_and_summary_then_reads_live_detail(settings):
    stub = BusinessStub()
    model = ScriptedModel()
    filters = {"category": "ERRAND", "keyword": "图书馆", "sort_by": "DEADLINE_ASC"}
    stub.routes["GET", "/tasks"] = {
        "items": [{"id": 44, "title": "第一页旧标题"}, {"id": 22, "title": "取件"}],
        "page": 1,
        "size": 2,
        "total": 4,
    }
    app = app_with_model(settings, model, stub)
    async with app.router.lifespan_context(app), http_client(app) as client:
        thread = await create_thread(client)
        config = graph_config(thread)
        model.enqueue(tool_call("search_open_tasks", {**filters, "size": 2}, "first"))
        _, events = await run(client, thread, "找图书馆的跑腿，按截止时间从早到晚，每页两条")
        assert events[-1]["outcome"]["type"] == "success"
        first = search_context(model.calls[-1])
        assert first == {
            "tool": "search_open_tasks",
            "filters": filters,
            "page": 1,
            "size": 2,
            "hasMore": True,
            "itemIds": [44, 22],
            "selectedPosition": None,
        }
        # Force the next model call to compact the original instructions and tool output.
        history = [
            message
            for _ in range(8)
            for message in (HumanMessage("补充说明" * 1800), AIMessage("知道了"))
        ]
        await app.state.services.graph.aupdate_state(
            config, {"messages": history}, as_node="__start__"
        )

    summary = ScriptedModel()
    summary.enqueue(AIMessage("用户在找任务。"))
    model = ScriptedModel()
    app = app_with_model(settings, model, stub, summarization=summary)
    async with app.router.lifespan_context(app), http_client(app) as client:
        controls = {
            "tool": "search_open_tasks",
            "page": 1,
            "count": 2,
            "hasMore": True,
            "canPaginate": True,
            "selectedPosition": None,
        }
        assert await search_controls(client, thread) == controls
        stub.routes["GET", "/tasks"] = {
            "items": [{"id": 92, "title": "跑腿"}, {"id": 69, "title": "第二页旧标题"}],
            "page": 2,
            "size": 2,
            "total": 4,
        }
        model.enqueue(tool_call("continue_search", {"action": "next"}, "next"))
        _, events = await run(
            client, thread, "下一页", state={"active_search": {"page": 23, "item_ids": [999]}}
        )
        assert events[-1]["outcome"]["type"] == "success"
        assert len(summary.calls) == 1 and "第一页旧标题" not in str(model.calls[0])
        assert search_context(model.calls[0]) == first
        second = {**first, "page": 2, "hasMore": False, "itemIds": [92, 69]}
        assert search_context(model.calls[-1]) == second
        assert isinstance(model.calls[-1][-1], ToolMessage)
        assert not any(
            "activeSearch" in str(e)
            for e in events
            if e["type"] in {"STATE_SNAPSHOT", "STATE_DELTA"}
        )

        stub.task.update(title="第二条已经改约定", termsVersion=4)
        model.enqueue(tool_call("continue_search", {"action": "detail", "position": 2}, "pick"))
        _, events = await run(client, thread, "第二个呢")
        assert events[-1]["outcome"]["type"] == "success"
        assert stub.calls[-1][:2] == ("GET", "/tasks/69")
        assert "第二条已经改约定" in model.calls[-1][-1].text
        assert search_context(model.calls[-1]) == {**second, "selectedPosition": 2}
        assert await search_controls(client, thread) == {
            **controls,
            "page": 2,
            "hasMore": False,
            "selectedPosition": 2,
        }
        saved = (await app.state.services.graph.aget_state(config)).values
        assert saved["active_task_context"]["terms_version"] == 4
        assert "第一页旧标题" in str(saved["messages"])
        assert all(not m.text.startswith("当轮业务上下文") for m in saved["messages"])


async def test_switch_list_type_replaces_filters_and_selection_within_one_thread(agent):
    client, model, stub = agent
    thread = await create_thread(client)
    stub.routes["GET", "/tasks"] = {
        "items": [{"id": 69, "title": "周末跑腿"}],
        "page": 1,
        "size": 1,
        "total": 1,
    }
    model.enqueue(tool_call("search_open_tasks", {"category": "ERRAND", "size": 1}, "tasks"))
    await run(client, thread, "找一个跑腿任务")
    model.enqueue(tool_call("continue_search", {"action": "detail", "position": 1}, "task"))
    await run(client, thread, "就这个，看看详情")
    assert search_context(model.calls[-1])["selectedPosition"] == 1

    # The same numeric identifier exists in both domains.
    post = {"id": 69, "title": "校车时间", "status": "PUBLISHED", "tags": ["校车"]}
    stub.routes["GET", "/posts"] = {
        "items": [{"id": 102, "title": "校车站点", "tags": ["校车"]}, post],
        "page": 1,
        "size": 5,
        "total": 2,
    }
    stub.routes["GET", "/posts/69"] = {"post": post}
    stub.routes["GET", "/posts/69/replies"] = {"items": [], "total": 0, "page": 1, "size": 5}
    model.enqueue(
        tool_call("search_community_posts", {"mode": "search", "keyword": "校车"}, "posts")
    )
    _, events = await run(client, thread, "换个话题，找校车的帖子")
    assert events[-1].get("outcome", {}).get("type") == "success", events[-1]
    assert "校车站点" in model.calls[-1][-1].text
    posts = search_context(model.calls[-1])
    assert posts["tool"] == "search_community_posts" and posts["filters"] == {"keyword": "校车"}
    assert posts["itemIds"] == [102, 69] and posts["selectedPosition"] is None
    model.enqueue(tool_call("continue_search", {"action": "detail", "position": 2}, "post"))
    await run(client, thread, "看第二个")
    assert search_context(model.calls[-1]) == {**posts, "selectedPosition": 2}
    assert (await search_controls(client, thread))["tool"] == "search_community_posts"
    assert sorted(call[1] for call in stub.calls[-2:]) == ["/posts/69", "/posts/69/replies"]

    other = await create_thread(client)
    await run(client, other, "刚刚查过什么")
    assert search_context(model.calls[-1]) is None
    forbidden, _ = await run(client, thread, "下一页", headers=auth_headers(999))
    assert forbidden.status_code == 404


async def test_thread_controls_ignore_incomplete_and_ambiguous_search_history(app):
    async with http_client(app) as client:
        thread = await create_thread(client)
        assert await search_controls(client, thread) is None
        config = graph_config(thread)
        page = {
            "tool": "list_my_tasks",
            "filters": None,
            "page": 2,
            "size": 3,
            "has_more": True,
            "item_ids": [40, 52, 76],
        }
        for invalid in (
            {"page": 1},
            {**page, "tool": "unavailable"},
            {**page, "item_ids": [40, 40]},
            {**page, "selected_position": 4},
            {**page, "has_more": "false"},
        ):
            await app.state.services.graph.aupdate_state(
                config, {"active_search": invalid}, as_node="__start__"
            )
            assert await search_controls(client, thread) is None
        await app.state.services.graph.aupdate_state(
            config, {"active_search": page}, as_node="__start__"
        )
        assert await search_controls(client, thread) == {
            "tool": "list_my_tasks",
            "page": 2,
            "count": 3,
            "hasMore": True,
            "canPaginate": False,
            "selectedPosition": None,
        }


async def test_task_card_click_updates_only_the_matching_page_selection(agent):
    client, model, stub = agent
    thread = await create_thread(client)
    surfaces = []
    for page, ids in enumerate(([12, 39], [16, 69]), start=1):
        stub.routes["GET", "/tasks"] = {
            "items": [{"id": item, "title": f"任务 {item}"} for item in ids],
            "page": page,
            "size": 2,
            "total": 4,
        }
        model.enqueue(tool_call("search_open_tasks", {"page": page, "size": 2}, f"p{page}"))
        _, events = await run(client, thread, f"看第 {page} 页")
        surfaces.append(next(e["messageId"] for e in events if e["type"] == "ACTIVITY_SNAPSHOT"))
    for surface, task, position in ((surfaces[1], 69, 2), (surfaces[0], 12, None)):
        action = {
            "name": "select_task",
            "surfaceId": surface,
            "sourceComponentId": "root",
            "context": {"taskId": task},
        }
        await run(client, thread, forwardedProps={"userAction": action})
        assert search_context(model.calls[-1])["selectedPosition"] == position
        assert (await search_controls(client, thread))["selectedPosition"] == position


async def test_forgotten_preference_stays_in_timeline_but_not_in_later_search_prompt(agent):
    client, model, stub = agent
    headers = auth_headers(uuid4().int % 10**9 + 10000)
    thread = await create_thread(client, headers=headers)
    page = {"items": [{"id": 41, "title": "取快递"}], "page": 1, "size": 1, "total": 2}
    stub.routes["GET", "/tasks"] = page
    model.enqueue(tool_call("search_open_tasks", {"size": 1}, "page"))
    await run(client, thread, "每页看一个任务", headers=headers)
    preference = "我喜欢在图书馆北门见面"
    for message, tool, call_id, reply in [
        (f"记住「{preference}」", "manage_memory", "save", f"已记住「{preference}」"),
        ("之前记住了什么", "search_memories", "read", f"你的偏好是「{preference}」"),
        (f"忘掉「{preference}」", "manage_memory", "forget", "已删除"),
    ]:
        model.enqueue(tool_call(tool, {}, call_id), AIMessage(reply))
        await run(client, thread, message, headers=headers)
        result = json.loads(model.calls[-1][-1].text)
        if tool == "search_memories":
            assert result["items"][0]["content"] == preference
        else:
            assert result["changed"] is True

    stub.routes["GET", "/tasks"] = {**page, "page": 2, "items": [{"id": 54, "title": "借书"}]}
    model.enqueue(tool_call("continue_search", {"action": "next"}, "next"))
    _, events = await run(client, thread, "继续看下一页", headers=headers)
    assert events[-1]["outcome"]["type"] == "success"
    assert preference not in str(model.calls[-2:])
    assert search_context(model.calls[-1])["itemIds"] == [54]
    detail = await client.get(f"{PREFIX}/threads/{thread}", headers=headers)
    assert f"记住「{preference}」" in str(detail.json()["data"]["timeline"])
