package com.smarttracker.tracker.health;

import com.smarttracker.tracker.model.GmailConnectionStatus;
import com.smarttracker.tracker.repository.GmailConnectionRepository;
import com.smarttracker.tracker.service.GmailOAuthService;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.actuate.health.Health;
import org.springframework.boot.actuate.health.HealthIndicator;
import org.springframework.stereotype.Component;

/**
 * Reports operational readiness for Gmail OAuth configuration and connection state counts
 * without exposing tokens, client secrets, or user emails.
 */
@Component("gmailIntegration")
@RequiredArgsConstructor
public class GmailIntegrationHealthIndicator implements HealthIndicator {

    private final GmailOAuthService gmailOAuthService;
    private final GmailConnectionRepository connectionRepository;

    @Override
    public Health health() {
        try {
            long connected = connectionRepository.countByStatus(GmailConnectionStatus.CONNECTED);
            long reauthRequired = connectionRepository.countByStatus(GmailConnectionStatus.REAUTH_REQUIRED);
            return Health.up()
                    .withDetail("oauthConfigured", gmailOAuthService.isConfigured())
                    .withDetail("connectedAccounts", connected)
                    .withDetail("reauthRequiredAccounts", reauthRequired)
                    .build();
        } catch (Exception ex) {
            return Health.down()
                    .withDetail("oauthConfigured", gmailOAuthService.isConfigured())
                    .withDetail("error", "Unable to query Gmail connection repository")
                    .build();
        }
    }
}
