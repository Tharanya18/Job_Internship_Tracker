package com.smarttracker.tracker.scheduler;

import com.smarttracker.tracker.model.Notification;
import com.smarttracker.tracker.model.Reminder;
import com.smarttracker.tracker.repository.NotificationRepository;
import com.smarttracker.tracker.repository.ReminderRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.List;

/**
 * Background scheduler that scans due reminders and safely dispatches notifications.
 * Enforces [REQ-6] duplicate prevention using atomic findAndModify transition.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class ReminderScheduler {

    private final ReminderRepository reminderRepository;
    private final NotificationRepository notificationRepository;
    private final MongoTemplate mongoTemplate;

    @Scheduled(fixedDelay = 60000)
    public void processDueReminders() {
        Instant now = Instant.now();
        List<Reminder> dueReminders = reminderRepository.findByCompletedFalseAndNotifiedFalseAndReminderDateLessThanEqual(now);

        if (dueReminders.isEmpty()) {
            return;
        }

        log.info("Found {} due reminders awaiting notification dispatch", dueReminders.size());

        for (Reminder reminder : dueReminders) {
            dispatchNotificationSafely(reminder);
        }
    }

    /**
     * Atomically flips notified flag from false to true before saving notification document.
     * Prevents race conditions and duplicate alerts across concurrent nodes or retries.
     */
    public boolean dispatchNotificationSafely(Reminder reminder) {
        Query query = Query.query(Criteria.where("_id").is(reminder.getId()).and("notified").is(false));
        Update update = new Update().set("notified", true).set("updatedAt", Instant.now());

        Reminder updated = mongoTemplate.findAndModify(query, update, Reminder.class);

        if (updated != null) {
            String message = (updated.getNotes() != null && !updated.getNotes().isBlank())
                    ? updated.getNotes()
                    : "Scheduled reminder: " + updated.getTitle();

            Notification notification = Notification.builder()
                    .userId(updated.getUserId())
                    .reminderId(updated.getId())
                    .applicationId(updated.getApplicationId())
                    .title("Reminder: " + updated.getTitle())
                    .message(message)
                    .isRead(false)
                    .createdAt(Instant.now())
                    .build();

            notificationRepository.save(notification);
            log.info("Dispatched notification for reminder id: {} to user: {}", updated.getId(), updated.getUserId());
            return true;
        } else {
            log.debug("Skipped notification for reminder id: {} (already claimed/notified)", reminder.getId());
            return false;
        }
    }
}
