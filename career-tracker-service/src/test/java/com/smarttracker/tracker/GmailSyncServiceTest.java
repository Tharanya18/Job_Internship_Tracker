package com.smarttracker.tracker;

import com.smarttracker.tracker.dto.EmailExtractionResult;
import com.smarttracker.tracker.dto.GmailSyncResultResponse;
import com.smarttracker.tracker.exception.GmailIntegrationException;
import com.smarttracker.tracker.model.*;
import com.smarttracker.tracker.repository.DetectedEmailRepository;
import com.smarttracker.tracker.repository.GmailConnectionRepository;
import com.smarttracker.tracker.repository.NotificationRepository;
import com.smarttracker.tracker.scheduler.GmailSyncScheduler;
import com.smarttracker.tracker.service.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.http.HttpStatus;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class GmailSyncServiceTest {

    @Mock
    private GmailConnectionRepository connectionRepository;
    @Mock
    private DetectedEmailRepository detectedEmailRepository;
    @Mock
    private GmailOAuthService gmailOAuthService;
    @Mock
    private GmailApiClient gmailApiClient;
    @Mock
    private GeminiService geminiService;
    @Mock
    private NotificationRepository notificationRepository;
    @Mock
    private MongoTemplate mongoTemplate;

    private NotificationService notificationService;
    private GmailSyncService gmailSyncService;
    private GmailSyncScheduler gmailSyncScheduler;

    @BeforeEach
    void setUp() {
        notificationService = new NotificationService(notificationRepository, mongoTemplate);
        gmailSyncService = new GmailSyncService(
                connectionRepository,
                detectedEmailRepository,
                gmailOAuthService,
                gmailApiClient,
                geminiService,
                notificationService,
                25
        );
        gmailSyncScheduler = new GmailSyncScheduler(connectionRepository, gmailSyncService);
    }

    @Test
    @DisplayName("Initial sync skips duplicates, filters non-job/low-confidence emails, saves PENDING detections, and avoids notification spam")
    void testManualSyncWithDeduplicationAndNotifications() {
        Long userId = 2L;
        GmailConnection conn = GmailConnection.builder()
                .id("c-1")
                .userId(userId)
                .status(GmailConnectionStatus.CONNECTED)
                .build();

        when(connectionRepository.findByUserId(userId)).thenReturn(Optional.of(conn));
        when(gmailOAuthService.getValidAccessToken(userId)).thenReturn("valid-access-token");

        when(gmailApiClient.listRecentMessageIds(eq("valid-access-token"), anyString(), eq(25)))
                .thenReturn(GmailApiClient.GmailMessageBatch.builder()
                        .messageIds(List.of("msg-dup", "msg-promo", "msg-interview"))
                        .latestHistoryId("555001")
                        .build());

        when(detectedEmailRepository.existsByUserIdAndGmailMessageId(userId, "msg-dup")).thenReturn(true);
        when(detectedEmailRepository.existsByUserIdAndGmailMessageId(userId, "msg-promo")).thenReturn(false);
        when(detectedEmailRepository.existsByUserIdAndGmailMessageId(userId, "msg-interview")).thenReturn(false);

        when(gmailApiClient.fetchMessage("valid-access-token", "msg-promo"))
                .thenReturn(GmailApiClient.GmailMessagePayload.builder()
                        .messageId("msg-promo")
                        .bulkOrPromotionalHeader(true)
                        .build());

        when(gmailApiClient.fetchMessage("valid-access-token", "msg-interview"))
                .thenReturn(GmailApiClient.GmailMessagePayload.builder()
                        .messageId("msg-interview")
                        .threadId("thr-int-1")
                        .fromEmail("Google <recruit@google.com>")
                        .subject("Interview Invitation")
                        .snippet("Join us for a technical interview next week.")
                        .bodyText("We invite you to interview for Software Engineer at Google.")
                        .receivedAt(Instant.parse("2026-12-02T09:00:00Z"))
                        .bulkOrPromotionalHeader(false)
                        .build());

        when(geminiService.extractJobEmailEvent(anyString(), anyString(), anyString(), any()))
                .thenReturn(EmailExtractionResult.builder()
                        .jobRelated(true)
                        .confidence(0.92)
                        .eventType(EmailEventType.INTERVIEW)
                        .companyName("Google")
                        .jobRole("Software Engineer")
                        .emailDate(LocalDate.of(2026, 12, 2))
                        .summaryNotes("Technical interview invitation")
                        .build());

        when(detectedEmailRepository.save(any(DetectedEmail.class))).thenAnswer(inv -> inv.getArgument(0));
        when(detectedEmailRepository.countByUserIdAndReviewStatus(userId, EmailReviewStatus.PENDING)).thenReturn(1L);
        when(notificationRepository.findByUserIdAndIsReadFalse(userId)).thenReturn(Collections.emptyList());

        GmailSyncResultResponse res = gmailSyncService.syncForUser(userId);

        assertEquals(3, res.getFetchedMessages());
        assertEquals(1, res.getSkippedDuplicates());
        assertEquals(1, res.getIgnoredNonJob());
        assertEquals(1, res.getNewlyDetected());
        assertEquals(1L, res.getTotalPending());
        assertEquals("555001", conn.getLastHistoryId());

        // Never calls fetchMessage on msg-dup
        verify(gmailApiClient, never()).fetchMessage("valid-access-token", "msg-dup");

        ArgumentCaptor<DetectedEmail> savedCap = ArgumentCaptor.forClass(DetectedEmail.class);
        verify(detectedEmailRepository, times(1)).save(savedCap.capture());
        DetectedEmail saved = savedCap.getValue();
        assertEquals(userId, saved.getUserId());
        assertEquals(EmailReviewStatus.PENDING, saved.getReviewStatus());
        assertNull(saved.getLinkedApplicationId());
        assertEquals("Google", saved.getCompanyName());

        // Created exactly 1 notification
        verify(notificationRepository, times(1)).save(any(Notification.class));
    }

    @Test
    @DisplayName("Repeated sync updates existing unread Gmail notification instead of creating duplicates")
    void testNotificationDeduplicationAcrossRepeatedSyncs() {
        Notification unreadExisting = Notification.builder()
                .id("notif-1")
                .userId(2L)
                .reminderId(NotificationService.GMAIL_REVIEW_NOTIFICATION_KEY)
                .title("New job emails awaiting review")
                .message("Detected 1 new job-related email (1 total awaiting review).")
                .isRead(false)
                .build();

        when(notificationRepository.findByUserIdAndIsReadFalse(2L)).thenReturn(List.of(unreadExisting));

        notificationService.notifyGmailDetectionsAwaitingReview(2L, 2, 3);

        verify(notificationRepository, times(1)).save(unreadExisting);
        assertEquals("Detected 2 new job-related emails (3 total awaiting review).", unreadExisting.getMessage());
    }

    @Test
    @DisplayName("Expired historyId triggers graceful fallback to recent messages query")
    void testIncrementalExpiredHistoryFallsBackToRecentQuery() {
        Long userId = 5L;
        GmailConnection conn = GmailConnection.builder()
                .userId(userId)
                .lastHistoryId("999")
                .status(GmailConnectionStatus.CONNECTED)
                .build();

        when(connectionRepository.findByUserId(userId)).thenReturn(Optional.of(conn));
        when(gmailOAuthService.getValidAccessToken(userId)).thenReturn("tok-5");
        when(gmailApiClient.listAddedMessageIds("tok-5", "999", 25))
                .thenReturn(GmailApiClient.GmailMessageBatch.builder().historyExpired(true).build());
        when(gmailApiClient.listRecentMessageIds(eq("tok-5"), anyString(), eq(25)))
                .thenReturn(GmailApiClient.GmailMessageBatch.builder()
                        .messageIds(Collections.emptyList())
                        .latestHistoryId("2000")
                        .build());

        GmailSyncResultResponse res = gmailSyncService.syncForUser(userId);

        assertEquals(0, res.getNewlyDetected());
        assertEquals("2000", conn.getLastHistoryId());
        verify(gmailApiClient).listRecentMessageIds(eq("tok-5"), anyString(), eq(25));
    }

    @Test
    @DisplayName("Scheduled sync isolates multiple users when one user's token expires")
    void testMultiUserIsolationOnScheduledSync() {
        GmailConnection userA = GmailConnection.builder().userId(10L).status(GmailConnectionStatus.CONNECTED).build();
        GmailConnection userB = GmailConnection.builder().userId(20L).status(GmailConnectionStatus.CONNECTED).build();

        when(connectionRepository.findByStatus(GmailConnectionStatus.CONNECTED)).thenReturn(List.of(userA, userB));
        when(connectionRepository.findByUserId(10L)).thenReturn(Optional.of(userA));
        when(connectionRepository.findByUserId(20L)).thenReturn(Optional.of(userB));

        when(gmailOAuthService.getValidAccessToken(10L))
                .thenThrow(new GmailIntegrationException(HttpStatus.UNAUTHORIZED, "Expired token"));
        when(gmailOAuthService.getValidAccessToken(20L)).thenReturn("tok-user-b");
        when(gmailApiClient.listRecentMessageIds(eq("tok-user-b"), anyString(), eq(25)))
                .thenReturn(GmailApiClient.GmailMessageBatch.builder()
                        .messageIds(Collections.emptyList())
                        .latestHistoryId("777")
                        .build());

        assertDoesNotThrow(() -> gmailSyncScheduler.syncAllConnectedUsers());

        verify(gmailApiClient).listRecentMessageIds(eq("tok-user-b"), anyString(), eq(25));
        verify(connectionRepository, atLeastOnce()).save(userB);
    }

    @Test
    @DisplayName("Failed mid-sync fetch does not advance lastHistoryId or overwrite lastSyncedAt")
    void testSyncFailurePreservesExistingHistoryCursor() {
        Long userId = 31L;
        Instant previousSync = Instant.parse("2026-12-01T10:00:00Z");
        GmailConnection conn = GmailConnection.builder()
                .userId(userId)
                .status(GmailConnectionStatus.CONNECTED)
                .lastHistoryId("history-old")
                .lastSyncedAt(previousSync)
                .build();

        when(connectionRepository.findByUserId(userId)).thenReturn(Optional.of(conn));
        when(gmailOAuthService.getValidAccessToken(userId)).thenReturn("tok-31");
        when(gmailApiClient.listAddedMessageIds("tok-31", "history-old", 25))
                .thenReturn(GmailApiClient.GmailMessageBatch.builder()
                        .messageIds(List.of("msg-err"))
                        .latestHistoryId("history-new-uncommitted")
                        .build());
        when(detectedEmailRepository.existsByUserIdAndGmailMessageId(userId, "msg-err")).thenReturn(false);
        when(gmailApiClient.fetchMessage("tok-31", "msg-err"))
                .thenThrow(new GmailIntegrationException(HttpStatus.TOO_MANY_REQUESTS, "Rate limited"));

        GmailIntegrationException ex = assertThrows(
                GmailIntegrationException.class,
                () -> gmailSyncService.syncForUser(userId)
        );

        assertEquals(HttpStatus.TOO_MANY_REQUESTS, ex.getStatus());
        assertEquals("history-old", conn.getLastHistoryId());
        assertEquals(previousSync, conn.getLastSyncedAt());
        verify(connectionRepository, never()).save(any());
        verify(gmailOAuthService, never()).markReauthRequired(anyLong(), anyString());
    }

    @Test
    @DisplayName("Overlapping scheduled sync cycle is skipped while an earlier cycle is active")
    void testSchedulerSkipsOverlappingRuns() throws Exception {
        GmailConnection conn = GmailConnection.builder().userId(41L).status(GmailConnectionStatus.CONNECTED).build();
        CountDownLatch enteredSync = new CountDownLatch(1);
        CountDownLatch releaseSync = new CountDownLatch(1);
        GmailSyncService blockingSyncService = mock(GmailSyncService.class);
        GmailSyncScheduler scheduler = new GmailSyncScheduler(connectionRepository, blockingSyncService);

        when(connectionRepository.findByStatus(GmailConnectionStatus.CONNECTED)).thenReturn(List.of(conn));
        doAnswer(inv -> {
            enteredSync.countDown();
            releaseSync.await(2, TimeUnit.SECONDS);
            return null;
        }).when(blockingSyncService).syncForUser(41L);

        ExecutorService pool = Executors.newSingleThreadExecutor();
        try {
            var firstRun = pool.submit(scheduler::syncAllConnectedUsers);
            assertTrue(enteredSync.await(2, TimeUnit.SECONDS));

            // Second overlapping trigger on another thread should return immediately without calling syncForUser again
            scheduler.syncAllConnectedUsers();
            verify(blockingSyncService, times(1)).syncForUser(41L);

            releaseSync.countDown();
            firstRun.get(2, TimeUnit.SECONDS);
        } finally {
            pool.shutdownNow();
        }
    }
}
