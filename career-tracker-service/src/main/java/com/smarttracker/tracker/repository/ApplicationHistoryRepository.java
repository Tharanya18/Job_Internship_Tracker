package com.smarttracker.tracker.repository;

import com.smarttracker.tracker.model.ApplicationHistory;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ApplicationHistoryRepository extends MongoRepository<ApplicationHistory, String> {

    List<ApplicationHistory> findByApplicationIdAndUserIdOrderByChangedAtAsc(String applicationId, Long userId);

    List<ApplicationHistory> findByUserIdOrderByChangedAtDesc(Long userId);
}
