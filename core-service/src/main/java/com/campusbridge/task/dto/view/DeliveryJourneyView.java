package com.campusbridge.task.dto.view;

import com.campusbridge.task.enums.DeliveryStage;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.time.LocalDateTime;

@Schema(description = "仅进行中的取送任务双方可查，无共享或位置过期时无 position")
public record DeliveryJourneyView(DeliveryStage stage, LocalDateTime stageAt, Instant serverTime,
                                  DeliveryPositionView position) {
}
