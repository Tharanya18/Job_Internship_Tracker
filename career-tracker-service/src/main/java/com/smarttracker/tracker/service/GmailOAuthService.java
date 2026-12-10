package com.smarttracker.tracker.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smarttracker.tracker.dto.GmailConnectionResponse;
import com.smarttracker.tracker.dto.GmailOAuthUrlResponse;
import com.smarttracker.tracker.exception.GmailIntegrationException;
import com.smarttracker.tracker.model.EmailReviewStatus;
import com.smarttracker.tracker.model.GmailConnection;
import com.smarttracker.tracker.model.GmailConnectionStatus;
import com.smarttracker.tracker.repository.DetectedEmailRepository;
import com.smarttracker.tracker.repository.GmailConnectionRepository;
import com.smarttracker.tracker.security.TokenCryptoService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

@Service
@Slf4j
public class GmailOAuthService {

    public static final String GMAIL_READONLY_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
    private static final String GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
    private static final String GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
    private static final String GOOGLE_REVOKE_URL = "https://oauth2.googleapis.com/revoke";
    private static final String GMAIL_PROFILE_URL = "https://gmail.googleapis.com/gmail/v1/users/me/profile";

    private final GmailConnectionRepository connectionRepository;
    private final DetectedEmailRepository detectedEmailRepository;
    private final TokenCryptoService tokenCryptoService;
    private final ObjectMapper objectMapper;
    private final RestTemplate restTemplate;

    private final String clientId;
    private final String clientSecret;
    private final String redirectUri;
    private final String frontendUrl;

    @Autowired
    public GmailOAuthService(
            GmailConnectionRepository connectionRepository,
            DetectedEmailRepository detectedEmailRepository,
            TokenCryptoService tokenCryptoService,
            ObjectMapper objectMapper,
            RestTemplateBuilder restTemplateBuilder,
            @Value("${gmail.oauth.client-id:}") String clientId,
            @Value("${gmail.oauth.client-secret:}") String clientSecret,
            @Value("${gmail.oauth.redirect-uri:http://localhost:8082/api/gmail/oauth/callback}") String redirectUri,
            @Value("${app.frontend-url:http://localhost:5173}") String frontendUrl
    ) {
        this(
                connectionRepository,
                detectedEmailRepository,
                tokenCryptoService,
                objectMapper,
                restTemplateBuilder
                        .setConnectTimeout(Duration.ofSeconds(10))
                        .setReadTimeout(Duration.ofSeconds(15))
                        .build(),
                clientId,
                clientSecret,
                redirectUri,
                frontendUrl
        );
    }

    public GmailOAuthService(
            GmailConnectionRepository connectionRepository,
            DetectedEmailRepository detectedEmailRepository,
            TokenCryptoService tokenCryptoService,
            ObjectMapper objectMapper,
            RestTemplate restTemplate,
            String clientId,
            String clientSecret,
            String redirectUri,
            String frontendUrl
    ) {
        this.connectionRepository = connectionRepository;
        this.detectedEmailRepository = detectedEmailRepository;
        this.tokenCryptoService = tokenCryptoService;
        this.objectMapper = objectMapper;
        this.restTemplate = restTemplate;
        this.clientId = clientId != null ? clientId.trim() : "";
        this.clientSecret = clientSecret != null ? clientSecret.trim() : "";
        this.redirectUri = redirectUri != null ? redirectUri.trim() : "";
        this.frontendUrl = frontendUrl != null ? frontendUrl.trim().replaceAll("/+$", "") : "http://localhost:5173";
    }

    public boolean isConfigured() {
        return !clientId.isBlank() && !clientSecret.isBlank() && !redirectUri.isBlank();
    }

    public GmailOAuthUrlResponse generateAuthorizationUrl(Long userId) {
        ensureConfigured();
        String state = tokenCryptoService.createSignedState(userId);
        String url = UriComponentsBuilder.fromHttpUrl(GOOGLE_AUTH_URL)
                .queryParam("client_id", clientId)
                .queryParam("redirect_uri", redirectUri)
                .queryParam("response_type", "code")
                .queryParam("scope", GMAIL_READONLY_SCOPE)
                .queryParam("access_type", "offline")
                .queryParam("prompt", "consent")
                .queryParam("include_granted_scopes", "true")
                .queryParam("state", state)
                .build()
                .encode()
                .toUriString();

        log.info("Generated Gmail OAuth consent URL for userId={}", userId);
        return GmailOAuthUrlResponse.builder().url(url).build();
    }

