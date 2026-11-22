package com.smarttracker.tracker.repository;

import com.smarttracker.tracker.model.Reminder;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

@Repository
public interface ReminderRepository extends MongoRepository<Reminder, String> {

    Optional<Reminder> findByIdAndUserId(String id, Long userId);

    List<Reminder> findByUserIdOrderByReminderDateAsc(Long userId);

    List<Reminder> findByUserIdAndCompletedOrderByReminderDateAsc(Long userId, boolean completed);

    List<Reminder> findByUserIdAndCompletedFalseOrderByReminderDateAsc(Long userId);

    List<Reminder> findByApplicationIdAndUserId(String applicationId, Long userId);

    boolean existsByIdAndUserId(String id, Long userId);

    void deleteByIdAndUserId(String id, Long userId);

    List<Reminder> findByCompletedFalseAndNotifiedFalseAndReminderDateLessThanEqual(Instant now);
}
