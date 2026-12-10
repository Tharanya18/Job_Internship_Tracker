package com.smarttracker.tracker.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

/**
 * Stores per-user Gmail OAuth connection metadata and encrypted tokens.
 * Tokens are stored encrypted via AES-256-GCM and must never be returned in API responses or logs.
 */
@Document(collection = "gmail_connections")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GmailConnection {

    @Id
    private String id;

    @Indexed(unique = true)
    private Long userId;

    private String gmailAddress;

    private String encryptedAccessToken;

    private String encryptedRefreshToken;

    private Instant tokenExpiresAt;

    private String scope;

    private String lastHistoryId;

    private Instant lastSyncedAt;

    @Builder.Default
    private GmailConnectionStatus status = GmailConnectionStatus.CONNECTED;

    private String statusMessage;

    @Builder.Default
    private Instant createdAt = Instant.now();

    @Builder.Default
    private Instant updatedAt = Instant.now();
}
