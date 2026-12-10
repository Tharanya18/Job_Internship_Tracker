package com.smarttracker.tracker.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ApproveEmailResponse {
    private DetectedEmailResponse detection;
    private ApplicationResponse application;
    private String message;
}
