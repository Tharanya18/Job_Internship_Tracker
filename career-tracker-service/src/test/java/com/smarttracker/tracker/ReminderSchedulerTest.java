package com.smarttracker.tracker;

import com.smarttracker.tracker.model.Notification;
import com.smarttracker.tracker.model.Reminder;
import com.smarttracker.tracker.model.ReminderType;
import com.smarttracker.tracker.repository.NotificationRepository;
import com.smarttracker.tracker.repository.ReminderRepository;
import com.smarttracker.tracker.scheduler.ReminderScheduler;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;

import java.time.Instant;
import java.util.Collections;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ReminderSchedulerTest {

    @Mock
    private ReminderRepository reminderRepository;

    @Mock
    private NotificationRepository notificationRepository;

    @Mock
    private MongoTemplate mongoTemplate;

    @InjectMocks
    private ReminderScheduler reminderScheduler;

    private static final Long USER_ID = 101L;

    @Test
    @DisplayName("[REQ-6] Atomic findAndModify transition prevents duplicate notifications")
    void testDispatchNotificationSafelySuccess() {
        Reminder reminder = Reminder.builder()
                .id("rem-1")
                .userId(USER_ID)
                .applicationId("app-123")
                .title("Submit OA Assessment")
                .notes("HackerRank link in email")
                .reminderType(ReminderType.ASSESSMENT)
                .reminderDate(Instant.now().minusSeconds(60))
                .notified(false)
                .completed(false)
                .build();

        Reminder updatedReminder = Reminder.builder()
                .id("rem-1")
                .userId(USER_ID)
                .applicationId("app-123")
                .title("Submit OA Assessment")
                .notes("HackerRank link in email")
                .reminderType(ReminderType.ASSESSMENT)
                .reminderDate(reminder.getReminderDate())
                .notified(true) // Flipped
                .completed(false)
                .build();

        when(mongoTemplate.findAndModify(any(Query.class), any(Update.class), eq(Reminder.class)))
                .thenReturn(updatedReminder);

        boolean result = reminderScheduler.dispatchNotificationSafely(reminder);

        assertTrue(result);

        ArgumentCaptor<Notification> captor = ArgumentCaptor.forClass(Notification.class);
        verify(notificationRepository, times(1)).save(captor.capture());

        Notification savedNotification = captor.getValue();
        assertEquals(USER_ID, savedNotification.getUserId());
        assertEquals("rem-1", savedNotification.getReminderId());
        assertEquals("app-123", savedNotification.getApplicationId());
        assertEquals("Reminder: Submit OA Assessment", savedNotification.getTitle());
        assertEquals("HackerRank link in email", savedNotification.getMessage());
        assertFalse(savedNotification.isRead());
    }

    @Test
    @DisplayName("[REQ-6] If findAndModify returns null (already claimed), 0 notifications are saved")
    void testDispatchNotificationDuplicatePrevention() {
        Reminder reminder = Reminder.builder()
                .id("rem-1")
                .userId(USER_ID)
                .title("Interview prep")
                .notified(false)
                .completed(false)
                .build();

        // Simulate concurrent node already updated notified: false -> true
        when(mongoTemplate.findAndModify(any(Query.class), any(Update.class), eq(Reminder.class)))
                .thenReturn(null);

        boolean result = reminderScheduler.dispatchNotificationSafely(reminder);

        assertFalse(result);
        verify(notificationRepository, never()).save(any(Notification.class));
    }

    @Test
    @DisplayName("processDueReminders executes when due reminders exist")
    void testProcessDueRemindersScansAndDispatches() {
        Reminder reminder = Reminder.builder()
                .id("rem-1")
                .userId(USER_ID)
                .title("Deadline reminder")
                .notified(false)
                .completed(false)
                .reminderDate(Instant.now().minusSeconds(10))
                .build();

        when(reminderRepository.findByCompletedFalseAndNotifiedFalseAndReminderDateLessThanEqual(any(Instant.class)))
                .thenReturn(List.of(reminder));

        when(mongoTemplate.findAndModify(any(Query.class), any(Update.class), eq(Reminder.class)))
                .thenReturn(reminder);

        reminderScheduler.processDueReminders();

        verify(notificationRepository, times(1)).save(any(Notification.class));
    }

    @Test
    @DisplayName("processDueReminders does nothing when no reminders are due")
    void testProcessDueRemindersWhenEmpty() {
        when(reminderRepository.findByCompletedFalseAndNotifiedFalseAndReminderDateLessThanEqual(any(Instant.class)))
                .thenReturn(Collections.emptyList());

        reminderScheduler.processDueReminders();

        verify(mongoTemplate, never()).findAndModify(any(), any(), any());
        verify(notificationRepository, never()).save(any());
    }
}
