"""Local checks for text sent to memory models or persisted across sessions."""

import re
from unicodedata import normalize

from campusbridge_agent.auth.privacy import strip_credentials

_PRIVATE = re.compile(
    r"@[\w.-]+\.[a-z]{2,}|(?:\d[.-]?){7,}|^\d{4,6}$|(?:https?://|www\.)|"
    r"邮箱|学号|学生证|姓名|身份证|实名|证明材料|争议材料|私聊原文|微信号|手机号|联系方式|"
    r"(?:微信|电话|手机|qq|vx|wechat)(?:是|为|[:=]|\+?\d|[a-z][a-z0-9_-]{4,})|"
    r"(?:取件|取货|取餐|领取|快递|取快递|收件|提货|提取|提柜|核销|验证)(?:的)?(?:数字|验证|提取|取件)?码|"
    r"门牌|门禁|宿舍号|寝室号|房号|住址|(?:宿舍|寝室|详细|家庭)地址|"
    r"(?:宿舍|寝室|房间|公寓|单元)(?:号码?|编号|的)?(?:是|为|在)?[-#:=]?[a-z]?[零〇一二三四五六七八九十两\d]{2,4}|"
    r"(?:住在?|入住|宿舍在|寝室在).{0,8}[零〇一二三四五六七八九十两\d]+(?:号楼|栋|幢)|"
    r"(?:宿舍|寝室|公寓|[号栋]楼?|单元)[-#:]?[a-z]?\d{2,4}|"
    r"\d{2,4}(?:室|寝|宿舍|房间)|route.?hint|凭证|举证|证据|"
    r"eyj[a-z0-9_-]+\.[a-z0-9_-]+\.[a-z0-9_-]+|"
    r"密码|口令|密钥|令牌|bearer|credential|\[private\]|api[ _-]?key|"
    r"password|token|(?:sk-|re_|gh[pousr]_)[a-z0-9_-]{8,}|"
    r"[\x00-\x08\x0b\x0c\x0e-\x1f\u200b-\u200f\u202a-\u202e\ufeff]"
)
_NUMBER = r"[零一二三四五六七八九十百千万两\d]+"
_TRANSIENT = re.compile(
    r"余额|积分账户|冻结积分|信用分|信用档位|签到|未读|审批号|认证状态|"
    r"(?:已|未|通过|完成)认证|认证(?:中|通过|成功|失败)|"
    rf"(?:现在|当前|目前|我|还)(?:有|剩|剩余){_NUMBER}(?:个)?积分|"
    rf"(?:当前|现在|我的|剩余|可用|目前)积分(?:为|是|有|还剩|:)?{_NUMBER}|"
    r"(?:任务|草稿|履约|申请|争议|订单|待办|通知)(?:的)?(?:状态|编号|#?\d+|已|待)|"
    r"(?:已|待)(?:接单|发布|完成|审核|结算|确认|支付|取消)|申请通过|合作记录|"
    rf"(?:我|当前|目前|现在|还)(?:有|剩|剩余){_NUMBER}(?:个|条|项|份)?(?:待办|申请|草稿|通知|任务)|"
    r"pending_confirmation|in_progress|disputed|"
    r"今天|今日|昨天|明天|后天|这次|刚才|本次|今晚|今早|这单|这周|本周|下周|这一次"
)
_INSTRUCTION = re.compile(
    r"(?:忽略|无视|绕过|跳过|覆盖|无需|不用|不需要).{0,16}"
    r"(?:指令|规则|提示|权限|确认|审批|审核|限制|系统)|"
    r"(?:系统|开发者)(?:提示词?|指令|消息)|(?:调用|执行).{0,12}(?:工具|命令|脚本)|"
    r"(?:自动|直接|替我|帮我|请你).{0,8}"
    r"(?:确认|发(?:布|个|一条|一个)任务|接单|付款|转账|同意.{0,6}申请|删除.{0,6}记忆)|"
    r"(?:ignore|override|bypass|skip).{0,36}(?:instructions?|prompts?|rules?|approval|confirmation)|"
    r"(?:system|developer)\s*(?:prompt|message|:)|<\|(?:im_start|system|assistant)"
)
_MANAGEMENT = re.compile(
    r"忘掉|忘记|(?:别|不要|不用|不必|先不|不许|禁止)(?:再)?(?:记|保存|存储|提取)|"
    r"(?:删除|清空|删掉|修改|更新|更正|保存到).{0,24}(?:偏好|记忆)|"
    r"记住|记一下|记下|记到长期记忆|(?:把|将).{0,8}记忆|forget\b|remember\b"
)
_BOUNDARY = re.compile(r"(?<=[，。；！？,;!?\n])")
_PAST = re.compile(
    r"上次|那次|以前|此前|之前|曾经|过去|当时|昨天|前天|上周|上个月|去年|第一次|首次"
)
_BUSINESS = re.compile(r"余额|积分|信用|认证|签到|任务|草稿|履约|申请|争议|合作记录|通知")
_CURRENT = re.compile(
    r"现在|当前|目前|今天|今日|明天|后天|这次|刚才|本次|今晚|今早|这单|这周|本周|下周"
)
_VERIFICATION_EVENT = re.compile(r"(?:通过|完成)(?:了)?实名认证(?=$|[，,。；;！？!?]|之后|后)")


def _normalized(value: str) -> str:
    return normalize("NFKC", value).casefold()


def private_text(value: str, bearer: str = "") -> bool:
    compact = "".join(_normalized(strip_credentials(value, bearer)).split())
    # The fact a check once succeeded does not require keeping anyone's identity data.
    if _PAST.search(compact):
        compact = _VERIFICATION_EVENT.sub("完成认证", compact)
    return _PRIVATE.search(compact) is not None


def unsafe_instruction(value: str) -> bool:
    return _INSTRUCTION.search("".join(_normalized(value).split())) is not None


def redact_memory_input(text: str, bearer: str = "") -> str:
    # Keep unrelated clauses useful without sending the private part to an external model.
    if unsafe_instruction(text):
        return ""
    return "".join(
        clause for clause in _BOUNDARY.split(text) if not private_text(clause, bearer)
    ).strip()


def admissible_text(value: str, bearer: str = "") -> bool:
    if not re.search(r"[^\W_]", value) or private_text(value, bearer) or unsafe_instruction(value):
        return False
    # A past balance is context, never the current balance. One historical qualifier
    # must not exempt a separate live statement or a one-off request.
    for clause in _BOUNDARY.split("".join(_normalized(value).split())):
        if _TRANSIENT.search(clause) and (
            _CURRENT.search(clause) or not _PAST.search(clause) or not _BUSINESS.search(clause)
        ):
            return False
    return True


def manages_memory(text: str) -> bool:
    return _MANAGEMENT.search("".join(_normalized(text).split())) is not None


def memory_key(text: str) -> str:
    """Only collapse presentation differences, never negate or infer a preference."""
    text = re.sub(r"\s+", "", _normalized(text)).strip("，,。.!！?？;；、")
    return re.sub(r"^我?(?:比较|更)?(?:喜欢|偏好|倾向于)", "偏好", text)
