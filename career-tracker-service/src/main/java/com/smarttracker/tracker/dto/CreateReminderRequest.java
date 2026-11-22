package com.smarttracker.tracker.dto;

import com.smarttracker.tracker.model.ReminderType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateReminderRequest {

    private String applicationId;

    @NotBlank(message = "Reminder title is required")
    private String title;

    private String notes;

    @Builder.Default
    private ReminderType reminderType = ReminderType.CUSTOM;

    @NotNull(message = "Reminder date is required")
    private Instant reminderDate;
}
