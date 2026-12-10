package com.smarttracker.tracker.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GmailSyncResultResponse {
    private int fetchedMessages;
    private int skippedDuplicates;
    private int ignoredNonJob;
    private int newlyDetected;
    private long totalPending;
    private Instant syncedAt;
    private String message;
}
