from enum import StrEnum


class SaveTaskDraftRequestCampus(StrEnum):
    主校区 = "主校区"

    def __str__(self) -> str:
        return str(self.value)
