import json

import httpx2
import pytest
from langchain_core.messages import AIMessage
from scripted import (
    BusinessStub,
    ScriptedModel,
    app_with_model,
    approval,
    create_thread,
    http_client,
    run,
    success,
    tool_call,
)


class SearchStub(BusinessStub):
    def __init__(self):
        super().__init__()
        self.queries = []
        self.ids = [71, 83, 80, 69]

    async def respond(self, request):
        path = request.url.path.removeprefix("/api/v1")
        params = dict(request.url.params)
        self.queries.append((path, params))
        assert request.method == "GET"
        if path in {"/tasks", "/users/me/tasks", "/posts"}:
            page, size = int(params["page"]), int(params["size"])
            ids = self.ids[(page - 1) * size : page * size]
            return success(
                {
                    "items": [{"id": n, "title": f"原始条目 {n}", "tags": []} for n in ids],
                    "page": page,
                    "size": size,
                    "total": len(self.ids),
                }
            )
        return await super().respond(request)


def tool_data(events):
    return [json.loads(event["content"]) for event in events if event["type"] == "TOOL_CALL_RESULT"]


@pytest.mark.parametrize(
    ("name", "path", "args", "expected"),
    [
        (
            "search_open_tasks",
            "/tasks",
            {"campus": "主校区", "category": "ERRAND", "reward_type": "FREE", "sort_by": "OLDEST"},
            {"campus": "主校区", "category": "ERRAND", "rewardType": "FREE", "sortBy": "OLDEST"},
        ),
        (
            "list_my_tasks",
            "/users/me/tasks",
            {
                "role": "PROVIDER",
                "category": "AGENCY",
                "status": "IN_PROGRESS",
                "sort_by": "NEWEST",
            },
            {"role": "PROVIDER", "category": "AGENCY", "status": "IN_PROGRESS", "sortBy": "NEWEST"},
        ),
        (
            "search_community_posts",
            "/posts",
            {"mode": "search", "tag": "自习搭子"},
            {"status": "PUBLISHED", "tag": "自习搭子"},
        ),
    ],
)
async def test_exact_query_replay_and_live_detail_by_displayed_position(
    settings, name, path, args, expected
):
    stub, model = SearchStub(), ScriptedModel()
    app = app_with_model(settings, model, stub)
    async with app.router.lifespan_context(app), http_client(app) as client:
        thread = await create_thread(client)
        query = {**args, "keyword": "图书馆", "size": 2}
        expected = {**expected, "keyword": "图书馆", "size": "2"}
        model.enqueue(tool_call(name, query, "first"))
        _, first = await run(client, thread, "找图书馆相关的，每次两条")
        assert [item["id"] for item in tool_data(first)[0]["items"]] == [71, 83]
        model.enqueue(tool_call("continue_search", {"action": "next"}, "second"))
        _, second = await run(client, thread, "下一页")
        page = tool_data(second)[0]
        assert [item["id"] for item in page["items"]] == [80, 69]
        assert not page["hasMore"]
        assert stub.queries == [(path, {**expected, "page": str(i)}) for i in (1, 2)]

        # A reorder since the last run must not redirect detail to a different record.
        stub.ids.reverse()
        stub.task.update(title="刚刚修改的标题", routeHint="请勿展示此路线")
        stub.routes["GET", "/posts/69"] = {
            "post": {"id": 69, "title": "刚刚修改的标题", "tags": []}
        }
        stub.routes["GET", "/posts/69/replies"] = {"items": [{"id": 55, "content": "最新回复"}]}
        model.enqueue(tool_call("continue_search", {"action": "detail", "position": 2}, "detail"))
        _, detail = await run(client, thread, "上面第二条的详情呢")
        result = tool_data(detail)[0]
        if path == "/posts":
            assert result["post"]["title"] == "刚刚修改的标题"
            assert result["replies"]["items"][0]["content"] == "最新回复"
            assert sorted(p for p, _ in stub.queries[2:]) == ["/posts/69", "/posts/69/replies"]
        else:
            assert result["title"] == "刚刚修改的标题"
            assert result["routeHintAvailable"] and "请勿展示此路线" not in str(detail)
            assert stub.queries[2:] == [("/tasks/69", {})]
        count = len(stub.queries)
        model.enqueue(tool_call("continue_search", {"action": "next"}, "end"))
        _, end = await run(client, thread, "再翻一页")
        assert "最后一页" in tool_data(end)[0]["message"]
        assert len(stub.queries) == count
        for action, page, ids in (("refresh", 2, [83, 71]), ("previous", 1, [69, 80])):
            model.enqueue(tool_call("continue_search", {"action": action}, action))
            _, events = await run(client, thread, action)
            assert [item["id"] for item in tool_data(events)[0]["items"]] == ids
            assert stub.queries[-1] == (path, {**expected, "page": str(page)})


