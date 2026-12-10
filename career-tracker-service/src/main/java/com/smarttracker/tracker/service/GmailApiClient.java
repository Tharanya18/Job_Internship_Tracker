package com.smarttracker.tracker.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smarttracker.tracker.exception.GmailIntegrationException;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.function.LongConsumer;
import java.util.regex.Pattern;

/**
 * HTTP client for Gmail API v1 using minimal read-only endpoints.
 * Never logs access tokens or raw email content.
 */
@Service
@Slf4j
public class GmailApiClient {

    private static final String GMAIL_API_BASE = "https://gmail.googleapis.com/gmail/v1/users/me";
    private static final int MAX_BODY_TEXT_LENGTH = 3500;
    private static final int DEFAULT_MAX_RETRIES = 2;
    private static final long DEFAULT_INITIAL_BACKOFF_MS = 500L;
    private static final long MAX_BACKOFF_MS = 5000L;
    private static final Pattern SCRIPT_OR_STYLE = Pattern.compile("(?is)<(script|style|head)[^>]*>.*?</\\1>");
    private static final Pattern BLOCK_TAGS = Pattern.compile("(?i)</?(p|div|br|tr|li|h[1-6])[^>]*>");
    private static final Pattern ANY_TAG = Pattern.compile("<[^>]+>");

    private final ObjectMapper objectMapper;
    private final RestTemplate restTemplate;
    private final int maxRetries;
    private final long initialBackoffMs;
    private final LongConsumer backoffSleeper;

    @Autowired
    public GmailApiClient(ObjectMapper objectMapper, RestTemplateBuilder restTemplateBuilder) {
        this(
                objectMapper,
                restTemplateBuilder
                        .setConnectTimeout(Duration.ofSeconds(10))
                        .setReadTimeout(Duration.ofSeconds(15))
                        .build()
        );
    }

    public GmailApiClient(ObjectMapper objectMapper, RestTemplate restTemplate) {
        this(objectMapper, restTemplate, DEFAULT_MAX_RETRIES, DEFAULT_INITIAL_BACKOFF_MS, GmailApiClient::sleepQuietly);
    }

