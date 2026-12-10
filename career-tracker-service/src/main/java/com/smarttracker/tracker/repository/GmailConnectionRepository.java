package com.smarttracker.tracker.repository;

import com.smarttracker.tracker.model.GmailConnection;
import com.smarttracker.tracker.model.GmailConnectionStatus;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface GmailConnectionRepository extends MongoRepository<GmailConnection, String> {

    Optional<GmailConnection> findByUserId(Long userId);

    void deleteByUserId(Long userId);

    List<GmailConnection> findByStatus(GmailConnectionStatus status);

    long countByStatus(GmailConnectionStatus status);
}