    public URI handleCallback(String code, String state, String oauthError) {
        if (oauthError != null && !oauthError.isBlank()) {
            log.warn("Gmail OAuth consent was denied or failed on provider callback: {}", oauthError);
            return buildFrontendRedirect("denied", "Google authorization was cancelled or denied.");
        }

        if (code == null || code.isBlank()) {
            return buildFrontendRedirect("error", "missing_code");
        }

        Long userId;
        try {
            userId = tokenCryptoService.consumeSignedState(state);
        } catch (IllegalArgumentException ex) {
            log.warn("Rejected Gmail OAuth callback with invalid/expired state: {}", ex.getMessage());
            return buildFrontendRedirect("error", "invalid_state");
        }

        try {
            ensureConfigured();
            JsonNode tokenJson = exchangeAuthorizationCode(code);
            String accessToken = tokenJson.path("access_token").asText("");
            if (accessToken.isBlank()) {
                return buildFrontendRedirect("error", "token_exchange_failed");
            }
            String refreshToken = tokenJson.path("refresh_token").asText("");
            long expiresIn = tokenJson.path("expires_in").asLong(3600L);
            String grantedScope = tokenJson.path("scope").asText(GMAIL_READONLY_SCOPE);

            if (!grantedScope.contains("gmail.readonly")) {
                log.warn("Gmail OAuth callback missing required readonly scope for userId={}", userId);
                return buildFrontendRedirect("error", "missing_scope");
            }

            String gmailAddress = fetchGmailAddress(accessToken);
            Instant now = Instant.now();

            Optional<GmailConnection> existingOpt = connectionRepository.findByUserId(userId);
            GmailConnection connection = existingOpt.orElseGet(() -> GmailConnection.builder()
                    .userId(userId)
                    .createdAt(now)
                    .build());

            String encryptedRefresh = !refreshToken.isBlank()
                    ? tokenCryptoService.encrypt(refreshToken)
                    : connection.getEncryptedRefreshToken();

            if (encryptedRefresh == null || encryptedRefresh.isBlank()) {
                log.warn("Google OAuth did not return a refresh token for userId={}", userId);
                return buildFrontendRedirect("error", "missing_refresh_token");
            }

            connection.setGmailAddress(gmailAddress);
            connection.setEncryptedAccessToken(tokenCryptoService.encrypt(accessToken));
            connection.setEncryptedRefreshToken(encryptedRefresh);
            connection.setTokenExpiresAt(now.plusSeconds(Math.max(expiresIn, 60L)));
            connection.setScope(grantedScope);
            connection.setStatus(GmailConnectionStatus.CONNECTED);
            connection.setStatusMessage(null);
            connection.setUpdatedAt(now);

            connectionRepository.save(connection);
            log.info("Connected Gmail account successfully for userId={}", userId);
            return buildFrontendRedirect("connected", null);
        } catch (GmailIntegrationException ex) {
            log.warn("Gmail OAuth callback error for userId={}: {}", userId, ex.getMessage());
            return buildFrontendRedirect("error", "oauth_failed");
        } catch (Exception ex) {
            log.error("Unexpected failure during Gmail OAuth callback for userId={}: {}", userId, ex.getMessage());
            return buildFrontendRedirect("error", "oauth_failed");
        }
    }

    public GmailConnectionResponse getConnectionStatus(Long userId) {
        long pendingCount = detectedEmailRepository.countByUserIdAndReviewStatus(userId, EmailReviewStatus.PENDING);
        Optional<GmailConnection> connOpt = connectionRepository.findByUserId(userId);

        if (connOpt.isEmpty()) {
            return GmailConnectionResponse.builder()
                    .configured(isConfigured())
                    .connected(false)
                    .status(GmailConnectionStatus.DISCONNECTED)
                    .pendingCount(pendingCount)
                    .build();
        }

        GmailConnection conn = connOpt.get();
        return GmailConnectionResponse.builder()
                .configured(isConfigured())
                .connected(conn.getStatus() == GmailConnectionStatus.CONNECTED)
                .status(conn.getStatus())
                .gmailAddress(conn.getGmailAddress())
                .lastSyncedAt(conn.getLastSyncedAt())
                .pendingCount(pendingCount)
                .statusMessage(conn.getStatusMessage())
                .build();
    }

