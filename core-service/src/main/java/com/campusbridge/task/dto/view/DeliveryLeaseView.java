package com.campusbridge.task.dto.view;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.util.UUID;

@Schema(description = "本次主动共享的标识与最长授权截止时间。60 秒无新位置自动失效")
public record DeliveryLeaseView(UUID leaseId, Instant endsAt) {
}
