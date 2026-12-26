"""Small, deterministic Chinese/English matcher for accounts without embeddings."""

import re

from campusbridge_agent.memory.text import memory_key

# Most short Chinese queries have no spaces. Match adjacent characters within a word run,
# plus common campus paraphrases where the query and the preference share no characters.
_TOPICS = [
    re.compile(pattern)
    for pattern in (
        r"快递|取件|代拿|驿站|包裹|代取",
        r"食堂|餐厅|带饭|买饭|取餐|送餐|外卖",
        r"自习|学习|复习|备考",
        r"搭子|结伴|组队|同伴",
        r"报酬|酬劳|奖励|赏金|积分|预算",
        r"语气|沟通|回复|回答|表达|简短|简洁|精简|详细",
    )
]
_TIME_QUESTION = re.compile(r"时间|几点|何时|什么时候|哪天|周几|有空|空闲|时段")
_PLACE_QUESTION = re.compile(r"哪里|哪儿|在哪|地点|什么地方|什么位置|哪个区域")
_PLACE_VALUE = re.compile(r"图书馆|食堂|操场|体育馆|校区|教学楼|驿站|附近|门口|[东南西北]门")
_TIME_VALUE = re.compile(
    r"周[末一二三四五六日天]|星期|工作日|平日|早上|早晨|上午|午休|中午|"
    r"下午|晚上|傍晚|晚饭|下课|课余|夜间|有空|空闲|[零一二三四五六七八九十\d](?:点|:)"
)
_GENERIC = re.compile(
    r"我(?:的)?|通常|平时|偏好|习惯|喜欢|希望|帮忙|帮我|记得|还记|记忆|"
    r"任务|接单|接活|可以|有没有|有什么|哪些|什么|附近|推荐|适合|比较|一般|相关"
)
_BROAD = re.compile(
    r"按(?:照)?我(?:的)?(?:习惯|偏好)|适合我|"
    r"(?:记得|记住|知道)(?:了)?我(?:的)?(?:哪些|什么|什么样的|有哪些|有什么)?(?:偏好|习惯|记忆|喜好|什么)[吗呢]?$|"
    r"^(?:查看|列出|看看|说说)?(?:我(?:的|有哪些|有什么)?)?(?:偏好|习惯|记忆|喜好)[吗呢]?$"
)


def _terms(text: str) -> set[str]:
    terms: set[str] = set()
    for run in re.findall(r"[\u3400-\u9fff]+|[a-z0-9]{2,}", _GENERIC.sub(" ", text)):
        if run.isascii():
            terms.add(run)
        else:
            terms.update(run[i : i + 2] for i in range(len(run) - 1))
    return terms


class MemoryQuery:
    def __init__(self, query: str) -> None:
        self.original = query.strip()
        self.key = memory_key(query)
        self.terms = _terms(self.key)
        self.topics = [topic for topic in _TOPICS if topic.search(self.key)]
        self.time = bool(_TIME_QUESTION.search(self.key))
        self.place = bool(_PLACE_QUESTION.search(self.key))
        self.general = bool(_BROAD.search(self.key))

    def relevance(self, content: str) -> float:
        if self.original == content:
            return 11.0
        key = memory_key(content)
        if self.key == key:
            return 10.0
        if len(self.key) >= 2 and self.key in key:
            return 2.0
        terms = _terms(key)
        common = len(self.terms & terms)
        if common:
            # Longer exact overlap outranks incidental matches on a single bigram.
            return 1.0 + common / max(len(terms), len(self.terms))
        if self.time and _TIME_VALUE.search(key):
            return 0.8
        if self.place and _PLACE_VALUE.search(key):
            return 0.8
        if any(topic.search(key) for topic in self.topics):
            return 0.7
        return 0.1 if self.general else 0.0
