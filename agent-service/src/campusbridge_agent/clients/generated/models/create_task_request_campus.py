from enum import StrEnum


class CreateTaskRequestCampus(StrEnum):
    主校区 = "主校区"

    def __str__(self) -> str:
        return str(self.value)
