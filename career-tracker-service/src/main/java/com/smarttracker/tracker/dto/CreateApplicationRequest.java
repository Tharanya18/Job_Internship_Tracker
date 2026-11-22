package com.smarttracker.tracker.dto;

import com.smarttracker.tracker.model.ApplicationStatus;
import com.smarttracker.tracker.model.JobType;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateApplicationRequest {

    @NotBlank(message = "Company name is required")
    private String companyName;

    @NotBlank(message = "Job role is required")
    private String jobRole;

    private JobType jobType;

    private String jobUrl;

    private String location;

    private LocalDate appliedDate;

    private LocalDate deadline;

    @Builder.Default
    private ApplicationStatus status = ApplicationStatus.APPLIED;

    private String notes;
}
