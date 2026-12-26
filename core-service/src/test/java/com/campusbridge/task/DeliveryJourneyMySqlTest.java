package com.campusbridge.task;

import com.campusbridge.common.enums.Campus;
import com.campusbridge.common.error.ErrorCode;
import com.campusbridge.task.dto.request.CreateTaskRequest;
import com.campusbridge.task.dto.request.DeliveryPositionRequest;
import com.campusbridge.task.dto.request.DeliveryStageRequest;
import com.campusbridge.task.dto.request.SaveTaskDraftRequest;
import com.campusbridge.task.dto.request.SubmitCompletionRequest;
import com.campusbridge.task.enums.DeliveryStage;
import com.campusbridge.task.enums.MatchingMode;
import com.campusbridge.task.enums.RewardType;
import com.campusbridge.task.enums.TaskCategory;
import com.campusbridge.task.service.CompletionService;
import com.campusbridge.task.service.DeliveryService;
import com.campusbridge.task.service.TaskDraftService;
import java.time.LocalDateTime;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import static com.campusbridge.support.BusinessAssertions.assertRejected;
import static com.campusbridge.support.ConcurrentActions.assertSingleWinner;
import static org.assertj.core.api.Assertions.assertThat;

class DeliveryJourneyMySqlTest extends TaskMySqlSupport {
    @Autowired DeliveryService delivery;
    @Autowired TaskDraftService drafts;
    @Autowired CompletionService completion;

    @Test
    void publishedPinsSurviveDraftAndPublicReadsAndCanBeCleared() {
        var request = new SaveTaskDraftRequest(TaskCategory.ERRAND, null, "取书", null, Campus.主校区,
                "图书馆", "三社区约定地点", null, null, null, null, null, null, null, null, "library", "grid:390:-340");
        var draft = drafts.create(asVerified(owner), request);
        var restored = drafts.get(asVerified(owner), draft.id());
        assertThat(restored.locationPin()).isEqualTo("library");
        assertThat(restored.deliveryPin()).isEqualTo("grid:390:-340");
        var now = LocalDateTime.now();
        var create = new CreateTaskRequest(TaskCategory.ERRAND, MatchingMode.APPLICATION, "取书", "帮忙送书",
                Campus.主校区, "图书馆", "三社区约定地点", now.plusDays(1), now.plusDays(2), RewardType.ONLINE,
                null, "交给本人", false, "仅接单人可见", 12, "library", "grid:390:-340");
        var task = drafts.publish(asVerified(owner), draft.id(), draft.draftVersion(), create);
        var view = tasks.getTaskDetail(task.id(), null);
        assertThat(view.locationPin()).isEqualTo("library");
        assertThat(view.deliveryPin()).isEqualTo("grid:390:-340");
        assertThat(view.routeHint()).isNull();
        tasks.edit(asVerified(owner), task.id(), edit("改到南门", 1, 12));
        var updated = tasks.getTaskDetail(task.id(), null);
        assertThat(updated.locationPin()).isNull();
        assertThat(updated.deliveryPin()).isNull();
        assertThat(updated.termsVersion()).isEqualTo(2);
    }

    @Test
    void rejectsUnknownOffCampusAndUnlabelledPublicPins() {
        for (var key : new String[]{"grid:-600:-600", "grid:2:3", "grid:0:800", "grid:0:0",
                "invented-place", "114.6,36.6"}) {
            var request = new SaveTaskDraftRequest(null, null, null, null, null, "地点", null, null, null, null,
                    null, null, null, null, null, key, null);
            assertRejected(ErrorCode.VALIDATION_FAILED, () -> drafts.create(asVerified(owner), request));
        }
        var missing = new SaveTaskDraftRequest(null, null, null, null, null, null, null, null, null, null,
                null, null, null, null, null, null, "library");
        assertRejected(ErrorCode.VALIDATION_FAILED, () -> drafts.create(asVerified(owner), missing));
    }

    private DeliveryPositionRequest point(UUID id, int sequence) {
        return new DeliveryPositionRequest(id, sequence, 300, -250, 25);
    }

