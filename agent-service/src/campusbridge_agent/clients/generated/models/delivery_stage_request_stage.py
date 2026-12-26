from enum import StrEnum


class DeliveryStageRequestStage(StrEnum):
    ARRIVED = "ARRIVED"
    DELIVERING = "DELIVERING"
    TO_PICKUP = "TO_PICKUP"

    def __str__(self) -> str:
        return str(self.value)
