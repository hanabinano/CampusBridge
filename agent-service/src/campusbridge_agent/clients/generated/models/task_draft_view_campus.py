from enum import StrEnum


class TaskDraftViewCampus(StrEnum):
    主校区 = "主校区"

    def __str__(self) -> str:
        return str(self.value)