    public String getValidAccessToken(Long userId) {
        GmailConnection connection = connectionRepository.findByUserId(userId)
                .orElseThrow(() -> new GmailIntegrationException(
                        HttpStatus.BAD_REQUEST,
                        "No Gmail account connected for this user."
                ));

        if (connection.getStatus() != GmailConnectionStatus.CONNECTED) {
            throw new GmailIntegrationException(
                    HttpStatus.UNAUTHORIZED,
                    connection.getStatusMessage() != null
                            ? connection.getStatusMessage()
                            : "Gmail authorization expired or was revoked. Please reconnect Gmail."
            );
        }

        Instant now = Instant.now();
        if (connection.getEncryptedAccessToken() != null
                && connection.getTokenExpiresAt() != null
                && connection.getTokenExpiresAt().isAfter(now.plusSeconds(60))) {
            return tokenCryptoService.decrypt(connection.getEncryptedAccessToken());
        }

        return refreshAccessToken(connection);
    }

    public void markReauthRequired(Long userId, String message) {
        connectionRepository.findByUserId(userId).ifPresent(conn -> {
            conn.setStatus(GmailConnectionStatus.REAUTH_REQUIRED);
            conn.setStatusMessage(message);
            conn.setEncryptedAccessToken(null);
            conn.setUpdatedAt(Instant.now());
            connectionRepository.save(conn);
        });
    }

    public GmailConnectionResponse disconnect(Long userId, boolean purgePending) {
        Optional<GmailConnection> connOpt = connectionRepository.findByUserId(userId);
        if (connOpt.isPresent()) {
            GmailConnection conn = connOpt.get();
            revokeTokensBestEffort(conn);
            connectionRepository.deleteByUserId(userId);
            log.info("Disconnected Gmail account for userId={}", userId);
        }

        if (purgePending) {
            detectedEmailRepository.deleteByUserIdAndReviewStatus(userId, EmailReviewStatus.PENDING);
        }

        long pendingCount = detectedEmailRepository.countByUserIdAndReviewStatus(userId, EmailReviewStatus.PENDING);
        return GmailConnectionResponse.builder()
                .configured(isConfigured())
                .connected(false)
                .status(GmailConnectionStatus.DISCONNECTED)
                .pendingCount(pendingCount)
                .statusMessage("Gmail disconnected successfully.")
                .build();
    }

    private String refreshAccessToken(GmailConnection connection) {
        ensureConfigured();
        String refreshToken = tokenCryptoService.decrypt(connection.getEncryptedRefreshToken());
        if (refreshToken == null || refreshToken.isBlank()) {
            markConnectionReauthRequired(
                    connection,
                    "Gmail refresh token is missing. Please reconnect Gmail."
            );
            throw new GmailIntegrationException(
                    HttpStatus.UNAUTHORIZED,
                    connection.getStatusMessage()
            );
        }

        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("client_id", clientId);
        form.add("client_secret", clientSecret);
        form.add("refresh_token", refreshToken);
        form.add("grant_type", "refresh_token");

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);

