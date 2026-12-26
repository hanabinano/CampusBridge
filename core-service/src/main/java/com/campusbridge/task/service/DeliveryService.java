package com.campusbridge.task.service;

import com.campusbridge.task.dto.request.DeliveryPositionRequest;
import com.campusbridge.task.dto.request.DeliveryStageRequest;
import com.campusbridge.task.dto.view.DeliveryJourneyView;
import com.campusbridge.task.dto.view.DeliveryLeaseView;
import java.util.UUID;

public interface DeliveryService {
    DeliveryJourneyView journey(long user, long taskId);

    DeliveryJourneyView advance(long user, long taskId, DeliveryStageRequest request);

    DeliveryLeaseView beginSharing(long user, long taskId, int termsVersion);

    void report(long user, long taskId, DeliveryPositionRequest request);

    void stopSharing(long user, long taskId, UUID leaseId);
}
