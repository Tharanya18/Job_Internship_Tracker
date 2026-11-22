package com.smarttracker.tracker.controller;

import com.smarttracker.tracker.dto.*;
import com.smarttracker.tracker.model.ApplicationStatus;
import com.smarttracker.tracker.model.JobType;
import com.smarttracker.tracker.security.UserPrincipal;
import com.smarttracker.tracker.service.ApplicationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/applications")
@RequiredArgsConstructor
public class ApplicationController {

    private final ApplicationService applicationService;

    @PostMapping
    public ResponseEntity<ApplicationResponse> createApplication(
            @Valid @RequestBody CreateApplicationRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        ApplicationResponse response = applicationService.createApplication(request, principal.getUserId());
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    public ResponseEntity<Object> getApplications(
            @RequestParam(required = false) ApplicationStatus status,
            @RequestParam(required = false) JobType jobType,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        Object response = applicationService.getApplications(principal.getUserId(), status, jobType, search, page, size);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApplicationResponse> getApplicationById(
            @PathVariable String id,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        ApplicationResponse response = applicationService.getApplicationById(id, principal.getUserId());
        return ResponseEntity.ok(response);
    }

    @PutMapping("/{id}")
    public ResponseEntity<ApplicationResponse> updateApplication(
            @PathVariable String id,
            @Valid @RequestBody UpdateApplicationRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        ApplicationResponse response = applicationService.updateApplication(id, request, principal.getUserId());
        return ResponseEntity.ok(response);
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<ApplicationResponse> updateStatus(
            @PathVariable String id,
            @Valid @RequestBody UpdateStatusRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        ApplicationResponse response = applicationService.updateStatus(id, request, principal.getUserId());
        return ResponseEntity.ok(response);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteApplication(
            @PathVariable String id,
            @RequestBody(required = false) DeleteApplicationRequest request,
            @RequestParam(required = false) String reason,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        String deletionReason = reason;
        if (deletionReason == null && request != null) {
            deletionReason = request.getReason();
        }
        applicationService.deleteApplication(id, deletionReason, principal.getUserId());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/history")
    public ResponseEntity<List<ApplicationHistoryResponse>> getApplicationHistory(
            @PathVariable String id,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        List<ApplicationHistoryResponse> history = applicationService.getApplicationHistory(id, principal.getUserId());
        return ResponseEntity.ok(history);
    }
}
