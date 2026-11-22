package com.smarttracker.tracker.dto;

import com.smarttracker.tracker.model.Reminder;
import com.smarttracker.tracker.model.ReminderType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ReminderResponse {

    private String id;
    private Long userId;
    private String applicationId;
    private String companyName;
    private String jobRole;
    private String title;
    private String notes;
    private ReminderType reminderType;
    private Instant reminderDate;
    private boolean completed;
    private boolean notified;
    private Instant createdAt;
    private Instant updatedAt;

    public static ReminderResponse fromEntity(Reminder reminder) {
        return fromEntity(reminder, null, null);
    }

    public static ReminderResponse fromEntity(Reminder reminder, String companyName, String jobRole) {
        return ReminderResponse.builder()
                .id(reminder.getId())
                .userId(reminder.getUserId())
                .applicationId(reminder.getApplicationId())
                .companyName(companyName)
                .jobRole(jobRole)
                .title(reminder.getTitle())
                .notes(reminder.getNotes())
                .reminderType(reminder.getReminderType())
                .reminderDate(reminder.getReminderDate())
                .completed(reminder.isCompleted())
                .notified(reminder.isNotified())
                .createdAt(reminder.getCreatedAt())
                .updatedAt(reminder.getUpdatedAt())
                .build();
    }
}
