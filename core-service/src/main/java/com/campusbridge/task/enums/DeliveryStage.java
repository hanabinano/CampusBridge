package com.campusbridge.task.enums;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "接单人主动更新的取送进度，不代表已提交交付凭证或完成验收")
public enum DeliveryStage {
    TO_PICKUP, DELIVERING, ARRIVED;

    public boolean follows(DeliveryStage previous) {
        return switch (this) {
            case TO_PICKUP -> previous == null;
            case DELIVERING -> previous == TO_PICKUP;
            case ARRIVED -> previous == DELIVERING;
        };
    }
}
