package com.smarttracker.tracker.controller;

import com.smarttracker.tracker.dto.NotificationResponse;
import com.smarttracker.tracker.security.UserPrincipal;
import com.smarttracker.tracker.service.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
@Slf4j
public class NotificationController {

    private final NotificationService notificationService;

    @GetMapping
    public ResponseEntity<List<NotificationResponse>> getNotifications(
            @AuthenticationPrincipal UserPrincipal userPrincipal) {
        log.info("Fetching notifications for user: {}", userPrincipal.getUserId());
        List<NotificationResponse> notifications = notificationService.getNotifications(userPrincipal.getUserId());
        return ResponseEntity.ok(notifications);
    }

    @GetMapping("/unread-count")
    public ResponseEntity<Map<String, Long>> getUnreadCount(
            @AuthenticationPrincipal UserPrincipal userPrincipal) {
        long count = notificationService.getUnreadCount(userPrincipal.getUserId());
        return ResponseEntity.ok(Map.of("unreadCount", count));
    }

    @PatchMapping("/{id}/read")
    public ResponseEntity<NotificationResponse> markAsRead(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @PathVariable String id) {
        log.info("Marking notification: {} as read by user: {}", id, userPrincipal.getUserId());
        NotificationResponse response = notificationService.markAsRead(id, userPrincipal.getUserId());
        return ResponseEntity.ok(response);
    }

    @PatchMapping("/read-all")
    public ResponseEntity<Void> markAllAsRead(
            @AuthenticationPrincipal UserPrincipal userPrincipal) {
        log.info("Marking all notifications as read for user: {}", userPrincipal.getUserId());
        notificationService.markAllAsRead(userPrincipal.getUserId());
        return ResponseEntity.noContent().build();
    }
}
