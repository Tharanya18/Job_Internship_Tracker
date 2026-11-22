package com.smarttracker.tracker.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ConversionRateResponse {
    private long applied;
    private long assessment;
    private long interview;
    private long offer;
    private double assessmentRate;
    private double interviewRate;
    private double offerRate;
    private double overallRate;
}