    @Test
    void onlyProviderCanShareAndOnlyBothParticipantsCanRead() {
        long id = startTask();
        long other = verifiedUser();
        assertThat(delivery.journey(owner, id).position()).isNull();
        assertRejected(ErrorCode.ACCESS_DENIED, () -> delivery.journey(other, id));
        assertRejected(ErrorCode.ACCESS_DENIED, () -> delivery.beginSharing(owner, id, 1));
        assertRejected(ErrorCode.TASK_STATE_CONFLICT, () -> delivery.beginSharing(provider, id, 2));
        var first = delivery.beginSharing(provider, id, 1).leaseId();
        assertRejected(ErrorCode.ACCESS_DENIED, () -> delivery.report(owner, id, point(first, 2)));
        assertRejected(ErrorCode.ACCESS_DENIED, () -> delivery.stopSharing(other, id, first));
        assertRejected(ErrorCode.INVALID_REQUEST, () -> delivery.report(provider, id,
                new DeliveryPositionRequest(first, 1, -650, -600, 50)));
        assertRejected(ErrorCode.INVALID_REQUEST, () -> delivery.report(provider, id,
                new DeliveryPositionRequest(first, 1, 12, -250, 25)));
        delivery.report(provider, id, point(first, 2));
        assertThat(delivery.journey(owner, id).position().x()).isEqualTo(300);
        assertRejected(ErrorCode.TASK_STATE_CONFLICT, () -> delivery.report(provider, id, point(first, 1)));
        var second = delivery.beginSharing(provider, id, 1).leaseId();
        assertThat(delivery.journey(owner, id).position()).isNull();
        assertRejected(ErrorCode.TASK_STATE_CONFLICT, () -> delivery.report(provider, id, point(first, 3)));
        delivery.report(provider, id, point(second, 1));
        delivery.stopSharing(provider, id, first);
        assertThat(delivery.journey(owner, id).position()).isNotNull();
        delivery.stopSharing(provider, id, second);
        assertThat(delivery.journey(owner, id).position()).isNull();
        assertRejected(ErrorCode.TASK_STATE_CONFLICT, () -> delivery.report(provider, id, point(second, 2)));
    }

    @Test
    void progressIsSequentialAndDoesNotSettleTheTask() throws Exception {
        long id = startTask();
        var start = new DeliveryStageRequest(1, DeliveryStage.TO_PICKUP);
        var picked = new DeliveryStageRequest(1, DeliveryStage.DELIVERING);
        var done = new DeliveryStageRequest(1, DeliveryStage.ARRIVED);
        assertRejected(ErrorCode.ACCESS_DENIED, () -> delivery.advance(owner, id, start));
        assertRejected(ErrorCode.TASK_STATE_CONFLICT, () -> delivery.advance(provider, id, picked));
        assertRejected(ErrorCode.TASK_STATE_CONFLICT,
                () -> delivery.advance(provider, id, new DeliveryStageRequest(2, DeliveryStage.TO_PICKUP)));
        Runnable go = () -> delivery.advance(provider, id, start);
        assertSingleWinner(go, go, ErrorCode.TASK_STATE_CONFLICT);
        assertThat(delivery.advance(provider, id, picked).stage()).isEqualTo(DeliveryStage.DELIVERING);
        var key = delivery.beginSharing(provider, id, 1).leaseId();
        delivery.report(provider, id, point(key, 1));
        delivery.advance(provider, id, done);
        var current = delivery.journey(owner, id);
        assertThat(current.stage()).isEqualTo(DeliveryStage.ARRIVED);
        assertThat(current.stageAt()).isNotNull();
        assertThat(current.position()).isNull();
        assertRejected(ErrorCode.TASK_STATE_CONFLICT, () -> delivery.beginSharing(provider, id, 1));
        assertThat(state(id)).isEqualTo("IN_PROGRESS");
        assertThat(order(id)).isEqualTo("FROZEN");
    }

    @Test
    void rejectedAfterArrivalAllowsAnOptionalFreshTrip() {
        long id = startTask();
        for (var stage : DeliveryStage.values()) {
            delivery.advance(provider, id, new DeliveryStageRequest(1, stage));
        }
        var proof = completion.submitCompletionProof(asVerified(provider), id, new SubmitCompletionRequest("已送达"));
        completion.rejectCompletion(asVerified(owner), id, proof.getId(), "请改送到另一个门");
        var trip = delivery.journey(owner, id);
        assertThat(trip.stage()).isNull();
        assertThat(trip.stageAt()).isNull();
        assertThat(trip.position()).isNull();
        int version = tasks.getTaskDetail(id, provider).termsVersion();
        var next = delivery.advance(provider, id, new DeliveryStageRequest(version, DeliveryStage.TO_PICKUP));
        assertThat(next.stage()).isEqualTo(DeliveryStage.TO_PICKUP);
    }

    @Test
    void rejectedProofDoesNotReactivatePriorConsent() {
        long id = startTask();
        var key = delivery.beginSharing(provider, id, 1).leaseId();
        delivery.report(provider, id, point(key, 1));
        var proof = completion.submitCompletionProof(asVerified(provider), id, new SubmitCompletionRequest("已放到约定点"));
        assertRejected(ErrorCode.TASK_STATE_CONFLICT, () -> delivery.journey(owner, id));
        completion.rejectCompletion(asVerified(owner), id, proof.getId(), "请核对地点");
        assertThat(delivery.journey(owner, id).position()).isNull();
        assertRejected(ErrorCode.TASK_STATE_CONFLICT, () -> delivery.report(provider, id, point(key, 2)));
    }
}
