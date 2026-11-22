package com.smarttracker.tracker.dto;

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
public class UpdateReminderRequest {

    private String title;

    private String notes;

    private ReminderType reminderType;

    private Instant reminderDate;

    private Boolean completed;
}
