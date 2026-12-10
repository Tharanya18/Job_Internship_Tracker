package com.smarttracker.tracker.repository;

import com.smarttracker.tracker.model.DetectedEmail;
import com.smarttracker.tracker.model.EmailReviewStatus;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DetectedEmailRepository extends MongoRepository<DetectedEmail, String> {

    boolean existsByUserIdAndGmailMessageId(Long userId, String gmailMessageId);

    Optional<DetectedEmail> findByIdAndUserId(String id, Long userId);

    List<DetectedEmail> findByUserIdAndReviewStatusOrderByEmailDateDesc(Long userId, EmailReviewStatus reviewStatus);

    List<DetectedEmail> findByUserIdOrderByEmailDateDesc(Long userId);

    List<DetectedEmail> findByUserIdAndLinkedApplicationIdOrderByEmailDateDesc(Long userId, String linkedApplicationId);

    List<DetectedEmail> findByUserIdAndLinkedApplicationIdAndReviewStatusOrderByEmailDateAsc(
            Long userId,
            String linkedApplicationId,
            EmailReviewStatus reviewStatus
    );

    Optional<DetectedEmail> findFirstByUserIdAndGmailThreadIdAndLinkedApplicationIdIsNotNull(Long userId, String gmailThreadId);

    long countByUserIdAndReviewStatus(Long userId, EmailReviewStatus reviewStatus);

    void deleteByUserIdAndReviewStatus(Long userId, EmailReviewStatus reviewStatus);

    void deleteByUserId(Long userId);
}
