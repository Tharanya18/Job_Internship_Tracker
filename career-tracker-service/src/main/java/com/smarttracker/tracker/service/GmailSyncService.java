package com.smarttracker.tracker.service;

import com.smarttracker.tracker.dto.EmailExtractionResult;
import com.smarttracker.tracker.dto.GmailConnectionResponse;
import com.smarttracker.tracker.dto.GmailSyncResultResponse;
import com.smarttracker.tracker.exception.GmailIntegrationException;
import com.smarttracker.tracker.model.DetectedEmail;
import com.smarttracker.tracker.model.EmailReviewStatus;
import com.smarttracker.tracker.model.GmailConnection;
import com.smarttracker.tracker.repository.DetectedEmailRepository;
import com.smarttracker.tracker.repository.GmailConnectionRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

@Service
@Slf4j
public class GmailSyncService {

    static final String INITIAL_SYNC_QUERY =
            "newer_than:30d -category:promotions -category:social " +
            "(application OR applied OR interview OR assessment OR offer OR candidate OR recruiter OR \"hiring\")";

    private static final double MIN_CONFIDENCE_THRESHOLD = 0.70;

    private final GmailConnectionRepository connectionRepository;
    private final DetectedEmailRepository detectedEmailRepository;
    private final GmailOAuthService gmailOAuthService;
    private final GmailApiClient gmailApiClient;
    private final GeminiService geminiService;
    private final NotificationService notificationService;
    private final int maxSyncMessages;

    private final ConcurrentHashMap<Long, Object> userSyncLocks = new ConcurrentHashMap<>();

    @Autowired
    public GmailSyncService(
            GmailConnectionRepository connectionRepository,
            DetectedEmailRepository detectedEmailRepository,
            GmailOAuthService gmailOAuthService,
            GmailApiClient gmailApiClient,
            GeminiService geminiService,
            NotificationService notificationService,
            @Value("${gmail.sync.max-messages:25}") int maxSyncMessages
    ) {
        this.connectionRepository = connectionRepository;
        this.detectedEmailRepository = detectedEmailRepository;
        this.gmailOAuthService = gmailOAuthService;
        this.gmailApiClient = gmailApiClient;
        this.geminiService = geminiService;
        this.notificationService = notificationService;
        this.maxSyncMessages = Math.max(5, Math.min(30, maxSyncMessages));
    }

    public GmailConnectionResponse getSyncStatus(Long userId) {
        return gmailOAuthService.getConnectionStatus(userId);
    }

