package com.smarttracker.tracker.repository;

import com.smarttracker.tracker.model.Application;
import com.smarttracker.tracker.model.ApplicationStatus;
import com.smarttracker.tracker.model.JobType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ApplicationRepository extends MongoRepository<Application, String> {

    Optional<Application> findByIdAndUserId(String id, Long userId);

    List<Application> findByUserIdOrderByUpdatedAtDesc(Long userId);

    Page<Application> findByUserId(Long userId, Pageable pageable);

    boolean existsByIdAndUserId(String id, Long userId);

    void deleteByIdAndUserId(String id, Long userId);

    long countByUserId(Long userId);

    long countByUserIdAndStatus(Long userId, ApplicationStatus status);

    long countByUserIdAndStatusIn(Long userId, List<ApplicationStatus> statuses);

    @Query("{ 'userId': ?0, " +
           "?#{ [1] == null ? { $where: 'true' } : { 'status': [1] } }, " +
           "?#{ [2] == null ? { $where: 'true' } : { 'jobType': [2] } } }")
    List<Application> findByFilters(Long userId, ApplicationStatus status, JobType jobType);
}
