package com.smarttracker.tracker.dto;

import com.smarttracker.tracker.model.ApplicationStatus;
import com.smarttracker.tracker.model.DetectedEmail;
import com.smarttracker.tracker.model.EmailEventType;
import com.smarttracker.tracker.model.EmailReviewStatus;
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
public class DetectedEmailResponse {
    private String id;
    private String gmailMessageId;
    private String gmailThreadId;
    private String fromEmail;
    private String subject;
    private Instant emailDate;
    private String snippet;
    private EmailEventType eventType;
    private ApplicationStatus suggestedStatus;
    private Double confidence;
    private String companyName;
    private String jobRole;
    private LocalDate extractedDeadline;
    private String summaryNotes;
    private EmailReviewStatus reviewStatus;
    private String matchedApplicationId;
    private String matchedApplicationSummary;
    private String linkedApplicationId;
    private Instant createdAt;
    private Instant updatedAt;

    public static DetectedEmailResponse fromEntity(DetectedEmail entity, String matchedSummary) {
        return DetectedEmailResponse.builder()
                .id(entity.getId())
                .gmailMessageId(entity.getGmailMessageId())
                .gmailThreadId(entity.getGmailThreadId())
                .fromEmail(entity.getFromEmail())
                .subject(entity.getSubject())
                .emailDate(entity.getEmailDate())
                .snippet(entity.getSnippet())
                .eventType(entity.getEventType())
                .suggestedStatus(entity.getEventType() != null ? entity.getEventType().toApplicationStatus() : ApplicationStatus.APPLIED)
                .confidence(entity.getConfidence())
                .companyName(entity.getCompanyName())
                .jobRole(entity.getJobRole())
                .extractedDeadline(entity.getExtractedDeadline())
                .summaryNotes(entity.getSummaryNotes())
                .reviewStatus(entity.getReviewStatus())
                .matchedApplicationId(entity.getMatchedApplicationId())
                .matchedApplicationSummary(matchedSummary)
                .linkedApplicationId(entity.getLinkedApplicationId())
                .createdAt(entity.getCreatedAt())
                .updatedAt(entity.getUpdatedAt())
                .build();
    }
}