        try {
            ResponseEntity<String> response = restTemplate.exchange(
                    GOOGLE_TOKEN_URL,
                    HttpMethod.POST,
                    new HttpEntity<>(form, headers),
                    String.class
            );

            JsonNode body = objectMapper.readTree(response.getBody());
            String newAccessToken = body.path("access_token").asText("");
            long expiresIn = body.path("expires_in").asLong(3600L);
            if (newAccessToken.isBlank()) {
                throw new GmailIntegrationException(
                        HttpStatus.BAD_GATEWAY,
                        "Failed to refresh Gmail access token."
                );
            }

            Instant now = Instant.now();
            connection.setEncryptedAccessToken(tokenCryptoService.encrypt(newAccessToken));
            connection.setTokenExpiresAt(now.plusSeconds(Math.max(expiresIn, 60L)));
            connection.setStatus(GmailConnectionStatus.CONNECTED);
            connection.setStatusMessage(null);
            connection.setUpdatedAt(now);
            connectionRepository.save(connection);

            log.info("Refreshed Gmail access token for userId={}", connection.getUserId());
            return newAccessToken;
        } catch (HttpStatusCodeException ex) {
            if (ex.getStatusCode().value() == 429) {
                throw new GmailIntegrationException(
                        HttpStatus.TOO_MANY_REQUESTS,
                        "Google OAuth rate limit exceeded. Please try again shortly."
                );
            }
            String errBody = ex.getResponseBodyAsString();
            if (ex.getStatusCode().value() == 400 || ex.getStatusCode().value() == 401
                    || errBody.contains("invalid_grant")) {
                log.warn("Gmail refresh token expired or revoked for userId={}", connection.getUserId());
                markConnectionReauthRequired(
                        connection,
                        "Gmail authorization expired or was revoked (common after 7 days in Google Testing mode). Please reconnect Gmail."
                );
                throw new GmailIntegrationException(HttpStatus.UNAUTHORIZED, connection.getStatusMessage());
            }
            throw new GmailIntegrationException(
                    HttpStatus.BAD_GATEWAY,
                    "Unable to refresh Gmail access token right now."
            );
        } catch (GmailIntegrationException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new GmailIntegrationException(
                    HttpStatus.BAD_GATEWAY,
                    "Failed to communicate with Google OAuth service."
            );
        }
    }

    private void markConnectionReauthRequired(GmailConnection connection, String message) {
        connection.setStatus(GmailConnectionStatus.REAUTH_REQUIRED);
        connection.setStatusMessage(message);
        connection.setEncryptedAccessToken(null);
        connection.setUpdatedAt(Instant.now());
        connectionRepository.save(connection);
    }

    private JsonNode exchangeAuthorizationCode(String code) {
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("code", code);
        form.add("client_id", clientId);
        form.add("client_secret", clientSecret);
        form.add("redirect_uri", redirectUri);
        form.add("grant_type", "authorization_code");

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);

        try {
            ResponseEntity<String> response = restTemplate.exchange(
                    GOOGLE_TOKEN_URL,
                    HttpMethod.POST,
                    new HttpEntity<>(form, headers),
                    String.class
            );
            return objectMapper.readTree(response.getBody());
        } catch (HttpStatusCodeException ex) {
            if (ex.getStatusCode().value() == 429) {
                throw new GmailIntegrationException(HttpStatus.TOO_MANY_REQUESTS, "Google OAuth rate limit reached.");
            }
            throw new GmailIntegrationException(HttpStatus.BAD_REQUEST, "Google authorization code exchange failed.");
        } catch (Exception ex) {
            throw new GmailIntegrationException(HttpStatus.BAD_GATEWAY, "Failed to exchange Google authorization code.");
        }
    }

    private String fetchGmailAddress(String accessToken) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(accessToken);

        try {
            ResponseEntity<String> response = restTemplate.exchange(
                    GMAIL_PROFILE_URL,
                    HttpMethod.GET,
                    new HttpEntity<>(headers),
                    String.class
            );
            JsonNode profile = objectMapper.readTree(response.getBody());
            return profile.path("emailAddress").asText(null);
        } catch (Exception ex) {
            log.warn("Could not fetch Gmail profile emailAddress: {}", ex.getMessage());
            return null;
        }
    }

    private void revokeTokensBestEffort(GmailConnection conn) {
        String tokenToRevoke = null;
        try {
            if (conn.getEncryptedRefreshToken() != null) {
                tokenToRevoke = tokenCryptoService.decrypt(conn.getEncryptedRefreshToken());
            } else if (conn.getEncryptedAccessToken() != null) {
                tokenToRevoke = tokenCryptoService.decrypt(conn.getEncryptedAccessToken());
            }
        } catch (Exception ignored) {
            return;
        }

        if (tokenToRevoke == null || tokenToRevoke.isBlank()) {
            return;
        }

        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("token", tokenToRevoke);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);

        try {
            restTemplate.exchange(GOOGLE_REVOKE_URL, HttpMethod.POST, new HttpEntity<>(form, headers), String.class);
        } catch (RestClientException ex) {
            log.info("Best-effort Google token revocation completed with non-2xx for userId={}", conn.getUserId());
        }
    }

    private void ensureConfigured() {
        if (!isConfigured()) {
            throw new GmailIntegrationException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Gmail OAuth is not configured. Set GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET."
            );
        }
    }

    private URI buildFrontendRedirect(String oauthStatus, String reason) {
        UriComponentsBuilder builder = UriComponentsBuilder.fromHttpUrl(frontendUrl + "/gmail")
                .queryParam("oauth", oauthStatus);
        if (reason != null && !reason.isBlank()) {
            builder.queryParam("reason", reason);
        }
        return builder.build().encode().toUri();
    }
}
