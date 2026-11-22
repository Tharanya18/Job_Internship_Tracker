package com.smarttracker.tracker.controller;

import com.smarttracker.tracker.dto.FollowUpRequest;
import com.smarttracker.tracker.dto.FollowUpResponse;
import com.smarttracker.tracker.dto.JobParseRequest;
import com.smarttracker.tracker.dto.JobParseResponse;
import com.smarttracker.tracker.security.UserPrincipal;
import com.smarttracker.tracker.service.GeminiService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/ai")
@RequiredArgsConstructor
@Slf4j
public class AiController {

    private final GeminiService geminiService;

    @PostMapping("/parse-job")
    public ResponseEntity<JobParseResponse> parseJobDescription(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @Valid @RequestBody JobParseRequest request) {
        log.info("User {} requested AI parsing for job description (length: {})",
                userPrincipal.getUserId(), request.getText() != null ? request.getText().length() : 0);
        JobParseResponse response = geminiService.parseJobDescription(request.getText());
        return ResponseEntity.ok(response);
    }

    @PostMapping("/generate-followup")
    public ResponseEntity<FollowUpResponse> generateFollowUp(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @Valid @RequestBody FollowUpRequest request) {
        log.info("User {} requested follow-up email draft for app {}",
                userPrincipal.getUserId(), request.getApplicationId());
        FollowUpResponse response = geminiService.generateFollowUpEmail(userPrincipal.getUserId(), request);
        return ResponseEntity.ok(response);
    }
}
