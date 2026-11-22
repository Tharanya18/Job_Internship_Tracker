package com.smarttracker.tracker.dto;

import com.smarttracker.tracker.model.ApplicationStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StatusDistributionResponse {
    private ApplicationStatus status;
    private long count;
    private double percentage;
}
