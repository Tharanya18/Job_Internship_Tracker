package com.smarttracker.tracker.service;

import com.smarttracker.tracker.dto.*;
import com.smarttracker.tracker.exception.GmailIntegrationException;
import com.smarttracker.tracker.exception.ResourceNotFoundException;
import com.smarttracker.tracker.model.*;
import com.smarttracker.tracker.repository.ApplicationRepository;
import com.smarttracker.tracker.repository.DetectedEmailRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Handles human-in-the-loop review, suggested application matching, approval,
 * dismissal, and related Gmail message retrieval strictly scoped by userId.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class GmailReviewService {

    private static final Set<String> COMPANY_STOP_SUFFIXES = Set.of(
            "inc", "llc", "ltd", "corp", "corporation", "company", "co", "technologies", "technology", "systems", "pvt"
    );

    private final DetectedEmailRepository detectedEmailRepository;
    private final ApplicationRepository applicationRepository;
    private final ApplicationService applicationService;
    private final ReminderService reminderService;
    private final NotificationService notificationService;
    private final MongoTemplate mongoTemplate;

    public List<DetectedEmailResponse> getDetections(Long userId, EmailReviewStatus status) {
        List<DetectedEmail> items = status != null
                ? detectedEmailRepository.findByUserIdAndReviewStatusOrderByEmailDateDesc(userId, status)
                : detectedEmailRepository.findByUserIdOrderByEmailDateDesc(userId);

        List<Application> userApps = applicationRepository.findByUserIdOrderByUpdatedAtDesc(userId);
        Map<String, Application> appById = userApps.stream()
                .collect(Collectors.toMap(Application::getId, a -> a, (a, b) -> a));

        List<DetectedEmailResponse> responses = new ArrayList<>(items.size());
        for (DetectedEmail email : items) {
            Application suggestedMatch = null;
            if (email.getReviewStatus() == EmailReviewStatus.PENDING) {
                suggestedMatch = findBestMatchingApplication(userId, email, userApps, appById);
                email.setMatchedApplicationId(suggestedMatch != null ? suggestedMatch.getId() : null);
            } else if (email.getMatchedApplicationId() != null) {
                suggestedMatch = appById.get(email.getMatchedApplicationId());
            } else if (email.getLinkedApplicationId() != null) {
                suggestedMatch = appById.get(email.getLinkedApplicationId());
            }

            String summary = suggestedMatch != null ? formatAppSummary(suggestedMatch) : null;
            responses.add(DetectedEmailResponse.fromEntity(email, summary));
        }

        return responses;
    }

    public DetectedEmailResponse getDetectionById(Long userId, String detectionId) {
        DetectedEmail email = detectedEmailRepository.findByIdAndUserId(detectionId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Detected email not found with id: " + detectionId));

        Application matched = null;
        if (email.getReviewStatus() == EmailReviewStatus.PENDING) {
            List<Application> userApps = applicationRepository.findByUserIdOrderByUpdatedAtDesc(userId);
            Map<String, Application> appById = userApps.stream()
                    .collect(Collectors.toMap(Application::getId, a -> a, (a, b) -> a));
            matched = findBestMatchingApplication(userId, email, userApps, appById);
            email.setMatchedApplicationId(matched != null ? matched.getId() : null);
        } else if (email.getLinkedApplicationId() != null) {
            matched = applicationRepository.findByIdAndUserId(email.getLinkedApplicationId(), userId).orElse(null);
        }

        return DetectedEmailResponse.fromEntity(email, matched != null ? formatAppSummary(matched) : null);
    }

    public List<DetectedEmailResponse> getMessagesForApplication(Long userId, String applicationId) {
        if (!applicationRepository.existsByIdAndUserId(applicationId, userId)) {
            throw new ResourceNotFoundException("Application not found with id: " + applicationId);
        }

        return detectedEmailRepository
                .findByUserIdAndLinkedApplicationIdAndReviewStatusOrderByEmailDateAsc(
                        userId, applicationId, EmailReviewStatus.APPROVED)
                .stream()
                .map(email -> DetectedEmailResponse.fromEntity(email, null))
                .collect(Collectors.toList());
    }

    public ApproveEmailResponse approveDetection(Long userId, String detectionId, ApproveEmailRequest request) {
        DetectedEmail existing = detectedEmailRepository.findByIdAndUserId(detectionId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Detected email not found with id: " + detectionId));

        if (existing.getReviewStatus() != EmailReviewStatus.PENDING) {
            throw new GmailIntegrationException(
                    HttpStatus.CONFLICT,
                    "This detected email has already been " + existing.getReviewStatus().name().toLowerCase() + "."
            );
        }

        ApplicationStatus targetStatus = request.getStatus() != null
                ? request.getStatus()
                : (existing.getEventType() != null ? existing.getEventType().toApplicationStatus() : ApplicationStatus.APPLIED);

        String resolvedCompany = StringUtils.hasText(request.getCompanyName())
                ? request.getCompanyName().trim()
                : existing.getCompanyName();
        String resolvedRole = StringUtils.hasText(request.getJobRole())
                ? request.getJobRole().trim()
                : existing.getJobRole();
        LocalDate resolvedDeadline = request.getDeadline() != null
                ? request.getDeadline()
                : existing.getExtractedDeadline();
        String resolvedNotes = StringUtils.hasText(request.getNotes())
                ? request.getNotes().trim()
                : existing.getSummaryNotes();

        Application validatedExistingApp = null;
        if (request.getAction() == ApproveEmailRequest.ApprovalAction.CREATE_NEW) {
            if (!StringUtils.hasText(resolvedCompany) || !StringUtils.hasText(resolvedRole)) {
                throw new GmailIntegrationException(
                        HttpStatus.BAD_REQUEST,
                        "Company name and job role are required to create a new application."
                );
            }
            if (!request.isAllowDuplicate()) {
                Optional<Application> exactDup = findExactNormalizedDuplicate(userId, resolvedCompany, resolvedRole);
                if (exactDup.isPresent()) {
                    throw new GmailIntegrationException(
                            HttpStatus.CONFLICT,
                            "An application already exists for " + exactDup.get().getCompanyName() +
                                    " — " + exactDup.get().getJobRole() +
                                    ". Link & update the existing application instead, or confirm creating another."
                    );
                }
            }
        } else {
            if (!StringUtils.hasText(request.getTargetApplicationId())) {
                throw new GmailIntegrationException(
                        HttpStatus.BAD_REQUEST,
                        "Please select an existing application to update."
                );
            }
            validatedExistingApp = applicationRepository.findByIdAndUserId(request.getTargetApplicationId().trim(), userId)
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Target application not found with id: " + request.getTargetApplicationId()));
        }

        // Atomic transition PENDING -> APPROVED to prevent concurrent/duplicate approvals
        Instant now = Instant.now();
        Query claimQuery = Query.query(Criteria.where("_id").is(detectionId)
                .and("userId").is(userId)
                .and("reviewStatus").is(EmailReviewStatus.PENDING));
        Update claimUpdate = new Update()
                .set("reviewStatus", EmailReviewStatus.APPROVED)
                .set("updatedAt", now);
        DetectedEmail claimed = mongoTemplate.findAndModify(
                claimQuery,
                claimUpdate,
                FindAndModifyOptions.options().returnNew(true),
                DetectedEmail.class
        );

        if (claimed == null) {
            throw new GmailIntegrationException(
                    HttpStatus.CONFLICT,
                    "Concurrent or duplicate approval rejected: this detection is no longer pending."
            );
        }

        ApplicationResponse resultingApp;
        try {
            if (request.getAction() == ApproveEmailRequest.ApprovalAction.CREATE_NEW) {
                LocalDate appliedDate = existing.getEmailDate() != null
                        ? LocalDate.ofInstant(existing.getEmailDate(), ZoneOffset.UTC)
                        : LocalDate.now(ZoneOffset.UTC);

                String creationNotes = StringUtils.hasText(resolvedNotes)
                        ? resolvedNotes
                        : "Created from Gmail: " + (existing.getSubject() != null ? existing.getSubject() : "Job email");

                CreateApplicationRequest createReq = CreateApplicationRequest.builder()
                        .companyName(resolvedCompany)
                        .jobRole(resolvedRole)
                        .jobType(inferJobType(resolvedRole))
                        .appliedDate(appliedDate)
                        .deadline(resolvedDeadline)
                        .status(targetStatus)
                        .notes(creationNotes)
                        .build();

                resultingApp = applicationService.createApplication(createReq, userId);
                claimed.setCompanyName(resolvedCompany);
                claimed.setJobRole(resolvedRole);
            } else {
                String transitionNote = StringUtils.hasText(resolvedNotes)
                        ? resolvedNotes
                        : "Gmail update (" + (existing.getEventType() != null ? existing.getEventType().name() : "EMAIL") + "): "
                        + (existing.getSubject() != null ? existing.getSubject() : "");

                UpdateStatusRequest statusReq = UpdateStatusRequest.builder()
                        .newStatus(targetStatus)
                        .notes(transitionNote)
                        .build();

                resultingApp = applicationService.updateStatus(validatedExistingApp.getId(), statusReq, userId);

                // Populate deadline only if the existing application did not already have one
                if (validatedExistingApp.getDeadline() == null && resolvedDeadline != null) {
                    applicationRepository.findByIdAndUserId(validatedExistingApp.getId(), userId).ifPresent(app -> {
                        app.setDeadline(resolvedDeadline);
                        Application saved = applicationRepository.save(app);
                        reminderService.scheduleAutoDeadlineReminder(userId, saved);
                    });
                    resultingApp.setDeadline(resolvedDeadline);
                }
            }

            if (StringUtils.hasText(resolvedNotes)) {
                claimed.setSummaryNotes(resolvedNotes.length() > 240 ? resolvedNotes.substring(0, 240) : resolvedNotes);
            }
            claimed.setLinkedApplicationId(resultingApp.getId());
            claimed.setMatchedApplicationId(resultingApp.getId());
            claimed.setUpdatedAt(Instant.now());
            claimed = detectedEmailRepository.save(claimed);
        } catch (RuntimeException ex) {
            // Roll back detection reviewStatus if application creation/update fails
            Query revertQuery = Query.query(Criteria.where("_id").is(detectionId).and("userId").is(userId));
            Update revertUpdate = new Update()
                    .set("reviewStatus", EmailReviewStatus.PENDING)
                    .set("updatedAt", Instant.now());
            mongoTemplate.updateFirst(revertQuery, revertUpdate, DetectedEmail.class);
            throw ex;
        }

        long remainingPending = detectedEmailRepository.countByUserIdAndReviewStatus(userId, EmailReviewStatus.PENDING);
        notificationService.syncGmailReviewNotificationAfterDecision(userId, remainingPending);

        String actionMsg = request.getAction() == ApproveEmailRequest.ApprovalAction.CREATE_NEW
                ? "Created new application and linked Gmail message."
                : "Updated existing application status and linked Gmail message.";

        log.info("Approved Gmail detection id={} for userId={} -> action={}, appId={}",
                detectionId, userId, request.getAction(), resultingApp.getId());

        return ApproveEmailResponse.builder()
                .detection(DetectedEmailResponse.fromEntity(claimed, formatAppSummary(resultingApp)))
                .application(resultingApp)
                .message(actionMsg)
                .build();
    }

    public DetectedEmailResponse dismissDetection(Long userId, String detectionId) {
        Query claimQuery = Query.query(Criteria.where("_id").is(detectionId)
                .and("userId").is(userId)
                .and("reviewStatus").is(EmailReviewStatus.PENDING));
        Update claimUpdate = new Update()
                .set("reviewStatus", EmailReviewStatus.DISMISSED)
                .set("updatedAt", Instant.now());

        DetectedEmail dismissed = mongoTemplate.findAndModify(
                claimQuery,
                claimUpdate,
                FindAndModifyOptions.options().returnNew(true),
                DetectedEmail.class
        );

        if (dismissed == null) {
            DetectedEmail existing = detectedEmailRepository.findByIdAndUserId(detectionId, userId)
                    .orElseThrow(() -> new ResourceNotFoundException("Detected email not found with id: " + detectionId));
            throw new GmailIntegrationException(
                    HttpStatus.CONFLICT,
                    "Cannot dismiss detection that is already " + existing.getReviewStatus().name().toLowerCase() + "."
            );
        }

        long remainingPending = detectedEmailRepository.countByUserIdAndReviewStatus(userId, EmailReviewStatus.PENDING);
        notificationService.syncGmailReviewNotificationAfterDecision(userId, remainingPending);

        log.info("Dismissed Gmail detection id={} for userId={}", detectionId, userId);
        return DetectedEmailResponse.fromEntity(dismissed, null);
    }

    private Application findBestMatchingApplication(
            Long userId,
            DetectedEmail email,
            List<Application> userApps,
            Map<String, Application> appById
    ) {
        if (StringUtils.hasText(email.getGmailThreadId())) {
            Optional<DetectedEmail> priorInThread = detectedEmailRepository
                    .findFirstByUserIdAndGmailThreadIdAndLinkedApplicationIdIsNotNull(userId, email.getGmailThreadId());
            if (priorInThread.isPresent()) {
                Application byThread = appById.get(priorInThread.get().getLinkedApplicationId());
                if (byThread != null) {
                    return byThread;
                }
            }
        }

        String normCompany = normalizeCompany(email.getCompanyName());
        if (normCompany.isBlank()) {
            return null;
        }
        String normRole = normalizeRole(email.getJobRole());

        Application bestApp = null;
        int bestScore = 0;

        for (Application app : userApps) {
            String appCompany = normalizeCompany(app.getCompanyName());
            if (appCompany.isBlank()) {
                continue;
            }

            boolean companyExact = appCompany.equals(normCompany);
            boolean companyContains = !companyExact && appCompany.length() >= 3 && normCompany.length() >= 3
                    && (appCompany.contains(normCompany) || normCompany.contains(appCompany));
            if (!companyExact && !companyContains) {
                continue;
            }

            int score = companyExact ? 60 : 40;
            String appRole = normalizeRole(app.getJobRole());
            if (!normRole.isBlank() && !appRole.isBlank()) {
                if (appRole.equals(normRole)) {
                    score += 40;
                } else if (appRole.contains(normRole) || normRole.contains(appRole)) {
                    score += 25;
                } else if (countSharedTokens(appRole, normRole) >= 2) {
                    score += 20;
                } else {
                    continue;
                }
            } else {
                // Email omitted job role; match by company cautiously as suggestion
                score += 10;
            }

            if (score > bestScore) {
                bestScore = score;
                bestApp = app;
            }
        }

        return bestApp;
    }

    private Optional<Application> findExactNormalizedDuplicate(Long userId, String company, String role) {
        String normCompany = normalizeCompany(company);
        String normRole = normalizeRole(role);
        if (normCompany.isBlank() || normRole.isBlank()) {
            return Optional.empty();
        }
        return applicationRepository.findByUserIdOrderByUpdatedAtDesc(userId).stream()
                .filter(app -> normalizeCompany(app.getCompanyName()).equals(normCompany)
                        && normalizeRole(app.getJobRole()).equals(normRole))
                .findFirst();
    }

    static String normalizeCompany(String raw) {
        if (raw == null || raw.isBlank()) return "";
        String[] tokens = raw.toLowerCase().replaceAll("[^a-z0-9\\s]", " ").trim().split("\\s+");
        StringBuilder sb = new StringBuilder();
        for (String t : tokens) {
            if (!t.isBlank() && !COMPANY_STOP_SUFFIXES.contains(t)) {
                if (sb.length() > 0) sb.append(' ');
                sb.append(t);
            }
        }
        return sb.toString();
    }

    static String normalizeRole(String raw) {
        if (raw == null || raw.isBlank()) return "";
        return raw.toLowerCase().replaceAll("[^a-z0-9\\s]", " ").replaceAll("\\s+", " ").trim();
    }

    private int countSharedTokens(String a, String b) {
        Set<String> setA = new HashSet<>(Arrays.asList(a.split("\\s+")));
        Set<String> setB = new HashSet<>(Arrays.asList(b.split("\\s+")));
        setA.retainAll(setB);
        return setA.size();
    }

    private JobType inferJobType(String role) {
        if (role != null && role.toLowerCase().contains("intern")) {
            return JobType.INTERNSHIP;
        }
        return JobType.FULL_TIME;
    }

    private String formatAppSummary(Application app) {
        return app.getCompanyName() + " — " + app.getJobRole() + " (" + app.getStatus() + ")";
    }

    private String formatAppSummary(ApplicationResponse app) {
        return app.getCompanyName() + " — " + app.getJobRole() + " (" + app.getStatus() + ")";
    }
}
