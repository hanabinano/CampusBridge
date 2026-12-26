from scripted import PREFIX, approval, create_thread, run, task_fields, tool_call
from support import auth_headers

from campusbridge_agent.ui.operations import Operations


def record(events, component):
    snapshots = [
        event["content"]["a2ui_operations"]
        for event in events
        if event["type"] == "ACTIVITY_SNAPSHOT"
        and event["messageId"].startswith("record_")
        and "createSurface" in event["content"]["a2ui_operations"][0]
    ]
    ops = next(
        ops
        for ops in snapshots
        if ops[1]["updateComponents"]["components"][0]["component"] == component
    )
    assert len(Operations.validate_python(ops)) == 3
    return ops, ops[2]["updateDataModel"]["value"]


async def test_search_page_creates_cards_and_history_without_model_rewriting_results(agent):
    client, model, stub = agent
    thread = await create_thread(client)
    campus = "主校区"
    for index, keyword in enumerate(("包裹", "图书"), 1):
        stub.routes[("GET", "/tasks")] = {
            "items": [
                {
                    **stub.task,
                    "id": index,
                    "campus": campus,
                    "title": f"代取{keyword}",
                    "rewardAmount": 8,
                    "routeHint": "不应出现在卡片",
                }
            ],
            "total": 2,
            "page": 1,
            "size": 1,
        }
        model.enqueue(
            tool_call(
                "search_open_tasks",
                {"campus": campus, "keyword": keyword, "size": 1},
                f"search{index}",
            )
        )
        _, events = await run(client, thread, f"给我看一条{campus}代取{keyword}任务")
        ops, fields = record(events, "TaskList")
        assert fields["total"] == 2 and fields["hasMore"]
        assert len(fields["items"]) == 1
        item = fields["items"][0]
        assert (item["campus"], item["id"], item["rewardAmount"]) == (campus, index, 8)
        assert "不应出现在卡片" not in str(ops)
        detail = await client.get(f"{PREFIX}/threads/{thread}", headers=auth_headers())
        cards = [i for i in detail.json()["data"]["timeline"] if i["kind"] == "surface"]
        assert len(cards) == index
        assert cards[-1]["operations"] == ops


async def test_draft_card_rejection_then_reapproval_publishes_exactly_once(agent):
    client, model, stub = agent
    thread = await create_thread(client)
    model.enqueue(tool_call("save_task_draft", {"fields": task_fields()}, "save"))
    _, events = await run(client, thread, "保存到我的草稿")
    _, draft = record(events, "TaskDraftEditor")
    assert draft["draftId"] == 100 and draft["draftVersion"] == 1
    assert draft["fields"]["rewardAmount"] == 10
    assert draft["missingRequiredFields"] == []

    model.enqueue(tool_call("publish_task", {}, "first"))
    _, first = await run(client, thread, "申请发布")
    _, rejected = await run(client, thread, resume=approval(first, "reject"))
    assert rejected[-1]["outcome"]["type"] == "success"
    assert not stub.publish_requests and 100 in stub.drafts
    model.enqueue(tool_call("publish_task", {}, "second"))
    _, second = await run(client, thread, "重新发布")
    decision = approval(second)
    _, result = await run(client, thread, resume=decision)
    _, task = record(result, "TaskCard")
    assert task["taskId"] == 69 and task["title"] == draft["fields"]["title"]
    assert task["rewardAmount"] == 10
    await run(client, thread, resume=decision)
    assert len(stub.publish_requests) == 1


async def test_comparison_and_tracker_show_only_task_scoped_records(agent):
    client, model, stub = agent
    stub.task.update(matchingMode="APPLICATION", myRole="REQUESTER")
    stub.routes[("GET", "/tasks/69/applications")] = [
        {
            "applicationId": 7,
            "applicantId": 202,
            "nickname": "小林",
            "status": "PENDING",
            "message": "下午到",
            "completedCount": 4,
            "reviewCount": 3,
            "positiveRate": 100,
        }
    ]
    thread = await create_thread(client)
    model.enqueue(tool_call("list_task_applications", {"task_id": 69}, "candidates"))
    _, events = await run(client, thread, "比较申请人")
    _, comparison = record(events, "ApplicantComparison")
    assert comparison["taskId"] == 69 and comparison["applicants"][0]["nickname"] == "小林"
    stub.task.update(status="IN_PROGRESS", providerId=202, routeHint="只在任务详情显示")
    model.enqueue(tool_call("get_fulfillment_detail", {"task_id": 69}, "progress"))
    _, events = await run(client, thread, "查进度")
    ops, progress = record(events, "FulfillmentTracker")
    assert progress["taskId"] == 69 and progress["status"] == "IN_PROGRESS"
    assert "只在任务详情显示" not in str(ops)


async def test_legacy_card_cannot_hide_other_messages_or_change_the_checkpoint(app):
    """Old catalogs accepted free text for status. New cards must use business enums."""
    from copy import deepcopy

    import pytest
    from langchain_core.messages import HumanMessage, ToolMessage
    from scripted import http_client, thread_detail

    from campusbridge_agent.harness.state import graph_config
    from campusbridge_agent.ui.operations import surface_operations

    graph = app.state.services.graph
    async with http_client(app) as client:
        thread = await create_thread(client)
        config = graph_config(thread)
        root = {"id": "root", "component": "TaskCard", "taskId": 7, "title": "图书归还"}
        valid = surface_operations("record_valid", [root], {})
        old = surface_operations("record_old", [root], {})
        old[1]["updateComponents"]["components"][0]["status"] = "已结束"
        with pytest.raises(ValueError):
            surface_operations("record_new", [{**root, "status": "已结束"}], {})
        surfaces = {"record_old": old, "record_valid": valid}
        previous = deepcopy(surfaces)
        messages = [
            HumanMessage("列出借书任务", id="question"),
            *[
                ToolMessage("{}", id=key, tool_call_id=key, response_metadata={"surfaceId": key})
                for key in surfaces
            ],
        ]
        await graph.aupdate_state(
            config, {"messages": messages, "ui_surfaces": surfaces}, as_node="__start__"
        )
        state = await thread_detail(client, thread)
        first, fallback, current = state["timeline"]
        assert first["content"] == "列出借书任务"
        assert fallback["itemId"] == "surface:record_old"
        assert fallback["kind"] == "message" and "卡片" in fallback["content"]
        assert current["operations"] == valid
        assert (await graph.aget_state(config)).values["ui_surfaces"] == previous
