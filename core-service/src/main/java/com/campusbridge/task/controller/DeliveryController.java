package com.campusbridge.task.controller;

import com.campusbridge.account.security.UserPrincipal;
import com.campusbridge.common.web.ApiResponse;
import com.campusbridge.task.dto.request.DeliveryPositionRequest;
import com.campusbridge.task.dto.request.DeliveryStageRequest;
import com.campusbridge.task.dto.request.StopDeliverySharingRequest;
import com.campusbridge.task.dto.request.TaskVersionRequest;
import com.campusbridge.task.dto.view.DeliveryJourneyView;
import com.campusbridge.task.dto.view.DeliveryLeaseView;
import com.campusbridge.task.service.DeliveryService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "任务与履约")
@RestController
@RequiredArgsConstructor
@RequestMapping("/tasks/{taskId}/delivery")
public class DeliveryController {
    private final DeliveryService delivery;

    @GetMapping
    @Operation(summary = "仅由任务双方查询当前取送进度与共享位置")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", useReturnTypeSchema = true)
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "400")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "403")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "404")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "409")
    public ResponseEntity<ApiResponse<DeliveryJourneyView>> getDeliveryJourney(
            @Parameter(hidden = true) @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable @Positive long taskId) {
        var result = delivery.journey(principal.getUserId(), taskId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.success(result));
    }

    @PutMapping("/stage")
    @Operation(summary = "接单人按顺序更新取送进度")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", useReturnTypeSchema = true)
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "400")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "403")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "404")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "409")
    public ResponseEntity<ApiResponse<DeliveryJourneyView>> advanceDeliveryStage(
            @Parameter(hidden = true) @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable @Positive long taskId, @Valid @RequestBody DeliveryStageRequest request) {
        var result = delivery.advance(principal.getUserId(), taskId, request);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.success(result));
    }

    @PostMapping("/sharing")
    @Operation(summary = "接单人单独授权本次配送位置共享")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", useReturnTypeSchema = true)
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "400")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "403")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "404")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "409")
    public ResponseEntity<ApiResponse<DeliveryLeaseView>> startDeliverySharing(
            @Parameter(hidden = true) @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable @Positive long taskId, @Valid @RequestBody TaskVersionRequest request) {
        var result = delivery.beginSharing(principal.getUserId(), taskId, request.termsVersion());
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.success(result));
    }

    @PutMapping("/position")
    @Operation(summary = "上报本次授权下最新的校内网格位置")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", useReturnTypeSchema = true)
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "400")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "403")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "404")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "409")
    public ResponseEntity<ApiResponse<Void>> updateDeliveryPosition(
            @Parameter(hidden = true) @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable @Positive long taskId, @Valid @RequestBody DeliveryPositionRequest request) {
        delivery.report(principal.getUserId(), taskId, request);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.success());
    }

    @PostMapping("/sharing/stop")
    @Operation(summary = "停止本次共享并立即移除网格位置")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", useReturnTypeSchema = true)
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "400")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "403")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "404")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "409")
    public ResponseEntity<ApiResponse<Void>> stopDeliverySharing(
            @Parameter(hidden = true) @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable @Positive long taskId, @Valid @RequestBody StopDeliverySharingRequest request) {
        delivery.stopSharing(principal.getUserId(), taskId, request.leaseId());
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.success());
    }
}