    public GmailApiClient(
            ObjectMapper objectMapper,
            RestTemplate restTemplate,
            int maxRetries,
            long initialBackoffMs,
            LongConsumer backoffSleeper
    ) {
        this.objectMapper = objectMapper;
        this.restTemplate = restTemplate;
        this.maxRetries = Math.max(0, maxRetries);
        this.initialBackoffMs = Math.max(0L, initialBackoffMs);
        this.backoffSleeper = backoffSleeper != null ? backoffSleeper : GmailApiClient::sleepQuietly;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class GmailMessageBatch {
        @Builder.Default
        private List<String> messageIds = new ArrayList<>();
        private String latestHistoryId;
        private boolean historyExpired;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class GmailMessagePayload {
        private String messageId;
        private String threadId;
        private String historyId;
        private String fromEmail;
        private String subject;
        private Instant receivedAt;
        private String snippet;
        private String bodyText;
        private boolean bulkOrPromotionalHeader;
    }

    public GmailMessageBatch listRecentMessageIds(String accessToken, String query, int maxResults) {
        URI uri = UriComponentsBuilder.fromHttpUrl(GMAIL_API_BASE + "/messages")
                .queryParam("q", query)
                .queryParam("maxResults", maxResults)
                .build()
                .encode()
                .toUri();

        JsonNode root = executeGet(accessToken, uri);
        List<String> ids = new ArrayList<>();
        if (root.path("messages").isArray()) {
            for (JsonNode msg : root.path("messages")) {
                String id = msg.path("id").asText("");
                if (!id.isBlank()) {
                    ids.add(id);
                }
            }
        }
        String latestHistoryId = fetchProfileHistoryIdBestEffort(accessToken);
        return GmailMessageBatch.builder()
                .messageIds(ids)
                .latestHistoryId(latestHistoryId)
                .historyExpired(false)
                .build();
    }

    public GmailMessageBatch listAddedMessageIds(String accessToken, String startHistoryId, int maxMessages) {
        Set<String> uniqueIds = new LinkedHashSet<>();
        String latestHistoryId = startHistoryId;
        String pageToken = null;

        do {
            UriComponentsBuilder builder = UriComponentsBuilder.fromHttpUrl(GMAIL_API_BASE + "/history")
                    .queryParam("startHistoryId", startHistoryId)
                    .queryParam("historyTypes", "messageAdded")
                    .queryParam("maxResults", 100);
            if (pageToken != null && !pageToken.isBlank()) {
                builder.queryParam("pageToken", pageToken);
            }

            JsonNode root;
            try {
                root = executeGet(accessToken, builder.build().encode().toUri());
            } catch (GmailIntegrationException ex) {
                if (ex.getStatus() == HttpStatus.NOT_FOUND) {
                    return GmailMessageBatch.builder()
                            .messageIds(Collections.emptyList())
                            .historyExpired(true)
                            .build();
                }
                throw ex;
            }

            if (root.path("historyId").isTextual() && !root.path("historyId").asText().isBlank()) {
                latestHistoryId = root.path("historyId").asText();
            }

            if (root.path("history").isArray()) {
                for (JsonNode record : root.path("history")) {
                    if (record.path("messagesAdded").isArray()) {
                        for (JsonNode added : record.path("messagesAdded")) {
                            String msgId = added.path("message").path("id").asText("");
                            if (!msgId.isBlank() && uniqueIds.size() < maxMessages) {
                                uniqueIds.add(msgId);
                            }
                        }
                    }
                }
            }

            pageToken = root.path("nextPageToken").asText(null);
        } while (pageToken != null && !pageToken.isBlank() && uniqueIds.size() < maxMessages);

        return GmailMessageBatch.builder()
                .messageIds(new ArrayList<>(uniqueIds))
                .latestHistoryId(latestHistoryId)
                .historyExpired(false)
                .build();
    }

    public GmailMessagePayload fetchMessage(String accessToken, String messageId) {
        URI uri = UriComponentsBuilder.fromHttpUrl(GMAIL_API_BASE + "/messages/{id}")
                .queryParam("format", "full")
                .buildAndExpand(messageId)
                .encode()
                .toUri();

        JsonNode root = executeGet(accessToken, uri);
        JsonNode payload = root.path("payload");

        String from = "";
        String subject = "";
        boolean promotionalHeader = false;
        boolean hasListUnsubscribe = false;

        if (payload.path("headers").isArray()) {
            for (JsonNode header : payload.path("headers")) {
                String name = header.path("name").asText("").toLowerCase();
                String value = header.path("value").asText("");
                switch (name) {
                    case "from" -> from = value;
                    case "subject" -> subject = value;
                    case "list-unsubscribe" -> hasListUnsubscribe = true;
                    case "precedence" -> {
                        if (value.equalsIgnoreCase("bulk") || value.equalsIgnoreCase("list")) {
                            promotionalHeader = true;
                        }
                    }
                    default -> {
                    }
                }
            }
        }

        // Check Gmail category/folder labels if present (exclude promos, drafts, and outbound-only sent mail)
        boolean isInbox = false;
        boolean isSent = false;
        if (root.path("labelIds").isArray()) {
            for (JsonNode label : root.path("labelIds")) {
                String labelName = label.asText("");
                if ("INBOX".equalsIgnoreCase(labelName)) {
                    isInbox = true;
                } else if ("SENT".equalsIgnoreCase(labelName)) {
                    isSent = true;
                } else if ("CATEGORY_PROMOTIONS".equalsIgnoreCase(labelName)
                        || "CATEGORY_SOCIAL".equalsIgnoreCase(labelName)
                        || "SPAM".equalsIgnoreCase(labelName)
                        || "TRASH".equalsIgnoreCase(labelName)
                        || "DRAFT".equalsIgnoreCase(labelName)) {
                    promotionalHeader = true;
                }
            }
        }
        if (isSent && !isInbox) {
            promotionalHeader = true;
        }

        long internalDateMs = root.path("internalDate").asLong(0L);
        Instant receivedAt = internalDateMs > 0 ? Instant.ofEpochMilli(internalDateMs) : Instant.now();

        String rawSnippet = root.path("snippet").asText("");
        String extractedBody = extractReadableText(payload).replaceAll("[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F\\x7F]", "");
        if (extractedBody.isBlank()) {
            extractedBody = rawSnippet.replaceAll("[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F\\x7F]", "");
        }
        if (extractedBody.length() > MAX_BODY_TEXT_LENGTH) {
            extractedBody = extractedBody.substring(0, MAX_BODY_TEXT_LENGTH);
        }

        String safeSnippet = rawSnippet.isBlank() ? extractedBody : rawSnippet;
        safeSnippet = safeSnippet.replaceAll("[\\x00-\\x1F\\x7F]", " ").replaceAll("\\s+", " ").trim();
        if (safeSnippet.length() > 240) {
            safeSnippet = safeSnippet.substring(0, 240);
        }

        return GmailMessagePayload.builder()
                .messageId(root.path("id").asText(messageId))
                .threadId(root.path("threadId").asText(null))
                .historyId(root.path("historyId").asText(null))
                .fromEmail(from)
                .subject(subject)
                .receivedAt(receivedAt)
                .snippet(safeSnippet)
                .bodyText(extractedBody)
                .bulkOrPromotionalHeader(promotionalHeader || (hasListUnsubscribe && looksLikeNewsletterSubject(subject)))
                .build();
    }

    public String extractReadableText(JsonNode payload) {
        if (payload == null || payload.isMissingNode()) {
            return "";
        }
        StringBuilder plainText = new StringBuilder();
        StringBuilder htmlText = new StringBuilder();
        collectMimeParts(payload, plainText, htmlText);

        String chosen = plainText.length() > 0 ? plainText.toString() : stripHtmlToText(htmlText.toString());
        return chosen.replaceAll("\\r\\n", "\n")
                .replaceAll("[ \\t]+", " ")
                .replaceAll("\\n{3,}", "\n\n")
                .trim();
    }

    public String stripHtmlToText(String html) {
        if (html == null || html.isBlank()) {
            return "";
        }
        String noScripts = SCRIPT_OR_STYLE.matcher(html).replaceAll(" ");
        String withNewlines = BLOCK_TAGS.matcher(noScripts).replaceAll("\n");
        String noTags = ANY_TAG.matcher(withNewlines).replaceAll(" ");
        return noTags
                .replace("&nbsp;", " ")
                .replace("&amp;", "&")
                .replace("&lt;", "<")
                .replace("&gt;", ">")
                .replace("&quot;", "\"")
                .replace("&#39;", "'")
                .replace("&apos;", "'");
    }

    private void collectMimeParts(JsonNode node, StringBuilder plainText, StringBuilder htmlText) {
        if (node == null || node.isMissingNode()) {
            return;
        }
        String mimeType = node.path("mimeType").asText("").toLowerCase();
        String encodedData = node.path("body").path("data").asText("");

        if (!encodedData.isBlank()) {
            String decoded = decodeBase64Url(encodedData);
            if (mimeType.startsWith("text/plain") && plainText.length() < MAX_BODY_TEXT_LENGTH) {
                if (plainText.length() > 0) plainText.append("\n");
                plainText.append(decoded);
            } else if (mimeType.startsWith("text/html") && htmlText.length() < MAX_BODY_TEXT_LENGTH * 4) {
                if (htmlText.length() > 0) htmlText.append("\n");
                htmlText.append(decoded);
            }
        }

        if (node.path("parts").isArray()) {
            for (JsonNode child : node.path("parts")) {
                if (plainText.length() >= MAX_BODY_TEXT_LENGTH) {
                    break;
                }
                collectMimeParts(child, plainText, htmlText);
            }
        }
    }

    private String decodeBase64Url(String encoded) {
        try {
            byte[] decoded = Base64.getUrlDecoder().decode(encoded.replaceAll("\\s", ""));
            return new String(decoded, StandardCharsets.UTF_8);
        } catch (IllegalArgumentException ex) {
            return "";
        }
    }

    private boolean looksLikeNewsletterSubject(String subject) {
        if (subject == null) return false;
        String lower = subject.toLowerCase();
        return lower.contains("job alert")
                || lower.contains("jobs for you")
                || lower.contains("recommended jobs")
                || lower.contains("digest")
                || lower.contains("newsletter");
    }

    private String fetchProfileHistoryIdBestEffort(String accessToken) {
        try {
            JsonNode profile = executeGet(accessToken, URI.create(GMAIL_API_BASE + "/profile"));
            String historyId = profile.path("historyId").asText("");
            return historyId.isBlank() ? null : historyId;
        } catch (Exception ex) {
            log.debug("Could not fetch profile historyId: {}", ex.getMessage());
            return null;
        }
    }

    private JsonNode executeGet(String accessToken, URI uri) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(accessToken);
        HttpEntity<Void> entity = new HttpEntity<>(headers);

        for (int attempt = 0; attempt <= maxRetries; attempt++) {
            try {
                ResponseEntity<String> response = restTemplate.exchange(
                        uri,
                        HttpMethod.GET,
                        entity,
                        String.class
                );
                return objectMapper.readTree(response.getBody());
            } catch (HttpStatusCodeException ex) {
                int code = ex.getStatusCode().value();
                String errBody = ex.getResponseBodyAsString();
                boolean rateLimit403 = code == 403
                        && (errBody.contains("rateLimitExceeded") || errBody.contains("userRateLimitExceeded"));
                boolean retryable = code == 429 || rateLimit403 || code >= 500;

                if (retryable && attempt < maxRetries) {
                    long delayMs = computeBackoffMs(attempt, ex.getResponseHeaders());
                    log.warn("Transient Gmail API error (HTTP {}) on attempt {}/{}; retrying in {}ms",
                            code, attempt + 1, maxRetries + 1, delayMs);
                    backoffSleeper.accept(delayMs);
                    if (Thread.currentThread().isInterrupted()) {
                        throw mapHttpException(code, errBody);
                    }
                    continue;
                }
                throw mapHttpException(code, errBody);
            } catch (ResourceAccessException ex) {
                if (attempt < maxRetries) {
                    long delayMs = computeBackoffMs(attempt, null);
                    log.warn("Transient Gmail API network error on attempt {}/{}; retrying in {}ms: {}",
                            attempt + 1, maxRetries + 1, delayMs, ex.getMessage());
                    backoffSleeper.accept(delayMs);
                    if (Thread.currentThread().isInterrupted()) {
                        throw new GmailIntegrationException(
                                HttpStatus.BAD_GATEWAY,
                                "Failed to communicate with Gmail API."
                        );
                    }
                    continue;
                }
                throw new GmailIntegrationException(
                        HttpStatus.BAD_GATEWAY,
                        "Failed to communicate with Gmail API."
                );
            } catch (GmailIntegrationException ex) {
                throw ex;
            } catch (Exception ex) {
                throw new GmailIntegrationException(
                        HttpStatus.BAD_GATEWAY,
                        "Failed to communicate with Gmail API."
                );
            }
        }

        throw new GmailIntegrationException(HttpStatus.BAD_GATEWAY, "Failed to communicate with Gmail API.");
    }

    private GmailIntegrationException mapHttpException(int code, String errBody) {
        if (code == 401) {
            return new GmailIntegrationException(
                    HttpStatus.UNAUTHORIZED,
                    "Gmail access token expired or revoked. Please reconnect Gmail."
            );
        }
        if (code == 403) {
            if (errBody != null && (errBody.contains("rateLimitExceeded") || errBody.contains("userRateLimitExceeded"))) {
                return new GmailIntegrationException(
                        HttpStatus.TOO_MANY_REQUESTS,
                        "Gmail API rate limit reached. Please retry shortly."
                );
            }
            return new GmailIntegrationException(
                    HttpStatus.UNAUTHORIZED,
                    "Gmail permission denied or revoked. Please reconnect Gmail."
            );
        }
        if (code == 404) {
            return new GmailIntegrationException(HttpStatus.NOT_FOUND, "Gmail resource or historyId not found.");
        }
        if (code == 429) {
            return new GmailIntegrationException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Gmail API rate limit exceeded. Please try again shortly."
            );
        }
        return new GmailIntegrationException(
                HttpStatus.BAD_GATEWAY,
                "Gmail API returned HTTP " + code
        );
    }

    private long computeBackoffMs(int attempt, HttpHeaders responseHeaders) {
        if (responseHeaders != null) {
            String retryAfter = responseHeaders.getFirst(HttpHeaders.RETRY_AFTER);
            if (retryAfter != null && !retryAfter.isBlank()) {
                try {
                    long seconds = Long.parseLong(retryAfter.trim());
                    if (seconds > 0) {
                        return Math.min(seconds * 1000L, MAX_BACKOFF_MS);
                    }
                } catch (NumberFormatException ignored) {
                    // Fall back to exponential backoff when Retry-After is an HTTP-date or unparseable
                }
            }
        }
        long exponential = initialBackoffMs * (1L << Math.min(attempt, 4));
        return Math.min(exponential, MAX_BACKOFF_MS);
    }

    private static void sleepQuietly(long millis) {
        if (millis <= 0) {
            return;
        }
        try {
            Thread.sleep(millis);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
        }
    }
}
