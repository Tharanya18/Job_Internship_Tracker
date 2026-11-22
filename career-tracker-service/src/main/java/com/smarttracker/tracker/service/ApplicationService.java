package com.smarttracker.tracker.service;

import com.smarttracker.tracker.dto.*;
import com.smarttracker.tracker.exception.ResourceNotFoundException;
import com.smarttracker.tracker.model.Application;
import com.smarttracker.tracker.model.ApplicationHistory;
import com.smarttracker.tracker.model.ApplicationStatus;
import com.smarttracker.tracker.model.JobType;
import com.smarttracker.tracker.repository.ApplicationHistoryRepository;
import com.smarttracker.tracker.repository.ApplicationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.time.Instant;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class ApplicationService {

    private final ApplicationRepository applicationRepository;
    private final ApplicationHistoryRepository historyRepository;
    private final MongoTemplate mongoTemplate;
    private final ReminderService reminderService;

    public ApplicationResponse createApplication(CreateApplicationRequest request, Long userId) {
        ApplicationStatus initialStatus = request.getStatus() != null ? request.getStatus() : ApplicationStatus.APPLIED;
        Instant now = Instant.now();

        Application application = Application.builder()
                .userId(userId)
                .companyName(request.getCompanyName().trim())
                .jobRole(request.getJobRole().trim())
                .jobType(request.getJobType())
                .jobUrl(request.getJobUrl())
                .location(request.getLocation())
                .appliedDate(request.getAppliedDate())
                .deadline(request.getDeadline())
                .status(initialStatus)
                .notes(request.getNotes())
                .createdAt(now)
                .updatedAt(now)
                .build();

        Application savedApp = applicationRepository.save(application);

        // Auto-record initial creation history milestone
        ApplicationHistory initialHistory = ApplicationHistory.builder()
                .userId(userId)
                .applicationId(savedApp.getId())
                .oldStatus(null)
                .newStatus(initialStatus)
                .notes(StringUtils.hasText(request.getNotes()) ? request.getNotes() : "Application created")
                .companyName(savedApp.getCompanyName())
                .jobRole(savedApp.getJobRole())
                .changedAt(now)
                .build();

        historyRepository.save(initialHistory);

        // Auto-schedule deadline reminder if deadline is provided
        reminderService.scheduleAutoDeadlineReminder(userId, savedApp);

        return mapToResponse(savedApp);
    }

    public Object getApplications(
            Long userId,
            ApplicationStatus status,
            JobType jobType,
            String search,
            Integer page,
            Integer size
    ) {
        Query query = new Query();
        query.addCriteria(Criteria.where("userId").is(userId));

        if (status != null) {
            query.addCriteria(Criteria.where("status").is(status));
        }

        if (jobType != null) {
            query.addCriteria(Criteria.where("jobType").is(jobType));
        }

        if (StringUtils.hasText(search)) {
            String regex = ".*" + search.trim() + ".*";
            Criteria searchCriteria = new Criteria().orOperator(
                    Criteria.where("companyName").regex(regex, "i"),
                    Criteria.where("jobRole").regex(regex, "i")
            );
            query.addCriteria(searchCriteria);
        }

        query.with(Sort.by(Sort.Direction.DESC, "updatedAt"));

        // If pagination parameters provided, return Page<ApplicationResponse>
        if (page != null && size != null && size > 0) {
            long total = mongoTemplate.count(query, Application.class);
            query.with(PageRequest.of(page, size));
            List<Application> applications = mongoTemplate.find(query, Application.class);
            List<ApplicationResponse> content = applications.stream()
                    .map(this::mapToResponse)
                    .collect(Collectors.toList());
            return new PageImpl<>(content, PageRequest.of(page, size), total);
        }

        // Flexible retrieval: return complete list
        List<Application> applications = mongoTemplate.find(query, Application.class);
        return applications.stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    public ApplicationResponse getApplicationById(String id, Long userId) {
        Application application = applicationRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found with id: " + id));
        return mapToResponse(application);
    }

    public ApplicationResponse updateApplication(String id, UpdateApplicationRequest request, Long userId) {
        Application application = applicationRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found with id: " + id));

        application.setCompanyName(request.getCompanyName().trim());
        application.setJobRole(request.getJobRole().trim());
        application.setJobType(request.getJobType());
        application.setJobUrl(request.getJobUrl());
        application.setLocation(request.getLocation());
        application.setAppliedDate(request.getAppliedDate());
        application.setDeadline(request.getDeadline());
        application.setNotes(request.getNotes());
        application.setUpdatedAt(Instant.now());

        if (request.getStatus() != null && !request.getStatus().equals(application.getStatus())) {
            updateStatusInternal(application, request.getStatus(), "Status updated during application edit", userId);
        }

        Application updated = applicationRepository.save(application);

        // Refresh/schedule deadline reminder if deadline is present
        reminderService.scheduleAutoDeadlineReminder(userId, updated);

        return mapToResponse(updated);
    }

    public ApplicationResponse updateStatus(String id, UpdateStatusRequest request, Long userId) {
        Application application = applicationRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found with id: " + id));

        updateStatusInternal(application, request.getNewStatus(), request.getNotes(), userId);
        Application updated = applicationRepository.save(application);

        // Refresh/schedule deadline reminder if deadline is present
        reminderService.scheduleAutoDeadlineReminder(userId, updated);

        return mapToResponse(updated);
    }

    public void deleteApplication(String id, String reason, Long userId) {
        Application application = applicationRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found with id: " + id));

        // Log final audit history milestone with deletion reason and snapshot
        String auditNotes = StringUtils.hasText(reason)
                ? "Application deleted. Reason: " + reason.trim()
                : "Application deleted by user";

        ApplicationHistory deleteHistory = ApplicationHistory.builder()
                .userId(userId)
                .applicationId(id)
                .oldStatus(application.getStatus())
                .newStatus(null)
                .notes(auditNotes)
                .companyName(application.getCompanyName())
                .jobRole(application.getJobRole())
                .changedAt(Instant.now())
                .build();

        historyRepository.save(deleteHistory);

        // Delete application document while retaining history collection
        applicationRepository.deleteByIdAndUserId(id, userId);
    }

    public List<ApplicationHistoryResponse> getApplicationHistory(String applicationId, Long userId) {
        // Enforce user isolation: check application belongs to user or history records belong to user
        List<ApplicationHistory> history = historyRepository.findByApplicationIdAndUserIdOrderByChangedAtAsc(applicationId, userId);
        if (history.isEmpty() && !applicationRepository.existsByIdAndUserId(applicationId, userId)) {
            throw new ResourceNotFoundException("Application not found with id: " + applicationId);
        }

        return history.stream()
                .map(this::mapToHistoryResponse)
                .collect(Collectors.toList());
    }

    private void updateStatusInternal(Application application, ApplicationStatus newStatus, String notes, Long userId) {
        ApplicationStatus oldStatus = application.getStatus();
        Instant now = Instant.now();

        application.setStatus(newStatus);
        application.setUpdatedAt(now);

        ApplicationHistory history = ApplicationHistory.builder()
                .userId(userId)
                .applicationId(application.getId())
                .oldStatus(oldStatus)
                .newStatus(newStatus)
                .notes(StringUtils.hasText(notes) ? notes.trim() : "Status updated to " + newStatus)
                .companyName(application.getCompanyName())
                .jobRole(application.getJobRole())
                .changedAt(now)
                .build();

        historyRepository.save(history);
    }

    private ApplicationResponse mapToResponse(Application app) {
        return ApplicationResponse.builder()
                .id(app.getId())
                .userId(app.getUserId())
                .companyName(app.getCompanyName())
                .jobRole(app.getJobRole())
                .jobType(app.getJobType())
                .jobUrl(app.getJobUrl())
                .location(app.getLocation())
                .appliedDate(app.getAppliedDate())
                .deadline(app.getDeadline())
                .status(app.getStatus())
                .notes(app.getNotes())
                .createdAt(app.getCreatedAt())
                .updatedAt(app.getUpdatedAt())
                .build();
    }

    private ApplicationHistoryResponse mapToHistoryResponse(ApplicationHistory hist) {
        return ApplicationHistoryResponse.builder()
                .id(hist.getId())
                .applicationId(hist.getApplicationId())
                .userId(hist.getUserId())
                .oldStatus(hist.getOldStatus())
                .newStatus(hist.getNewStatus())
                .notes(hist.getNotes())
                .companyName(hist.getCompanyName())
                .jobRole(hist.getJobRole())
                .changedAt(hist.getChangedAt())
                .build();
    }
}
