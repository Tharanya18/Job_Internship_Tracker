package com.smarttracker.tracker.dto;

import com.smarttracker.tracker.model.GmailConnectionStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

/**
 * Safe API representation of a user's Gmail OAuth integration status.
 * Intentionally excludes encrypted or plaintext tokens.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GmailConnectionResponse {
    private boolean configured;
    private boolean connected;
    private GmailConnectionStatus status;
    private String gmailAddress;
    private Instant lastSyncedAt;
    private long pendingCount;
    private String statusMessage;
}
