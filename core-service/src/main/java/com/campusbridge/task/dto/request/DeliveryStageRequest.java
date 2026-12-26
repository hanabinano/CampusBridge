package com.campusbridge.task.dto.request;

import com.campusbridge.task.enums.DeliveryStage;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record DeliveryStageRequest(@NotNull @Positive Integer termsVersion, @NotNull DeliveryStage stage) {
}
