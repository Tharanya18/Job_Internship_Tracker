package com.smarttracker.tracker.controller;

import com.smarttracker.tracker.dto.CreateReminderRequest;
import com.smarttracker.tracker.dto.ReminderResponse;
import com.smarttracker.tracker.security.UserPrincipal;
import com.smarttracker.tracker.service.ReminderService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/reminders")
@RequiredArgsConstructor
@Slf4j
public class ReminderController {

    private final ReminderService reminderService;

    @PostMapping
    public ResponseEntity<ReminderResponse> createReminder(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @Valid @RequestBody CreateReminderRequest request) {
        log.info("Creating reminder for user: {}", userPrincipal.getUserId());
        ReminderResponse response = reminderService.createReminder(userPrincipal.getUserId(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    public ResponseEntity<List<ReminderResponse>> getReminders(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @RequestParam(required = false) Boolean completed) {
        log.info("Fetching reminders for user: {} (completed: {})", userPrincipal.getUserId(), completed);
        List<ReminderResponse> reminders = reminderService.getReminders(userPrincipal.getUserId(), completed);
        return ResponseEntity.ok(reminders);
    }

    @GetMapping("/upcoming")
    public ResponseEntity<List<ReminderResponse>> getUpcomingReminders(
            @AuthenticationPrincipal UserPrincipal userPrincipal) {
        log.info("Fetching upcoming reminders for user: {}", userPrincipal.getUserId());
        List<ReminderResponse> reminders = reminderService.getUpcomingReminders(userPrincipal.getUserId());
        return ResponseEntity.ok(reminders);
    }

    @GetMapping("/application/{applicationId}")
    public ResponseEntity<List<ReminderResponse>> getRemindersForApplication(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @PathVariable String applicationId) {
        log.info("Fetching reminders for application: {} by user: {}", applicationId, userPrincipal.getUserId());
        List<ReminderResponse> reminders = reminderService.getRemindersForApplication(userPrincipal.getUserId(), applicationId);
        return ResponseEntity.ok(reminders);
    }

    @PatchMapping("/{id}/complete")
    public ResponseEntity<ReminderResponse> toggleComplete(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @PathVariable String id) {
        log.info("Toggling completion of reminder: {} by user: {}", id, userPrincipal.getUserId());
        ReminderResponse response = reminderService.toggleComplete(id, userPrincipal.getUserId());
        return ResponseEntity.ok(response);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteReminder(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @PathVariable String id) {
        log.info("Deleting reminder: {} by user: {}", id, userPrincipal.getUserId());
        reminderService.deleteReminder(id, userPrincipal.getUserId());
        return ResponseEntity.noContent().build();
    }
}