    public GmailSyncResultResponse syncForUser(Long userId) {
        Object lock = userSyncLocks.computeIfAbsent(userId, ignored -> new Object());
        synchronized (lock) {
            GmailConnection connection = connectionRepository.findByUserId(userId)
                    .orElseThrow(() -> new GmailIntegrationException(
                            HttpStatus.BAD_REQUEST,
                            "No Gmail account connected for this user."
                    ));

            String accessToken = gmailOAuthService.getValidAccessToken(userId);

            GmailApiClient.GmailMessageBatch batch;
            try {
                batch = fetchCandidateMessages(accessToken, connection);
            } catch (GmailIntegrationException ex) {
                if (ex.getStatus() == HttpStatus.UNAUTHORIZED) {
                    gmailOAuthService.markReauthRequired(userId, ex.getMessage());
                }
                throw ex;
            }

            int fetched = batch.getMessageIds().size();
            int skippedDuplicates = 0;
            int ignoredNonJob = 0;
            int newlyDetected = 0;
            String latestObservedHistoryId = batch.getLatestHistoryId();

            for (String messageId : batch.getMessageIds()) {
                if (detectedEmailRepository.existsByUserIdAndGmailMessageId(userId, messageId)) {
                    skippedDuplicates++;
                    continue;
                }

                GmailApiClient.GmailMessagePayload payload;
                try {
                    payload = gmailApiClient.fetchMessage(accessToken, messageId);
                } catch (GmailIntegrationException ex) {
                    if (ex.getStatus() == HttpStatus.UNAUTHORIZED) {
                        gmailOAuthService.markReauthRequired(userId, ex.getMessage());
                    }
                    throw ex;
                }

                if (latestObservedHistoryId == null && payload.getHistoryId() != null) {
                    latestObservedHistoryId = payload.getHistoryId();
                }

                if (payload.isBulkOrPromotionalHeader()) {
                    ignoredNonJob++;
                    continue;
                }

                EmailExtractionResult extracted = geminiService.extractJobEmailEvent(
                        payload.getFromEmail(),
                        payload.getSubject(),
                        payload.getBodyText(),
                        payload.getReceivedAt()
                );

                if (extracted == null
                        || !extracted.isJobRelated()
                        || extracted.getEventType() == null
                        || extracted.getConfidence() < MIN_CONFIDENCE_THRESHOLD) {
                    ignoredNonJob++;
                    continue;
                }

                Instant emailInstant = payload.getReceivedAt() != null
                        ? payload.getReceivedAt()
                        : toInstant(extracted.getEmailDate());

                DetectedEmail detected = DetectedEmail.builder()
                        .userId(userId)
                        .gmailMessageId(payload.getMessageId())
                        .gmailThreadId(payload.getThreadId())
                        .fromEmail(truncate(payload.getFromEmail(), 180))
                        .subject(truncate(payload.getSubject(), 240))
                        .emailDate(emailInstant)
                        .snippet(truncate(payload.getSnippet(), 240))
                        .eventType(extracted.getEventType())
                        .confidence(extracted.getConfidence())
                        .companyName(truncate(extracted.getCompanyName(), 120))
                        .jobRole(truncate(extracted.getJobRole(), 120))
                        .extractedDeadline(extracted.getDeadline())
                        .summaryNotes(truncate(extracted.getSummaryNotes(), 240))
                        .reviewStatus(EmailReviewStatus.PENDING)
                        .createdAt(Instant.now())
                        .updatedAt(Instant.now())
                        .build();

                try {
                    detectedEmailRepository.save(detected);
                    newlyDetected++;
                } catch (DuplicateKeyException dup) {
                    skippedDuplicates++;
                }
            }

            Instant syncedAt = Instant.now();
            Optional<GmailConnection> refreshedConn = connectionRepository.findByUserId(userId);
            if (refreshedConn.isPresent()) {
                GmailConnection toUpdate = refreshedConn.get();
                if (latestObservedHistoryId != null && !latestObservedHistoryId.isBlank()) {
                    toUpdate.setLastHistoryId(latestObservedHistoryId);
                }
                if (toUpdate.getStatus() == com.smarttracker.tracker.model.GmailConnectionStatus.CONNECTED) {
                    toUpdate.setStatusMessage(null);
                }
                toUpdate.setLastSyncedAt(syncedAt);
                toUpdate.setUpdatedAt(syncedAt);
                connectionRepository.save(toUpdate);
            }

            long totalPending = detectedEmailRepository.countByUserIdAndReviewStatus(userId, EmailReviewStatus.PENDING);
            if (newlyDetected > 0) {
                notificationService.notifyGmailDetectionsAwaitingReview(userId, newlyDetected, totalPending);
            }

            log.info("Gmail sync completed for userId={}: fetched={}, newlyDetected={}, skippedDuplicates={}, ignoredNonJob={}",
                    userId, fetched, newlyDetected, skippedDuplicates, ignoredNonJob);

            return GmailSyncResultResponse.builder()
                    .fetchedMessages(fetched)
                    .skippedDuplicates(skippedDuplicates)
                    .ignoredNonJob(ignoredNonJob)
                    .newlyDetected(newlyDetected)
                    .totalPending(totalPending)
                    .syncedAt(syncedAt)
                    .message(newlyDetected > 0
                            ? String.format("Detected %d new job-related email%s awaiting review.",
                                    newlyDetected, newlyDetected == 1 ? "" : "s")
                            : "Gmail is up to date. No new job-related emails found.")
                    .build();
        }
    }

    private GmailApiClient.GmailMessageBatch fetchCandidateMessages(String accessToken, GmailConnection connection) {
        if (connection.getLastHistoryId() != null && !connection.getLastHistoryId().isBlank()) {
            GmailApiClient.GmailMessageBatch historyBatch =
                    gmailApiClient.listAddedMessageIds(accessToken, connection.getLastHistoryId(), maxSyncMessages);
            if (!historyBatch.isHistoryExpired()) {
                return historyBatch;
            }
            log.info("Stored Gmail historyId expired for userId={}; falling back to recent query sync.",
                    connection.getUserId());
        }

        return gmailApiClient.listRecentMessageIds(accessToken, INITIAL_SYNC_QUERY, maxSyncMessages);
    }

    private Instant toInstant(LocalDate date) {
        return date != null ? date.atStartOfDay(ZoneOffset.UTC).toInstant() : Instant.now();
    }

    private String truncate(String value, int maxLen) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.length() > maxLen ? trimmed.substring(0, maxLen) : trimmed;
    }
}
