package com.smarttracker.tracker.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.CompoundIndexes;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.time.LocalDate;

/**
 * Minimal stored representation of a detected job-related Gmail message.
 * Full raw email bodies are intentionally never persisted.
 */
@Document(collection = "detected_emails")
@CompoundIndexes({
    @CompoundIndex(name = "user_gmail_msg_uidx", def = "{'userId': 1, 'gmailMessageId': 1}", unique = true),
    @CompoundIndex(name = "user_review_date_idx", def = "{'userId': 1, 'reviewStatus': 1, 'emailDate': -1}"),
    @CompoundIndex(name = "user_linked_app_idx", def = "{'userId': 1, 'linkedApplicationId': 1, 'emailDate': -1}"),
    @CompoundIndex(name = "user_thread_idx", def = "{'userId': 1, 'gmailThreadId': 1}")
})
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DetectedEmail {

    @Id
    private String id;

    @Indexed
    private Long userId;

    private String gmailMessageId;

    private String gmailThreadId;

    private String fromEmail;

    private String subject;

    private Instant emailDate;

    /**
     * Short preview snippet only (truncated, never full raw email body).
     */
    private String snippet;

    private EmailEventType eventType;

    private Double confidence;

    private String companyName;

    private String jobRole;

    private LocalDate extractedDeadline;

    private String summaryNotes;

    @Builder.Default
    private EmailReviewStatus reviewStatus = EmailReviewStatus.PENDING;

    /**
     * Suggested existing application match shown to the user for explicit confirmation.
     */
    private String matchedApplicationId;

    /**
     * Confirmed application ID once approved by the user.
     */
    private String linkedApplicationId;

    @Builder.Default
    private Instant createdAt = Instant.now();

    @Builder.Default
    private Instant updatedAt = Instant.now();
}