async def test_no_cross_thread_or_ambiguous_parallel_results(agent):
    client, model, stub = agent
    thread = await create_thread(client)
    stub.routes["GET", "/tasks"] = {"items": [{"id": 69}], "page": 1, "size": 5, "total": 1}
    stub.routes["GET", "/posts"] = {
        "items": [{"id": 72, "tags": []}],
        "page": 1,
        "size": 5,
        "total": 1,
    }
    model.enqueue(tool_call("search_open_tasks", {}, "start"))
    await run(client, thread, "看任务")
    model.enqueue(tool_call("continue_search", {"action": "detail", "position": 1}, "isolated"))
    _, other = await run(client, await create_thread(client), "看第一条")
    assert tool_data(other)[0]["code"] == "VALIDATION_FAILED"
    assert [call[1] for call in stub.calls] == ["/tasks"]

    model.enqueue(
        AIMessage(
            "",
            tool_calls=[
                {"id": "t", "name": "search_open_tasks", "args": {}},
                {"id": "p", "name": "search_community_posts", "args": {"mode": "search"}},
            ],
        )
    )
    _, both = await run(client, thread, "看看任务和帖子")
    assert sorted(row["items"][0]["id"] for row in tool_data(both)) == [69, 72]
    assert both[-1]["outcome"]["type"] == "success"
    model.enqueue(tool_call("continue_search", {"action": "detail", "position": 1}, "unclear"))
    _, reply = await run(client, thread, "看第一个")
    assert tool_data(reply)[0]["code"] == "VALIDATION_FAILED"
    assert len(stub.calls) == 3


async def test_bad_positions_and_revoked_access_never_fall_back_to_cached_rows(agent):
    client, model, stub = agent
    thread = await create_thread(client)
    stub.routes["GET", "/tasks"] = {
        "items": [{"id": 69, "title": "过期的标题"}],
        "page": 1,
        "size": 5,
        "total": 1,
    }
    model.enqueue(tool_call("search_open_tasks", {}, "search"))
    await run(client, thread, "看任务")
    for n, args in enumerate(
        [
            {"action": "detail"},
            {"action": "detail", "position": 2},
            {"action": "previous"},
            {"action": "refresh", "position": 1},
        ]
    ):
        model.enqueue(tool_call("continue_search", args, f"bad{n}"))
        _, events = await run(client, thread, "这个呢")
        assert tool_data(events)[0]["code"] == "VALIDATION_FAILED"
    assert len(stub.calls) == 1
    stub.routes["GET", "/tasks/69"] = httpx2.Response(403, json={"message": "已无权查看"})
    model.enqueue(tool_call("continue_search", {"action": "detail", "position": 1}, "revoked"))
    _, events = await run(client, thread, "看第一条任务")
    assert tool_data(events)[0]["code"] == "ACCESS_DENIED"
    assert "过期的标题" not in str(tool_data(events))
    assert [c[1] for c in stub.calls] == ["/tasks", "/tasks/69"]


