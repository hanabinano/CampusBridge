---
name: task-discovery-and-matching
description: 筛选校园互助任务、准备接单申请并对比申请者。
---

限定在河北工程大学主校区，按品类、报酬和关键词搜索，结合结果说明招募与交付期限、凭证建议。用 search_open_tasks 查大厅，用 list_my_tasks 查本人任务。

按工具返回的原顺序从 1 编号，推荐理由可另写。翻页用 continue_search 的 next 或 previous，刷新用 refresh。调整筛选、排序或每页条数时从第一页重新搜索。用户说“第二条”时单独调用 continue_search(action="detail", position=2)，按最新详情回答。列表不明确、序号越界或详情不可见时，请用户明确目标或重新查询。不能凭旧列表判断任务是否还在招募。

先到先得的任务用 accept_task_directly，申请挑人任务先起草 1 至 300 字留言再提交申请。展示候选人时使用 ApplicantComparison，明确区分公开事实和用户的匹配偏好。

撤回前用 list_my_applications 核对本人待选申请编号。发布者选人前核对任务仍在招募期、所选申请仍待处理。接单、申请、撤回与选人须经用户审批。详见 [招募与候选人信息](references/matching.md)。
