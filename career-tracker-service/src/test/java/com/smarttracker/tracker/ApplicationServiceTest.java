package com.smarttracker.tracker;

import com.smarttracker.tracker.dto.CreateApplicationRequest;
import com.smarttracker.tracker.dto.UpdateStatusRequest;
import com.smarttracker.tracker.exception.ResourceNotFoundException;
import com.smarttracker.tracker.model.Application;
import com.smarttracker.tracker.model.ApplicationHistory;
import com.smarttracker.tracker.model.ApplicationStatus;
import com.smarttracker.tracker.model.JobType;
import com.smarttracker.tracker.repository.ApplicationHistoryRepository;
import com.smarttracker.tracker.repository.ApplicationRepository;
import com.smarttracker.tracker.service.ApplicationService;
import com.smarttracker.tracker.service.ReminderService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.mongodb.core.MongoTemplate;

import java.time.Instant;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ApplicationServiceTest {

    @Mock
    private ApplicationRepository applicationRepository;

    @Mock
    private ApplicationHistoryRepository historyRepository;

    @Mock
    private MongoTemplate mongoTemplate;

    @Mock
    private ReminderService reminderService;

    @InjectMocks
    private ApplicationService applicationService;

    private static final Long USER_A = 101L;
    private static final Long USER_B = 102L;

    @Test
    @DisplayName("Creating an application auto-records initial history milestone")
    void testCreateApplicationLogsInitialHistory() {
        CreateApplicationRequest request = CreateApplicationRequest.builder()
                .companyName("Google")
                .jobRole("Software Engineer Intern")
                .jobType(JobType.INTERNSHIP)
                .status(ApplicationStatus.APPLIED)
                .notes("Applied via careers page")
                .build();

        Application savedApp = Application.builder()
                .id("APP_100")
                .userId(USER_A)
                .companyName("Google")
                .jobRole("Software Engineer Intern")
                .jobType(JobType.INTERNSHIP)
                .status(ApplicationStatus.APPLIED)
                .notes("Applied via careers page")
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();

        when(applicationRepository.save(any(Application.class))).thenReturn(savedApp);

        var response = applicationService.createApplication(request, USER_A);

        assertNotNull(response);
        assertEquals("APP_100", response.getId());
        assertEquals(USER_A, response.getUserId());

        // Verify history was auto-logged
        ArgumentCaptor<ApplicationHistory> historyCaptor = ArgumentCaptor.forClass(ApplicationHistory.class);
        verify(historyRepository, times(1)).save(historyCaptor.capture());

        ApplicationHistory history = historyCaptor.getValue();
        assertEquals("APP_100", history.getApplicationId());
        assertEquals(USER_A, history.getUserId());
        assertNull(history.getOldStatus());
        assertEquals(ApplicationStatus.APPLIED, history.getNewStatus());
        assertEquals("Google", history.getCompanyName());
    }

    @Test
    @DisplayName("Status update appends new immutable history record")
    void testUpdateStatusAppendsImmutableHistoryRecord() {
        Application existing = Application.builder()
                .id("APP_200")
                .userId(USER_A)
                .companyName("Amazon")
                .jobRole("SDE Intern")
                .status(ApplicationStatus.APPLIED)
                .build();

        when(applicationRepository.findByIdAndUserId("APP_200", USER_A)).thenReturn(Optional.of(existing));
        when(applicationRepository.save(any(Application.class))).thenAnswer(invocation -> invocation.getArgument(0));

        UpdateStatusRequest request = UpdateStatusRequest.builder()
                .newStatus(ApplicationStatus.ONLINE_ASSESSMENT)
                .notes("OA invitation received")
                .build();

        var response = applicationService.updateStatus("APP_200", request, USER_A);

        assertEquals(ApplicationStatus.ONLINE_ASSESSMENT, response.getStatus());

        ArgumentCaptor<ApplicationHistory> historyCaptor = ArgumentCaptor.forClass(ApplicationHistory.class);
        verify(historyRepository, times(1)).save(historyCaptor.capture());

        ApplicationHistory history = historyCaptor.getValue();
        assertEquals("APP_200", history.getApplicationId());
        assertEquals(ApplicationStatus.APPLIED, history.getOldStatus());
        assertEquals(ApplicationStatus.ONLINE_ASSESSMENT, history.getNewStatus());
        assertEquals("OA invitation received", history.getNotes());
    }

    @Test
    @DisplayName("Cross-user isolation: User B cannot access User A's application")
    void testCrossUserDataIsolationThrowsNotFound() {
        when(applicationRepository.findByIdAndUserId("APP_100", USER_B)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () ->
                applicationService.getApplicationById("APP_100", USER_B)
        );
    }

    @Test
    @DisplayName("Deleting application records final audit history with reason and removes document")
    void testDeleteApplicationPreservesHistoryWithReason() {
        Application existing = Application.builder()
                .id("APP_300")
                .userId(USER_A)
                .companyName("Microsoft")
                .jobRole("SWE")
                .status(ApplicationStatus.INTERVIEW)
                .build();

        when(applicationRepository.findByIdAndUserId("APP_300", USER_A)).thenReturn(Optional.of(existing));

        applicationService.deleteApplication("APP_300", "Received another offer", USER_A);

        // Verify audit history was saved
        ArgumentCaptor<ApplicationHistory> historyCaptor = ArgumentCaptor.forClass(ApplicationHistory.class);
        verify(historyRepository, times(1)).save(historyCaptor.capture());

        ApplicationHistory auditHistory = historyCaptor.getValue();
        assertEquals("APP_300", auditHistory.getApplicationId());
        assertEquals(ApplicationStatus.INTERVIEW, auditHistory.getOldStatus());
        assertNull(auditHistory.getNewStatus());
        assertTrue(auditHistory.getNotes().contains("Received another offer"));
        assertEquals("Microsoft", auditHistory.getCompanyName());

        // Verify application was deleted
        verify(applicationRepository, times(1)).deleteByIdAndUserId("APP_300", USER_A);
    }
}
