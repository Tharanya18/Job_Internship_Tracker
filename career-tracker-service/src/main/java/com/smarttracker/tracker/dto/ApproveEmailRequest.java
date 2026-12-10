package com.smarttracker.tracker.dto;

import com.smarttracker.tracker.model.ApplicationStatus;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ApproveEmailRequest {

    public enum ApprovalAction {
        CREATE_NEW,
        UPDATE_EXISTING
    }

    @NotNull(message = "Approval action is required")
    private ApprovalAction action;

    private String targetApplicationId;

    private String companyName;

    private String jobRole;

    private ApplicationStatus status;

    private LocalDate deadline;

    private String notes;

    @Builder.Default
    private boolean allowDuplicate = false;
}
