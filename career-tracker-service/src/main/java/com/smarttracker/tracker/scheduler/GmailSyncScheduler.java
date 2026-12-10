package com.smarttracker.tracker.scheduler;

import com.smarttracker.tracker.model.GmailConnection;
import com.smarttracker.tracker.model.GmailConnectionStatus;
import com.smarttracker.tracker.repository.GmailConnectionRepository;
import com.smarttracker.tracker.service.GmailSyncService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Periodically synchronizes Gmail mailboxes for all connected users.
 * Prevents overlapping scheduler runs and isolates per-user failures cleanly.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class GmailSyncScheduler {

    private final GmailConnectionRepository connectionRepository;
    private final GmailSyncService gmailSyncService;
    private final AtomicBoolean syncCycleActive = new AtomicBoolean(false);

    @Scheduled(fixedDelayString = "${gmail.sync.interval-ms:300000}")
    public void syncAllConnectedUsers() {
        if (!syncCycleActive.compareAndSet(false, true)) {
            log.debug("Skipping scheduled Gmail sync cycle because a previous cycle is still active");
            return;
        }

        try {
            List<GmailConnection> activeConnections = connectionRepository.findByStatus(GmailConnectionStatus.CONNECTED);
            if (activeConnections.isEmpty()) {
                return;
            }

            log.debug("Running scheduled Gmail sync for {} connected user(s)", activeConnections.size());
            for (GmailConnection connection : activeConnections) {
                try {
                    gmailSyncService.syncForUser(connection.getUserId());
                } catch (Exception ex) {
                    log.warn("Scheduled Gmail sync skipped/failed for userId={}: {}",
                            connection.getUserId(), ex.getMessage());
                }
            }
        } finally {
            syncCycleActive.set(false);
        }
    }
}
