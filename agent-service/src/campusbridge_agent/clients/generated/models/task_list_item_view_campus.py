from enum import StrEnum


class TaskListItemViewCampus(StrEnum):
    主校区 = "主校区"

    def __str__(self) -> str:
        return str(self.value)
