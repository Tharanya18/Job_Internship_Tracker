package com.smarttracker.tracker.dto;

import com.smarttracker.tracker.model.ApplicationStatus;
import com.smarttracker.tracker.model.JobType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ApplicationResponse {

    private String id;
    private Long userId;
    private String companyName;
    private String jobRole;
    private JobType jobType;
    private String jobUrl;
    private String location;
    private LocalDate appliedDate;
    private LocalDate deadline;
    private ApplicationStatus status;
    private String notes;
    private Instant createdAt;
    private Instant updatedAt;
}
