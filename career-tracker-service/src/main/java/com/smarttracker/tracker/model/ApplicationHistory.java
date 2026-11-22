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

@Document(collection = "application_history")
@CompoundIndexes({
    @CompoundIndex(name = "user_app_changed_idx", def = "{'userId': 1, 'applicationId': 1, 'changedAt': 1}"),
    @CompoundIndex(name = "user_changed_idx", def = "{'userId': 1, 'changedAt': -1}")
})
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ApplicationHistory {

    @Id
    private String id;

    @Indexed
    private Long userId;

    @Indexed
    private String applicationId;

    private ApplicationStatus oldStatus;

    private ApplicationStatus newStatus;

    private String notes;

    // Snapshot fields for permanent audit retention even after application deletion
    private String companyName;

    private String jobRole;

    @Builder.Default
    private Instant changedAt = Instant.now();
}
