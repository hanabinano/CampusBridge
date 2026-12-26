package com.campusbridge.task.dto.view;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;

@Schema(description = "仅双方可见的最新位置，网格单位为米。过期立即停止展示")
public record DeliveryPositionView(int x, int z, int accuracy, Instant updatedAt, Instant expiresAt) {
}
