import { matchingModes, rewardTypes, taskCategories, taskStatuses } from '@/constants/task'
import { formatDateTime } from '@/composables/presentation'
import { object, text } from './surface'

const fieldNames: Record<string, string> = {
  title: '标题', description: '任务要求', category: '任务类型', campus: '校区',
  location: '地点', deliveryLocation: '送达地', rewardAmount: '线上报酬（元）', rewardType: '报酬方式',
  rewardDescription: '报酬说明', matchingMode: '接单方式', requiresProof: '需要凭证',
  proofId: '凭证编号', proofDescription: '完成说明', taskId: '任务编号', termsVersion: '约定版本',
  draftId: '草稿编号', draftVersion: '草稿版本', deadline: '招募截止', deliveryDeadline: '送达截止',
  completionStandard: '验收标准', draftUpdatedAt: '草稿更新时间', routeHintAvailable: '含私密提示',
  mapPinsAvailable: '含地图标记',
  destination: '送达地点', pickup: '取件地点', completedCount: '完成次数', reviewCount: '评价次数',
  positiveRate: '好评率', proof: '凭证信息', note: '补充说明', requireProof: '需要凭证',
  applicationId: '申请编号', candidateId: '申请人编号', applicantId: '申请人编号', applicantName: '申请人',
  message: '留言', reason: '原因', status: '状态', action: '操作', fields: '任务内容', task: '关联任务',
  requesterName: '发布人', providerName: '接单人', autoConfirmAt: '自动验收时间', reminderAt: '提醒时间',
  rejectReason: '退回原因', latestProof: '最新凭证', submittedAt: '提交时间', acceptanceCriteria: '验收标准',
  providerCompletedCount: '完成接单', providerPositiveRate: '接单好评率', providerBreachCount: '接单违约',
  requesterCompletedCount: '完成发布', requesterPositiveRate: '发布好评率', requesterBreachCount: '发布违约',
  requesterReviewCount: '发布评价数', providerReviewCount: '接单评价数',
  averageRating: '平均评分', verificationStatus: '实名状态', verified: '已实名', nickname: '昵称',
  userId: '用户编号', rating: '评分', comment: '评价', content: '内容', newDeadline: '新截止时间'
}
const values: Record<string, string> = { ...matchingModes, ...rewardTypes, ...taskCategories, ...taskStatuses }

export const fieldName = (key: string) => Object.hasOwn(fieldNames, key) ? fieldNames[key] : key

export function display(value: unknown, key = '', depth = 0): string {
  if (value == null || value === '') return '未填写'
  if (typeof value === 'boolean') return value ? '是' : '否'
  if (typeof value === 'number' && /positiveRate$/i.test(key)) return value + '%'
  if (depth > 5) return JSON.stringify(value)
  if (Array.isArray(value)) return value.map(item => display(item, key, depth + 1)).join('、') || '无'
  if (object(value)) {
    return Object.entries(value).map(([k, v]) => fieldName(k) + '　' + display(v, k, depth + 1)).join('\n') || '无'
  }
  if (typeof value === 'string' && /^(category|status|matchingMode|rewardType)$/.test(key) && Object.hasOwn(values, value)) {
    return values[value]
  }
  if (typeof value === 'string' && /(deadline|At)$/i.test(key) && /^\d{4}-\d\d-\d\dT/.test(value)) {
    const date = formatDateTime(value)
    if (date !== '—') return date
  }
  return text(value)
}

const tools: Record<string, string> = {
  continue_search: '正在按上一轮的顺序查询', search_community_posts: '正在查找校园帖子',
  search_memories: '正在查找你的长期记忆', manage_memory: '正在核对记忆变更',
  load_skill: '正在核对操作流程', search_open_tasks: '正在查找招募中的任务', get_task_detail: '正在核对任务详情',
  list_my_tasks: '正在读取我的任务', list_my_task_drafts: '正在读取草稿', get_task_draft: '正在核对草稿',
  save_task_draft: '正在整理草稿', publish_task: '正在核对发布信息', list_task_applications: '正在查询申请人',
  get_fulfillment_detail: '正在查询履约进度', list_my_fulfillments: '正在查询履约记录',
  get_user_public_profile: '正在查询公开信用记录',
  ask_user: '正在整理需要补充的信息', show_ui: '正在整理卡片', update_ui: '正在更新卡片'
}
export const toolLabel = (name: string) => Object.hasOwn(tools, name) ? tools[name] : '正在核对业务记录'
