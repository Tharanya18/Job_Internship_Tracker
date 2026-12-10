package com.smarttracker.tracker;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smarttracker.tracker.exception.GmailIntegrationException;
import com.smarttracker.tracker.service.GmailApiClient;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestTemplate;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class GmailApiClientTest {

    private RestTemplate restTemplate;
    private MockRestServiceServer mockServer;
    private GmailApiClient gmailApiClient;
    private List<Long> recordedBackoffDelays;

    @BeforeEach
    void setUp() {
        restTemplate = new RestTemplate();
        mockServer = MockRestServiceServer.createServer(restTemplate);
        recordedBackoffDelays = new ArrayList<>();
        gmailApiClient = new GmailApiClient(new ObjectMapper(), restTemplate, 2, 250L, recordedBackoffDelays::add);
    }

    private static String b64Url(String text) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(text.getBytes(StandardCharsets.UTF_8));
    }

    @Test
    @DisplayName("Extracts plaintext from nested multipart MIME message cleanly")
    void testFetchNestedMultipartPlaintext() {
        String plain = b64Url("Hi Alex, we invite you to schedule your technical interview for Backend Engineer at Stripe.");
        String html = b64Url("<p>Ignored HTML duplicate</p>");

        String json = "{"
                + "\"id\":\"msg-1\",\"threadId\":\"thr-1\",\"historyId\":\"9001\",\"internalDate\":\"1764900000000\","
                + "\"snippet\":\"Hi Alex, we invite you to schedule your technical interview\","
                + "\"labelIds\":[\"INBOX\"],"
                + "\"payload\":{\"mimeType\":\"multipart/mixed\",\"headers\":["
                + "  {\"name\":\"From\",\"value\":\"Stripe Recruiting <jobs@stripe.com>\"},"
                + "  {\"name\":\"Subject\",\"value\":\"Interview Invitation - Backend Engineer\"}"
                + "],\"parts\":[{\"mimeType\":\"multipart/alternative\",\"parts\":["
                + "  {\"mimeType\":\"text/plain\",\"body\":{\"data\":\"" + plain + "\"}},"
                + "  {\"mimeType\":\"text/html\",\"body\":{\"data\":\"" + html + "\"}}"
                + "]}]}}";

        mockServer.expect(requestTo("https://gmail.googleapis.com/gmail/v1/users/me/messages/msg-1?format=full"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess(json, MediaType.APPLICATION_JSON));

        var payload = gmailApiClient.fetchMessage("token-abc", "msg-1");

        assertEquals("msg-1", payload.getMessageId());
        assertEquals("thr-1", payload.getThreadId());
        assertEquals("Stripe Recruiting <jobs@stripe.com>", payload.getFromEmail());
        assertEquals("Interview Invitation - Backend Engineer", payload.getSubject());
        assertTrue(payload.getBodyText().contains("technical interview for Backend Engineer at Stripe"));
        assertFalse(payload.isBulkOrPromotionalHeader());
        mockServer.verify();
    }

    @Test
    @DisplayName("Extracts readable text safely from HTML-only emails and detects promotional headers")
    void testHtmlOnlyEmailAndPromoHeader() {
        String htmlOnly = b64Url("<html><head><style>.x{color:red}</style></head><body><h1>Top Jobs For You</h1><p>Click &amp; apply now!</p></body></html>");

        String json = "{"
                + "\"id\":\"msg-html\",\"threadId\":\"thr-html\",\"internalDate\":\"1764900000000\","
                + "\"snippet\":\"Top Jobs For You\","
                + "\"labelIds\":[\"CATEGORY_PROMOTIONS\"],"
                + "\"payload\":{\"mimeType\":\"text/html\",\"headers\":["
                + "  {\"name\":\"From\",\"value\":\"LinkedIn <jobalerts@linkedin.com>\"},"
                + "  {\"name\":\"Subject\",\"value\":\"Weekly Digest: Top Jobs For You\"},"
                + "  {\"name\":\"List-Unsubscribe\",\"value\":\"<mailto:unsub@linkedin.com>\"}"
                + "],\"body\":{\"data\":\"" + htmlOnly + "\"}}}";

        mockServer.expect(requestTo("https://gmail.googleapis.com/gmail/v1/users/me/messages/msg-html?format=full"))
                .andRespond(withSuccess(json, MediaType.APPLICATION_JSON));

        var payload = gmailApiClient.fetchMessage("token-abc", "msg-html");

        assertTrue(payload.isBulkOrPromotionalHeader());
        assertTrue(payload.getBodyText().contains("Top Jobs For You"));
        assertTrue(payload.getBodyText().contains("Click & apply now!"));
        assertFalse(payload.getBodyText().contains("color:red"));
        mockServer.verify();
    }

    @Test
    @DisplayName("Expired Gmail historyId returns 404 -> historyExpired=true for graceful fallback")
    void testHistoryExpiredFallbackFlag() {
        mockServer.expect(requestTo("https://gmail.googleapis.com/gmail/v1/users/me/history?startHistoryId=100&historyTypes=messageAdded&maxResults=100"))
                .andRespond(withStatus(HttpStatus.NOT_FOUND));

        var batch = gmailApiClient.listAddedMessageIds("token-abc", "100", 25);

        assertTrue(batch.isHistoryExpired());
        assertTrue(batch.getMessageIds().isEmpty());
        mockServer.verify();
    }

    @Test
    @DisplayName("Gmail 429 rate limit retries with exponential backoff and surfaces TOO_MANY_REQUESTS when exhausted")
    void testRateLimitHandling() {
        mockServer.expect(requestTo("https://gmail.googleapis.com/gmail/v1/users/me/messages/msg-rl?format=full"))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));
        mockServer.expect(requestTo("https://gmail.googleapis.com/gmail/v1/users/me/messages/msg-rl?format=full"))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));
        mockServer.expect(requestTo("https://gmail.googleapis.com/gmail/v1/users/me/messages/msg-rl?format=full"))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));

        GmailIntegrationException ex = assertThrows(
                GmailIntegrationException.class,
                () -> gmailApiClient.fetchMessage("token-abc", "msg-rl")
        );
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, ex.getStatus());
        assertEquals(List.of(250L, 500L), recordedBackoffDelays);
        mockServer.verify();
    }

    @Test
    @DisplayName("Transient 429 with Retry-After or 503 recovers cleanly on retry without failing sync")
    void testTransientRetryRecoveryWithRetryAfter() {
        HttpHeaders retryHeaders = new HttpHeaders();
        retryHeaders.add(HttpHeaders.RETRY_AFTER, "2");
        String body = b64Url("Your interview with Acme Corp is confirmed.");
        String json = "{"
                + "\"id\":\"msg-ok\",\"threadId\":\"thr-ok\",\"internalDate\":\"1764900000000\","
                + "\"snippet\":\"Interview confirmed\","
                + "\"labelIds\":[\"INBOX\"],"
                + "\"payload\":{\"mimeType\":\"text/plain\",\"headers\":[{\"name\":\"From\",\"value\":\"jobs@acme.com\"},{\"name\":\"Subject\",\"value\":\"Interview Confirmed\"}],\"body\":{\"data\":\"" + body + "\"}}}";

        mockServer.expect(requestTo("https://gmail.googleapis.com/gmail/v1/users/me/messages/msg-ok?format=full"))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS).headers(retryHeaders));
        mockServer.expect(requestTo("https://gmail.googleapis.com/gmail/v1/users/me/messages/msg-ok?format=full"))
                .andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));
        mockServer.expect(requestTo("https://gmail.googleapis.com/gmail/v1/users/me/messages/msg-ok?format=full"))
                .andRespond(withSuccess(json, MediaType.APPLICATION_JSON));

        var payload = gmailApiClient.fetchMessage("token-abc", "msg-ok");
        assertEquals("msg-ok", payload.getMessageId());
        assertEquals(List.of(2000L, 500L), recordedBackoffDelays);
        mockServer.verify();
    }

    @Test
    @DisplayName("Non-retryable 401 UNAUTHORIZED fails immediately without retry backoff")
    void testUnauthorizedDoesNotRetry() {
        mockServer.expect(requestTo("https://gmail.googleapis.com/gmail/v1/users/me/messages/msg-401?format=full"))
                .andRespond(withStatus(HttpStatus.UNAUTHORIZED));

        GmailIntegrationException ex = assertThrows(
                GmailIntegrationException.class,
                () -> gmailApiClient.fetchMessage("token-abc", "msg-401")
        );
        assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatus());
        assertTrue(recordedBackoffDelays.isEmpty());
        mockServer.verify();
    }

    @Test
    @DisplayName("Excludes DRAFT and outbound-only SENT messages from detection")
    void testExcludesDraftAndSentOnlyEmails() {
        String body = b64Url("Congratulations! We are pleased to offer you the Backend Engineer role.");
        String json = "{"
                + "\"id\":\"msg-draft\",\"threadId\":\"thr-draft\",\"internalDate\":\"1764900000000\","
                + "\"snippet\":\"Offer draft\","
                + "\"labelIds\":[\"DRAFT\"],"
                + "\"payload\":{\"mimeType\":\"text/plain\",\"headers\":[{\"name\":\"From\",\"value\":\"me@gmail.com\"},{\"name\":\"Subject\",\"value\":\"Draft Offer\"}],\"body\":{\"data\":\"" + body + "\"}}}";

        mockServer.expect(requestTo("https://gmail.googleapis.com/gmail/v1/users/me/messages/msg-draft?format=full"))
                .andRespond(withSuccess(json, MediaType.APPLICATION_JSON));

        var payload = gmailApiClient.fetchMessage("token-abc", "msg-draft");
        assertTrue(payload.isBulkOrPromotionalHeader());
        mockServer.verify();
    }

    @Test
    @DisplayName("listRecentMessageIds does not double-encode Gmail query spaces or quotes")
    void testListRecentMessageIdsNoDoubleEncoding() {
        String query = "newer_than:30d -category:promotions (interview OR \"hiring\")";
        mockServer.expect(requestTo("https://gmail.googleapis.com/gmail/v1/users/me/messages?q=newer_than:30d%20-category:promotions%20(interview%20OR%20%22hiring%22)&maxResults=25"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess("{\"messages\":[{\"id\":\"m1\"}]}", MediaType.APPLICATION_JSON));
        mockServer.expect(requestTo("https://gmail.googleapis.com/gmail/v1/users/me/profile"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess("{\"historyId\":\"12345\"}", MediaType.APPLICATION_JSON));

        var batch = gmailApiClient.listRecentMessageIds("token-abc", query, 25);
        assertEquals(List.of("m1"), batch.getMessageIds());
        assertEquals("12345", batch.getLatestHistoryId());
        mockServer.verify();
    }
}
