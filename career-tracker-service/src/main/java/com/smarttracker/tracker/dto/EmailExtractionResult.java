package com.smarttracker.tracker.dto;

import com.smarttracker.tracker.model.EmailEventType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class EmailExtractionResult {
    private boolean jobRelated;
    private double confidence;
    private EmailEventType eventType;
    private String companyName;
    private String jobRole;
    private LocalDate emailDate;
    private LocalDate deadline;
    private String summaryNotes;
    private boolean fallback;
}
