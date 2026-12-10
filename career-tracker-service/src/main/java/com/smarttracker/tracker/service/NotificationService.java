package com.smarttracker.tracker.service;

import com.smarttracker.tracker.dto.NotificationResponse;
import com.smarttracker.tracker.exception.ResourceNotFoundException;
import com.smarttracker.tracker.model.Notification;
import com.smarttracker.tracker.repository.NotificationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class NotificationService {

    public static final String GMAIL_REVIEW_NOTIFICATION_KEY = "gmail-sync-review";

    private final NotificationRepository notificationRepository;
    private final MongoTemplate mongoTemplate;

    public List<NotificationResponse> getNotifications(Long userId) {
        return notificationRepository.findByUserIdOrderByCreatedAtDesc(userId)
                .stream()
                .map(NotificationResponse::fromEntity)
                .collect(Collectors.toList());
    }

    public long getUnreadCount(Long userId) {
        return notificationRepository.countByUserIdAndIsReadFalse(userId);
    }

    public NotificationResponse markAsRead(String id, Long userId) {
        Notification notification = notificationRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found with id: " + id));

        notification.setRead(true);
        Notification saved = notificationRepository.save(notification);
        log.info("Marked notification id: {} as read for user: {}", id, userId);
        return NotificationResponse.fromEntity(saved);
    }

    public void markAllAsRead(Long userId) {
        Query query = Query.query(Criteria.where("userId").is(userId).and("isRead").is(false));
        Update update = new Update().set("isRead", true);
        mongoTemplate.updateMulti(query, update, Notification.class);
        log.info("Marked all notifications as read for user: {}", userId);
    }

    /**
     * Creates or updates a single unread Gmail-review notification for the user so repeated syncs
     * do not generate duplicate notification alerts while pending detections remain unread.
     */
    public void notifyGmailDetectionsAwaitingReview(Long userId, int newlyDetectedCount, long totalPendingCount) {
        if (newlyDetectedCount <= 0 || totalPendingCount <= 0) {
            return;
        }

        String summaryMessage = String.format(
                "Detected %d new job-related email%s (%d total awaiting review).",
                newlyDetectedCount,
                newlyDetectedCount == 1 ? "" : "s",
                totalPendingCount
        );

        Optional<Notification> existingUnread = notificationRepository.findByUserIdAndIsReadFalse(userId)
                .stream()
                .filter(n -> GMAIL_REVIEW_NOTIFICATION_KEY.equals(n.getReminderId()))
                .findFirst();

        if (existingUnread.isPresent()) {
            Notification existing = existingUnread.get();
            existing.setTitle("New job emails awaiting review");
            existing.setMessage(summaryMessage);
            existing.setCreatedAt(Instant.now());
            notificationRepository.save(existing);
            log.info("Updated unread Gmail review notification for user: {}", userId);
            return;
        }

        Notification notification = Notification.builder()
                .userId(userId)
                .reminderId(GMAIL_REVIEW_NOTIFICATION_KEY)
                .title("New job emails awaiting review")
                .message(summaryMessage)
                .isRead(false)
                .createdAt(Instant.now())
                .build();

        notificationRepository.save(notification);
        log.info("Created Gmail review notification for user: {}", userId);
    }

    /**
     * Synchronizes existing unread Gmail review alert after user approves or dismisses items.
     */
    public void syncGmailReviewNotificationAfterDecision(Long userId, long remainingPendingCount) {
        Optional<Notification> existingUnread = notificationRepository.findByUserIdAndIsReadFalse(userId)
                .stream()
                .filter(n -> GMAIL_REVIEW_NOTIFICATION_KEY.equals(n.getReminderId()))
                .findFirst();

        if (existingUnread.isEmpty()) {
            return;
        }

        Notification notification = existingUnread.get();
        if (remainingPendingCount <= 0) {
            notification.setRead(true);
            notification.setMessage("All detected job emails have been reviewed.");
        } else {
            notification.setMessage(String.format(
                    "%d job-related email%s awaiting review in Gmail Sync.",
                    remainingPendingCount,
                    remainingPendingCount == 1 ? "" : "s"
            ));
        }
        notificationRepository.save(notification);
    }
}
