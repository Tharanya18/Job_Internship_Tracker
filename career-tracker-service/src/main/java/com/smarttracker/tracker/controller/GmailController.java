package com.smarttracker.tracker.controller;

import com.smarttracker.tracker.dto.*;
import com.smarttracker.tracker.model.EmailReviewStatus;
import com.smarttracker.tracker.security.UserPrincipal;
import com.smarttracker.tracker.service.GmailOAuthService;
import com.smarttracker.tracker.service.GmailReviewService;
import com.smarttracker.tracker.service.GmailSyncService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.util.List;

@RestController
@RequestMapping("/api/gmail")
@RequiredArgsConstructor
public class GmailController {

    private final GmailOAuthService gmailOAuthService;
    private final GmailSyncService gmailSyncService;
    private final GmailReviewService gmailReviewService;

    @GetMapping("/status")
    public ResponseEntity<GmailConnectionResponse> getStatus(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(gmailOAuthService.getConnectionStatus(principal.getUserId()));
    }

    @GetMapping("/sync/status")
    public ResponseEntity<GmailConnectionResponse> getSyncStatus(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(gmailSyncService.getSyncStatus(principal.getUserId()));
    }

    @PostMapping("/sync")
    public ResponseEntity<GmailSyncResultResponse> triggerSync(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(gmailSyncService.syncForUser(principal.getUserId()));
    }

    @GetMapping("/oauth/url")
    public ResponseEntity<GmailOAuthUrlResponse> getAuthorizationUrl(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(gmailOAuthService.generateAuthorizationUrl(principal.getUserId()));
    }

    @GetMapping("/oauth/callback")
    public ResponseEntity<Void> handleOAuthCallback(
            @RequestParam(required = false) String code,
            @RequestParam(required = false) String state,
            @RequestParam(name = "error", required = false) String error
    ) {
        URI redirectUri = gmailOAuthService.handleCallback(code, state, error);
        HttpHeaders headers = new HttpHeaders();
        headers.setLocation(redirectUri);
        return ResponseEntity.status(HttpStatus.FOUND).headers(headers).build();
    }

    @DeleteMapping("/connection")
    public ResponseEntity<GmailConnectionResponse> disconnect(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(defaultValue = "true") boolean purgePending
    ) {
        return ResponseEntity.ok(gmailOAuthService.disconnect(principal.getUserId(), purgePending));
    }

    @GetMapping("/detections")
    public ResponseEntity<List<DetectedEmailResponse>> getDetections(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) EmailReviewStatus status
    ) {
        return ResponseEntity.ok(gmailReviewService.getDetections(principal.getUserId(), status));
    }

    @GetMapping("/detections/{id}")
    public ResponseEntity<DetectedEmailResponse> getDetectionById(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String id
    ) {
        return ResponseEntity.ok(gmailReviewService.getDetectionById(principal.getUserId(), id));
    }

    @PostMapping("/detections/{id}/approve")
    public ResponseEntity<ApproveEmailResponse> approveDetection(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String id,
            @Valid @RequestBody ApproveEmailRequest request
    ) {
        return ResponseEntity.ok(gmailReviewService.approveDetection(principal.getUserId(), id, request));
    }

    @PostMapping("/detections/{id}/dismiss")
    public ResponseEntity<DetectedEmailResponse> dismissDetection(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String id
    ) {
        return ResponseEntity.ok(gmailReviewService.dismissDetection(principal.getUserId(), id));
    }

    @GetMapping("/applications/{applicationId}/messages")
    public ResponseEntity<List<DetectedEmailResponse>> getMessagesForApplication(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String applicationId
    ) {
        return ResponseEntity.ok(gmailReviewService.getMessagesForApplication(principal.getUserId(), applicationId));
    }
}
