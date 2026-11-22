package com.smarttracker.tracker.service;

import com.smarttracker.tracker.dto.CreateReminderRequest;
import com.smarttracker.tracker.dto.ReminderResponse;
import com.smarttracker.tracker.dto.UpdateReminderRequest;
import com.smarttracker.tracker.exception.ResourceNotFoundException;
import com.smarttracker.tracker.model.Application;
import com.smarttracker.tracker.model.Reminder;
import com.smarttracker.tracker.model.ReminderType;
import com.smarttracker.tracker.repository.ApplicationRepository;
import com.smarttracker.tracker.repository.ReminderRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class ReminderService {

    private final ReminderRepository reminderRepository;
    private final ApplicationRepository applicationRepository;

    public ReminderResponse createReminder(Long userId, CreateReminderRequest request) {
        String companyName = null;
        String jobRole = null;

        if (request.getApplicationId() != null && !request.getApplicationId().isBlank()) {
            Application app = applicationRepository.findByIdAndUserId(request.getApplicationId(), userId)
                    .orElseThrow(() -> new ResourceNotFoundException("Application not found with id: " + request.getApplicationId()));
            companyName = app.getCompanyName();
            jobRole = app.getJobRole();
        }

        Reminder reminder = Reminder.builder()
                .userId(userId)
                .applicationId(request.getApplicationId())
                .title(request.getTitle())
                .notes(request.getNotes())
                .reminderType(request.getReminderType() != null ? request.getReminderType() : ReminderType.CUSTOM)
                .reminderDate(request.getReminderDate())
                .completed(false)
                .notified(false)
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();

        Reminder saved = reminderRepository.save(reminder);
        log.info("Created reminder id: {} for user: {}", saved.getId(), userId);
        return ReminderResponse.fromEntity(saved, companyName, jobRole);
    }

    public List<ReminderResponse> getReminders(Long userId, Boolean completed) {
        List<Reminder> reminders;
        if (completed != null) {
            reminders = reminderRepository.findByUserIdAndCompletedOrderByReminderDateAsc(userId, completed);
        } else {
            reminders = reminderRepository.findByUserIdOrderByReminderDateAsc(userId);
        }
        return enrichReminders(userId, reminders);
    }

    public List<ReminderResponse> getUpcomingReminders(Long userId) {
        List<Reminder> reminders = reminderRepository.findByUserIdAndCompletedFalseOrderByReminderDateAsc(userId);
        return enrichReminders(userId, reminders);
    }

    public List<ReminderResponse> getRemindersForApplication(Long userId, String applicationId) {
        List<Reminder> reminders = reminderRepository.findByApplicationIdAndUserId(applicationId, userId);
        return enrichReminders(userId, reminders);
    }

    public ReminderResponse toggleComplete(String id, Long userId) {
        Reminder reminder = reminderRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Reminder not found with id: " + id));

        reminder.setCompleted(!reminder.isCompleted());
        reminder.setUpdatedAt(Instant.now());
        Reminder saved = reminderRepository.save(reminder);
        log.info("Toggled complete to {} for reminder: {} by user: {}", saved.isCompleted(), id, userId);

        String companyName = null;
        String jobRole = null;
        if (saved.getApplicationId() != null) {
            Application app = applicationRepository.findByIdAndUserId(saved.getApplicationId(), userId).orElse(null);
            if (app != null) {
                companyName = app.getCompanyName();
                jobRole = app.getJobRole();
            }
        }
        return ReminderResponse.fromEntity(saved, companyName, jobRole);
    }

    public void deleteReminder(String id, Long userId) {
        if (!reminderRepository.existsByIdAndUserId(id, userId)) {
            throw new ResourceNotFoundException("Reminder not found with id: " + id);
        }
        reminderRepository.deleteByIdAndUserId(id, userId);
        log.info("Deleted reminder id: {} by user: {}", id, userId);
    }

    /**
     * Auto-schedule pre-deadline reminder (24h before) if application has a future deadline.
     */
    public void scheduleAutoDeadlineReminder(Long userId, Application app) {
        if (app.getDeadline() == null) {
            return;
        }

        LocalDate deadline = app.getDeadline();
        Instant reminderDate = deadline.minusDays(1).atTime(9, 0).toInstant(ZoneOffset.UTC);

        if (reminderDate.isAfter(Instant.now())) {
            List<Reminder> existing = reminderRepository.findByApplicationIdAndUserId(app.getId(), userId);
            boolean alreadyScheduled = existing.stream()
                    .anyMatch(r -> r.getReminderType() == ReminderType.DEADLINE);

            if (!alreadyScheduled) {
                Reminder autoReminder = Reminder.builder()
                        .userId(userId)
                        .applicationId(app.getId())
                        .title("Deadline approaching: " + app.getCompanyName() + " - " + app.getJobRole())
                        .notes("Application deadline is set for " + deadline)
                        .reminderType(ReminderType.DEADLINE)
                        .reminderDate(reminderDate)
                        .completed(false)
                        .notified(false)
                        .createdAt(Instant.now())
                        .updatedAt(Instant.now())
                        .build();

                reminderRepository.save(autoReminder);
                log.info("Auto-scheduled 24h deadline reminder for app: {} (due {})", app.getId(), reminderDate);
            }
        }
    }

    private List<ReminderResponse> enrichReminders(Long userId, List<Reminder> reminders) {
        Map<String, Application> appMap = applicationRepository.findByUserIdOrderByUpdatedAtDesc(userId)
                .stream()
                .collect(Collectors.toMap(Application::getId, a -> a, (a1, a2) -> a1));

        return reminders.stream()
                .map(r -> {
                    Application app = r.getApplicationId() != null ? appMap.get(r.getApplicationId()) : null;
                    return ReminderResponse.fromEntity(
                            r,
                            app != null ? app.getCompanyName() : null,
                            app != null ? app.getJobRole() : null
                    );
                })
                .collect(Collectors.toList());
    }
}
