package com.smarttracker.tracker.dto;

import com.smarttracker.tracker.model.ApplicationStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ApplicationHistoryResponse {

    private String id;
    private String applicationId;
    private Long userId;
    private ApplicationStatus oldStatus;
    private ApplicationStatus newStatus;
    private String notes;
    private String companyName;
    private String jobRole;
    private Instant changedAt;
}
