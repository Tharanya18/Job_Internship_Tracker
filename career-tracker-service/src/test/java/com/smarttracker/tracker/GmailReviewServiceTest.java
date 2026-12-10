package com.smarttracker.tracker;

import com.smarttracker.tracker.dto.ApplicationResponse;
import com.smarttracker.tracker.dto.ApproveEmailRequest;
import com.smarttracker.tracker.dto.CreateApplicationRequest;
import com.smarttracker.tracker.dto.UpdateStatusRequest;
import com.smarttracker.tracker.exception.GmailIntegrationException;
import com.smarttracker.tracker.exception.ResourceNotFoundException;
import com.smarttracker.tracker.model.*;
import com.smarttracker.tracker.repository.ApplicationHistoryRepository;
import com.smarttracker.tracker.repository.ApplicationRepository;
import com.smarttracker.tracker.repository.DetectedEmailRepository;
import com.smarttracker.tracker.repository.NotificationRepository;
import com.smarttracker.tracker.service.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class GmailReviewServiceTest {

    @Mock
    private DetectedEmailRepository detectedEmailRepository;
    @Mock
    private ApplicationRepository applicationRepository;
    @Mock
    private ApplicationHistoryRepository historyRepository;
    @Mock
    private ReminderService reminderService;
    @Mock
    private NotificationRepository notificationRepository;
    @Mock
    private MongoTemplate mongoTemplate;

    private ApplicationService applicationService;
    private NotificationService notificationService;
    private GmailReviewService reviewService;

    private static final Long USER_A = 10L;
    private static final Long USER_B = 20L;

    @BeforeEach
    void setUp() {
        applicationService = new ApplicationService(
                applicationRepository,
                historyRepository,
                mongoTemplate,
                reminderService
        );
        notificationService = new NotificationService(notificationRepository, mongoTemplate);
        reviewService = new GmailReviewService(
                detectedEmailRepository,
                applicationRepository,
                applicationService,
                reminderService,
                notificationService,
                mongoTemplate
        );
    }

    @Test
    @DisplayName("Approving a detection creates a new Application, logs initial ApplicationHistory, and links email")
    void testApproveCreatesNewApplicationAndHistory() {
        DetectedEmail pending = DetectedEmail.builder()
                .id("det-1")
                .userId(USER_A)
                .gmailMessageId("gm-1")
                .gmailThreadId("thr-1")
                .subject("Application Received")
                .emailDate(Instant.parse("2026-12-01T10:00:00Z"))
                .eventType(EmailEventType.APPLICATION_CONFIRMATION)
                .companyName("Amazon")
                .jobRole("SDE")
                .extractedDeadline(LocalDate.of(2026, 12, 15))
                .reviewStatus(EmailReviewStatus.PENDING)
                .build();

        when(detectedEmailRepository.findByIdAndUserId("det-1", USER_A)).thenReturn(Optional.of(pending));
        when(applicationRepository.findByUserIdOrderByUpdatedAtDesc(USER_A)).thenReturn(Collections.emptyList());

        DetectedEmail claimed = DetectedEmail.builder()
                .id("det-1")
                .userId(USER_A)
                .gmailMessageId("gm-1")
                .gmailThreadId("thr-1")
                .subject("Application Received")
                .emailDate(pending.getEmailDate())
                .eventType(EmailEventType.APPLICATION_CONFIRMATION)
                .companyName("Amazon")
                .jobRole("SDE")
                .reviewStatus(EmailReviewStatus.APPROVED)
                .build();

        when(mongoTemplate.findAndModify(any(Query.class), any(Update.class), any(FindAndModifyOptions.class), eq(DetectedEmail.class)))
                .thenReturn(claimed);

        when(applicationRepository.save(any(Application.class))).thenAnswer(inv -> {
            Application a = inv.getArgument(0);
            a.setId("app-created-1");
            return a;
        });
        when(detectedEmailRepository.save(any(DetectedEmail.class))).thenAnswer(inv -> inv.getArgument(0));
        when(detectedEmailRepository.countByUserIdAndReviewStatus(USER_A, EmailReviewStatus.PENDING)).thenReturn(0L);
        when(notificationRepository.findByUserIdAndIsReadFalse(USER_A)).thenReturn(Collections.emptyList());

        ApproveEmailRequest req = ApproveEmailRequest.builder()
                .action(ApproveEmailRequest.ApprovalAction.CREATE_NEW)
                .companyName("Amazon Web Services")
                .jobRole("Software Engineer Intern")
                .status(ApplicationStatus.APPLIED)
                .notes("Edited note before approval")
                .build();

        var response = reviewService.approveDetection(USER_A, "det-1", req);

        assertEquals("app-created-1", response.getApplication().getId());
        assertEquals("Amazon Web Services", response.getApplication().getCompanyName());
        assertEquals("Software Engineer Intern", response.getApplication().getJobRole());
        assertEquals("app-created-1", response.getDetection().getLinkedApplicationId());
        assertEquals(EmailReviewStatus.APPROVED, response.getDetection().getReviewStatus());

        ArgumentCaptor<ApplicationHistory> histCap = ArgumentCaptor.forClass(ApplicationHistory.class);
        verify(historyRepository, times(1)).save(histCap.capture());
        assertEquals(ApplicationStatus.APPLIED, histCap.getValue().getNewStatus());
        assertEquals("Amazon Web Services", histCap.getValue().getCompanyName());
    }

    @Test
    @DisplayName("Approving an email updates existing application status, preserves existing metadata, and logs history")
    void testApproveUpdatesExistingApplicationAndPreservesFields() {
        DetectedEmail pending = DetectedEmail.builder()
                .id("det-2")
                .userId(USER_A)
                .gmailMessageId("gm-2")
                .gmailThreadId("thr-2")
                .subject("Technical Interview Invite")
                .emailDate(Instant.parse("2026-12-03T12:00:00Z"))
                .eventType(EmailEventType.INTERVIEW)
                .companyName("Google")
                .jobRole("Software Engineer")
                .reviewStatus(EmailReviewStatus.PENDING)
                .build();

        Application existingApp = Application.builder()
                .id("app-200")
                .userId(USER_A)
                .companyName("Google")
                .jobRole("Software Engineer")
                .jobType(JobType.FULL_TIME)
                .jobUrl("https://careers.google.com/jobs/123")
                .location("Bengaluru")
                .notes("Referred by alumni")
                .status(ApplicationStatus.APPLIED)
                .build();

        when(detectedEmailRepository.findByIdAndUserId("det-2", USER_A)).thenReturn(Optional.of(pending));
        when(applicationRepository.findByIdAndUserId("app-200", USER_A)).thenReturn(Optional.of(existingApp));

        DetectedEmail claimed = DetectedEmail.builder()
                .id("det-2")
                .userId(USER_A)
                .gmailMessageId("gm-2")
                .gmailThreadId("thr-2")
                .subject("Technical Interview Invite")
                .eventType(EmailEventType.INTERVIEW)
                .reviewStatus(EmailReviewStatus.APPROVED)
                .build();

        when(mongoTemplate.findAndModify(any(Query.class), any(Update.class), any(FindAndModifyOptions.class), eq(DetectedEmail.class)))
                .thenReturn(claimed);
        when(applicationRepository.save(any(Application.class))).thenAnswer(inv -> inv.getArgument(0));
        when(detectedEmailRepository.save(any(DetectedEmail.class))).thenAnswer(inv -> inv.getArgument(0));
        when(detectedEmailRepository.countByUserIdAndReviewStatus(USER_A, EmailReviewStatus.PENDING)).thenReturn(0L);

        ApproveEmailRequest req = ApproveEmailRequest.builder()
                .action(ApproveEmailRequest.ApprovalAction.UPDATE_EXISTING)
                .targetApplicationId("app-200")
                .status(ApplicationStatus.INTERVIEW)
                .notes("Confirmed interview round 1")
                .build();

        var res = reviewService.approveDetection(USER_A, "det-2", req);

        assertEquals(ApplicationStatus.INTERVIEW, res.getApplication().getStatus());
        assertEquals("https://careers.google.com/jobs/123", res.getApplication().getJobUrl());
        assertEquals("Bengaluru", res.getApplication().getLocation());
        assertEquals("Referred by alumni", res.getApplication().getNotes());
        assertEquals("app-200", res.getDetection().getLinkedApplicationId());

        ArgumentCaptor<ApplicationHistory> histCap = ArgumentCaptor.forClass(ApplicationHistory.class);
        verify(historyRepository, times(1)).save(histCap.capture());
        assertEquals(ApplicationStatus.APPLIED, histCap.getValue().getOldStatus());
        assertEquals(ApplicationStatus.INTERVIEW, histCap.getValue().getNewStatus());
    }

    @Test
    @DisplayName("Dismissing transitions PENDING -> DISMISSED and updates unread notification count")
    void testDismissDetection() {
        DetectedEmail dismissed = DetectedEmail.builder()
                .id("det-3")
                .userId(USER_A)
                .reviewStatus(EmailReviewStatus.DISMISSED)
                .build();

        Notification unread = Notification.builder()
                .id("n-1")
                .userId(USER_A)
                .reminderId(NotificationService.GMAIL_REVIEW_NOTIFICATION_KEY)
                .isRead(false)
                .build();

        when(mongoTemplate.findAndModify(any(Query.class), any(Update.class), any(FindAndModifyOptions.class), eq(DetectedEmail.class)))
                .thenReturn(dismissed);
        when(detectedEmailRepository.countByUserIdAndReviewStatus(USER_A, EmailReviewStatus.PENDING)).thenReturn(0L);
        when(notificationRepository.findByUserIdAndIsReadFalse(USER_A)).thenReturn(List.of(unread));

        var res = reviewService.dismissDetection(USER_A, "det-3");

        assertEquals(EmailReviewStatus.DISMISSED, res.getReviewStatus());
        assertTrue(unread.isRead());
        verify(notificationRepository).save(unread);
    }

    @Test
    @DisplayName("Concurrent/duplicate approval and cross-user access are blocked safely")
    void testConcurrencyAndSecurityGuards() {
        DetectedEmail pending = DetectedEmail.builder()
                .id("det-4")
                .userId(USER_A)
                .eventType(EmailEventType.OFFER)
                .companyName("Stripe")
                .jobRole("Backend Engineer")
                .reviewStatus(EmailReviewStatus.PENDING)
                .build();

        when(detectedEmailRepository.findByIdAndUserId("det-4", USER_A)).thenReturn(Optional.of(pending));
        when(applicationRepository.findByUserIdOrderByUpdatedAtDesc(USER_A)).thenReturn(Collections.emptyList());
        // Simulate another concurrent thread already claimed PENDING -> APPROVED
        when(mongoTemplate.findAndModify(any(Query.class), any(Update.class), any(FindAndModifyOptions.class), eq(DetectedEmail.class)))
                .thenReturn(null);

        ApproveEmailRequest req = ApproveEmailRequest.builder()
                .action(ApproveEmailRequest.ApprovalAction.CREATE_NEW)
                .companyName("Stripe")
                .jobRole("Backend Engineer")
                .build();

        GmailIntegrationException conflict = assertThrows(
                GmailIntegrationException.class,
                () -> reviewService.approveDetection(USER_A, "det-4", req)
        );
        assertEquals(HttpStatus.CONFLICT, conflict.getStatus());
        verify(applicationRepository, never()).save(any());

        // Cross-user access blocked
        when(detectedEmailRepository.findByIdAndUserId("det-4", USER_B)).thenReturn(Optional.empty());
        assertThrows(ResourceNotFoundException.class, () -> reviewService.getDetectionById(USER_B, "det-4"));
        assertThrows(ResourceNotFoundException.class, () -> reviewService.approveDetection(USER_B, "det-4", req));
    }

    @Test
    @DisplayName("Invalid target application ID is rejected cleanly without marking email approved")
    void testInvalidTargetApplicationId() {
        DetectedEmail pending = DetectedEmail.builder()
                .id("det-5")
                .userId(USER_A)
                .eventType(EmailEventType.INTERVIEW)
                .reviewStatus(EmailReviewStatus.PENDING)
                .build();

        when(detectedEmailRepository.findByIdAndUserId("det-5", USER_A)).thenReturn(Optional.of(pending));
        when(applicationRepository.findByIdAndUserId("bad-app-id", USER_A)).thenReturn(Optional.empty());

        ApproveEmailRequest req = ApproveEmailRequest.builder()
                .action(ApproveEmailRequest.ApprovalAction.UPDATE_EXISTING)
                .targetApplicationId("bad-app-id")
                .build();

        assertThrows(ResourceNotFoundException.class, () -> reviewService.approveDetection(USER_A, "det-5", req));
        verify(mongoTemplate, never()).findAndModify(any(), any(), any(FindAndModifyOptions.class), eq(DetectedEmail.class));
    }

    @Test
    @DisplayName("Normalized matching suggests existing application on read without modifying it")
    void testSuggestedMatchingOnDetections() {
        DetectedEmail email = DetectedEmail.builder()
                .id("det-6")
                .userId(USER_A)
                .gmailThreadId("thr-6")
                .companyName("Zoho Corporation")
                .jobRole("Product Developer")
                .eventType(EmailEventType.ASSESSMENT)
                .reviewStatus(EmailReviewStatus.PENDING)
                .build();

        Application existing = Application.builder()
                .id("app-zoho")
                .userId(USER_A)
                .companyName("Zoho")
                .jobRole("Product Developer")
                .status(ApplicationStatus.APPLIED)
                .build();

        when(detectedEmailRepository.findByUserIdAndReviewStatusOrderByEmailDateDesc(USER_A, EmailReviewStatus.PENDING))
                .thenReturn(List.of(email));
        when(applicationRepository.findByUserIdOrderByUpdatedAtDesc(USER_A)).thenReturn(List.of(existing));
        when(detectedEmailRepository.findFirstByUserIdAndGmailThreadIdAndLinkedApplicationIdIsNotNull(USER_A, "thr-6"))
                .thenReturn(Optional.empty());

        var list = reviewService.getDetections(USER_A, EmailReviewStatus.PENDING);

        assertEquals(1, list.size());
        assertEquals("app-zoho", list.get(0).getMatchedApplicationId());
        assertTrue(list.get(0).getMatchedApplicationSummary().contains("Zoho"));
        verify(applicationRepository, never()).save(any());
    }

    @Test
    @DisplayName("Related Gmail messages endpoint retrieves only user-owned APPROVED messages chronologically")
    void testGetMessagesForApplicationFilteringAndOwnership() {
        DetectedEmail msg1 = DetectedEmail.builder()
                .id("m-1")
                .userId(USER_A)
                .linkedApplicationId("app-1")
                .reviewStatus(EmailReviewStatus.APPROVED)
                .eventType(EmailEventType.APPLICATION_CONFIRMATION)
                .emailDate(Instant.parse("2026-12-01T10:00:00Z"))
                .subject("Application Received")
                .gmailThreadId("thr-1")
                .build();

        DetectedEmail msg2 = DetectedEmail.builder()
                .id("m-2")
                .userId(USER_A)
                .linkedApplicationId("app-1")
                .reviewStatus(EmailReviewStatus.APPROVED)
                .eventType(EmailEventType.INTERVIEW)
                .emailDate(Instant.parse("2026-12-04T10:00:00Z"))
                .subject("Interview Scheduled")
                .gmailThreadId("thr-1")
                .build();

        when(applicationRepository.existsByIdAndUserId("app-1", USER_A)).thenReturn(true);
        when(detectedEmailRepository.findByUserIdAndLinkedApplicationIdAndReviewStatusOrderByEmailDateAsc(
                USER_A, "app-1", EmailReviewStatus.APPROVED)).thenReturn(List.of(msg1, msg2));

        var result = reviewService.getMessagesForApplication(USER_A, "app-1");

        assertEquals(2, result.size());
        assertEquals("m-1", result.get(0).getId());
        assertEquals("m-2", result.get(1).getId());

        when(applicationRepository.existsByIdAndUserId("app-1", USER_B)).thenReturn(false);
        assertThrows(ResourceNotFoundException.class, () -> reviewService.getMessagesForApplication(USER_B, "app-1"));
    }
}
