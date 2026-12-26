package com.campusbridge.task.service.impl;

import com.campusbridge.common.error.ErrorCode;
import com.campusbridge.task.dto.request.DeliveryPositionRequest;
import com.campusbridge.task.entity.Task;
import java.time.Instant;
import org.junit.jupiter.api.Test;

import static com.campusbridge.support.BusinessAssertions.assertRejected;
import static org.assertj.core.api.Assertions.assertThat;

class DeliveryPositionsTest {
    @Test
    void silentExpiryAndAbsoluteDeadlineNeverRenewFromLateUpdates() {
        var service = new DeliveryPositions();
        var task = new Task();
        task.setId(30L);
        task.setProviderId(9L);
        Instant now = Instant.parse("2026-12-26T03:00:00Z");
        var first = service.begin(task, now);
        var one = new DeliveryPositionRequest(first.leaseId(), 1, 100, 350, 25);
        service.report(task, one, now);
        assertThat(service.current(task, now.plusSeconds(59))).isNotNull();
        assertThat(service.current(task, now.plusSeconds(60))).isNull();
        assertRejected(ErrorCode.TASK_STATE_CONFLICT, () -> service.report(task,
                new DeliveryPositionRequest(first.leaseId(), 2, 100, 350, 25), now.plusSeconds(61)));
        var other = service.begin(task, now);
        for (int i = 1; i < 60; i++) {
            service.report(task, new DeliveryPositionRequest(other.leaseId(), i, 125, 350, 25),
                    now.plusSeconds(i * 30L));
        }
        assertThat(service.current(task, now.plusSeconds(1799)).expiresAt()).isEqualTo(other.endsAt());
        assertThat(service.current(task, other.endsAt())).isNull();
        task.setTermsVersion(2);
        assertThat(service.current(task, now.plusSeconds(1799))).isNull();
    }
}
