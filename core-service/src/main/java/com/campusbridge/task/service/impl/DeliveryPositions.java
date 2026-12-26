package com.campusbridge.task.service.impl;

import com.campusbridge.task.dto.request.DeliveryPositionRequest;
import com.campusbridge.task.dto.view.DeliveryLeaseView;
import com.campusbridge.task.dto.view.DeliveryPositionView;
import com.campusbridge.task.entity.Task;
import com.campusbridge.task.service.TaskWorkflow;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * 生产环境为单个业务实例。只在进程内保留最新网格，避免进入 Redis AOF、数据库备份或聊天记录。
 * 实例重启、租期结束、长时间没有新定位时都需要接单人重新授权。
 */
@Component
final class DeliveryPositions {
    private final Map<Long, Lease> leases = new HashMap<>();

    private record Lease(UUID id, long provider, int version, Instant endsAt, Instant expiresAt,
                         int sequence, DeliveryPositionView position) {
        boolean usable(Task task, Instant now) {
            return task.getProviderId() != null && provider == task.getProviderId()
                    && version == task.getTermsVersion() && now.isBefore(expiresAt);
        }
    }

    synchronized DeliveryLeaseView begin(Task task, Instant now) {
        UUID id = UUID.randomUUID();
        Instant end = now.plusSeconds(1800);
        leases.put(task.getId(), new Lease(id, task.getProviderId(), task.getTermsVersion(),
                end, now.plusSeconds(60), 0, null));
        return new DeliveryLeaseView(id, end);
    }

    synchronized void report(Task task, DeliveryPositionRequest request, Instant now) {
        Lease lease = leases.get(task.getId());
        TaskWorkflow.require(lease != null && lease.usable(task, now) && lease.id().equals(request.leaseId())
                && request.sequence() > lease.sequence());
        TaskWorkflow.validate(CampusGrid.contains(request.x(), request.z(), 25)
                && request.accuracy() >= 25 && request.accuracy() <= 100 && request.accuracy() % 25 == 0,
                "请在主校区内获取有效的网格位置");
        Instant expires = now.plusSeconds(60);
        if (lease.endsAt().isBefore(expires)) {
            expires = lease.endsAt();
        }
        var position = new DeliveryPositionView(request.x(), request.z(), request.accuracy(), now, expires);
        leases.put(task.getId(), new Lease(lease.id(), lease.provider(), lease.version(), lease.endsAt(),
                expires, request.sequence(), position));
    }

    synchronized DeliveryPositionView current(Task task, Instant now) {
        Lease lease = leases.get(task.getId());
        return lease != null && lease.usable(task, now) ? lease.position() : null;
    }

    synchronized void stop(long taskId, UUID id) {
        Lease current = leases.get(taskId);
        if (current != null && current.id().equals(id)) {
            leases.remove(taskId);
        }
    }

    synchronized void clear(long taskId) {
        leases.remove(taskId);
    }

    @Scheduled(fixedDelay = 15000)
    public synchronized void expire() {
        Instant now = Instant.now();
        leases.values().removeIf(lease -> !now.isBefore(lease.expiresAt()));
    }
}
