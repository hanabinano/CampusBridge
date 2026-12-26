package com.campusbridge.task.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.util.UUID;

@Schema(description = "配送方单次授权下的校内 25 米网格位置。不得传入经纬度、轨迹或收件信息")
public record DeliveryPositionRequest(
        @NotNull UUID leaseId,
        @NotNull @Positive Integer sequence,
        @NotNull @Min(-750) @Max(750) Integer x,
        @NotNull @Min(-750) @Max(750) Integer z,
        @NotNull @Min(25) @Max(100) Integer accuracy) {
}
