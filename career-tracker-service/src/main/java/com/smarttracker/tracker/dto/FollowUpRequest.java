package com.smarttracker.tracker.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FollowUpRequest {

    @NotBlank(message = "Application ID is required")
    private String applicationId;

    @Builder.Default
    private String tone = "FORMAL"; // FORMAL, ENTHUSIASTIC, CASUAL

    private String contextNotes;
}
