package com.smarttracker.tracker.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.CompoundIndexes;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document(collection = "reminders")
@CompoundIndexes({
    @CompoundIndex(name = "user_reminder_date_idx", def = "{'userId': 1, 'reminderDate': 1}"),
    @CompoundIndex(name = "scheduler_lookup_idx", def = "{'notified': 1, 'completed': 1, 'reminderDate': 1}")
})
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Reminder {

    @Id
    private String id;

    @Indexed
    private Long userId;

    private String applicationId;

    private String title;

    private String notes;

    @Builder.Default
    private ReminderType reminderType = ReminderType.CUSTOM;

    private Instant reminderDate;

    @Builder.Default
    private boolean completed = false;

    @Builder.Default
    private boolean notified = false;

    @Builder.Default
    private Instant createdAt = Instant.now();

    @Builder.Default
    private Instant updatedAt = Instant.now();
}