@pytest.mark.parametrize(
    ("name", "args", "code"),
    [
        ("search_community_posts", {"mode": "search"}, "ACCESS_DENIED"),
        ("list_my_tasks", {"size": False}, "VALIDATION_FAILED"),
        ("search_open_tasks", {"page": 0}, "VALIDATION_FAILED"),
    ],
)
async def test_failed_replacement_search_clears_old_ordinals(agent, name, args, code):
    client, model, stub = agent
    thread = await create_thread(client)
    stub.routes["GET", "/tasks"] = {"items": [{"id": 69}], "page": 1, "size": 5, "total": 1}
    stub.routes["GET", "/posts"] = httpx2.Response(403, json={"message": "已无权查看"})
    model.enqueue(tool_call("search_open_tasks", {}, "old"))
    await run(client, thread, "看看大厅")
    model.enqueue(tool_call(name, args, "replace"))
    _, failed = await run(client, thread, "改查另一组")
    assert tool_data(failed)[0]["code"] == code
    model.enqueue(tool_call("continue_search", {"action": "detail", "position": 1}, "unclear"))
    _, events = await run(client, thread, "看第一个")
    assert "没有唯一可用的搜索列表" in tool_data(events)[0]["message"]
    assert not any(path == "/tasks/69" for _, path, *_ in stub.calls)


async def test_continuation_can_retry_and_a_selection_is_not_approval(agent):
    client, model, stub = agent
    thread = await create_thread(client)
    stub.routes["GET", "/tasks"] = {"items": [{"id": 69}], "page": 1, "size": 1, "total": 2}
    stub.task.update(requesterId=222)
    model.enqueue(tool_call("search_open_tasks", {"size": 1}, "start"))
    await run(client, thread, "只看一条")
    stub.routes["GET", "/tasks"] = httpx2.Response(503, json={"message": "请稍后重试"})
    model.enqueue(tool_call("continue_search", {"action": "next"}, "transient"))
    _, failed = await run(client, thread, "下一页")
    assert tool_data(failed)[0]["code"] == "BUSINESS_API_ERROR"
    model.enqueue(tool_call("continue_search", {"action": "detail", "position": 1}, "retry"))
    _, detail = await run(client, thread, "那还是看看之前第一条")
    assert tool_data(detail)[0]["id"] == 69
    stub.task.update(termsVersion=6)
    model.enqueue(tool_call("accept_task_directly", {"task_id": 69}, "accept"))
    _, pending = await run(client, thread, "帮我接这个任务")
    assert pending[-1]["outcome"]["type"] == "interrupt"
    await run(client, thread, resume=approval(pending, "reject"))
    assert [c[:2] for c in stub.calls] == [
        ("GET", "/tasks"),
        ("GET", "/tasks"),
        ("GET", "/tasks/69"),
        ("GET", "/tasks/69"),
    ]


async def test_search_authentication_error_still_reaches_client(agent):
    client, model, stub = agent
    thread = await create_thread(client)
    stub.routes["GET", "/tasks"] = httpx2.Response(401, json={"code": "AUTHENTICATION_REQUIRED"})
    model.enqueue(tool_call("search_open_tasks", {}, "expired"))
    _, events = await run(client, thread, "看任务")
    assert events[-1]["code"] == "AUTHENTICATION_REQUIRED"


async def test_private_query_allows_only_verified_detail_not_broader_pagination(agent):
    client, model, stub = agent
    thread = await create_thread(client)
    stub.routes["GET", "/tasks"] = {"items": [{"id": 69}], "page": 1, "size": 1, "total": 3}
    model.enqueue(tool_call("search_open_tasks", {"keyword": "查找学号", "size": 1}, "private"))
    await run(client, thread, "查找学号相关任务")
    model.enqueue(tool_call("continue_search", {"action": "next"}, "no-replay"))
    _, stopped = await run(client, thread, "下一页")
    assert "未保留" in tool_data(stopped)[0]["message"]
    assert len(stub.calls) == 1

    stub.routes["GET", "/tasks/69"] = {"id": 99, "title": "错误编号的详情"}
    model.enqueue(tool_call("continue_search", {"action": "detail", "position": 1}, "bad-id"))
    _, wrong = await run(client, thread, "看第一条")
    assert tool_data(wrong)[0]["code"] == "BUSINESS_API_INVALID_RESPONSE"
    assert "错误编号的详情" not in str(wrong)
    del stub.routes["GET", "/tasks/69"]
    model.enqueue(tool_call("continue_search", {"action": "detail", "position": 1}, "retry-id"))
    _, retry = await run(client, thread, "重试")
    assert tool_data(retry)[0]["id"] == 69
