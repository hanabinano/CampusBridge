package com.campusbridge.task.service.impl;

import com.campusbridge.common.error.BusinessException;
import com.campusbridge.common.error.ErrorCode;
import com.campusbridge.task.dto.request.DeliveryPositionRequest;
import com.campusbridge.task.dto.request.DeliveryStageRequest;
import com.campusbridge.task.dto.view.DeliveryJourneyView;
import com.campusbridge.task.dto.view.DeliveryLeaseView;
import com.campusbridge.task.entity.Task;
import com.campusbridge.task.enums.DeliveryStage;
import com.campusbridge.task.enums.TaskCategory;
import com.campusbridge.task.enums.TaskStatus;
import com.campusbridge.task.mapper.TaskMapper;
import com.campusbridge.task.service.DeliveryService;
import com.campusbridge.task.service.TaskWorkflow;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(isolation = Isolation.READ_COMMITTED)
public class DeliveryServiceImpl implements DeliveryService {
    private final TaskMapper tasks;
    private final TaskWorkflow workflow;
    private final DeliveryPositions positions;

    private static void check(Task task, long user, boolean writing) {
        if (task == null) {
            throw new BusinessException(ErrorCode.TASK_NOT_FOUND);
        }
        if (!task.participant(user) || (writing && !Long.valueOf(user).equals(task.getProviderId()))) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED);
        }
        TaskWorkflow.require(task.getProviderId() != null && task.getStatus() == TaskStatus.IN_PROGRESS
                && (task.getCategory() == TaskCategory.ERRAND || task.getCategory() == TaskCategory.AGENCY));
        TaskWorkflow.requireBeforeCancellation(task, LocalDateTime.now());
    }

    private Task active(long user, long taskId) {
        Task task = workflow.lock(taskId);
        check(task, user, true);
        TaskWorkflow.require(task.getDeliveryStage() != DeliveryStage.ARRIVED);
        return task;
    }

    private DeliveryJourneyView view(Task task) {
        var now = Instant.now();
        return new DeliveryJourneyView(task.getDeliveryStage(), task.getDeliveryStageAt(), now,
                task.getDeliveryStage() == DeliveryStage.ARRIVED ? null : positions.current(task, now));
    }

    @Override
    @Transactional(readOnly = true)
    public DeliveryJourneyView journey(long user, long taskId) {
        Task task = tasks.selectById(taskId);
        check(task, user, false);
        return view(task);
    }

    @Override
    public DeliveryJourneyView advance(long user, long taskId, DeliveryStageRequest request) {
        Task task = active(user, taskId);
        TaskWorkflow.require(request.termsVersion() == task.getTermsVersion()
                && request.stage().follows(task.getDeliveryStage()));
        task.setDeliveryStage(request.stage());
        task.setDeliveryStageAt(LocalDateTime.now().withNano(0));
        workflow.save(task, TaskStatus.IN_PROGRESS);
        return view(task);
    }

    @Override
    public DeliveryLeaseView beginSharing(long user, long taskId, int termsVersion) {
        Task task = active(user, taskId);
        TaskWorkflow.require(task.getTermsVersion() == termsVersion);
        return positions.begin(task, Instant.now());
    }

    @Override
    public void report(long user, long taskId, DeliveryPositionRequest request) {
        Task task = active(user, taskId);
        positions.report(task, request, Instant.now());
    }

    @Override
    public void stopSharing(long user, long taskId, UUID leaseId) {
        // 停止操作在任务结束、条款变更时也可安全重试，旧页面不得清掉新的授权。
        Task task = workflow.lock(taskId);
        if (!Long.valueOf(user).equals(task.getProviderId())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED);
        }
        positions.stop(taskId, leaseId);
    }
}
