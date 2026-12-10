package com.smarttracker.tracker;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smarttracker.tracker.dto.GmailConnectionResponse;
import com.smarttracker.tracker.exception.GmailIntegrationException;
import com.smarttracker.tracker.model.EmailReviewStatus;
import com.smarttracker.tracker.model.GmailConnection;
import com.smarttracker.tracker.model.GmailConnectionStatus;
import com.smarttracker.tracker.repository.DetectedEmailRepository;
import com.smarttracker.tracker.repository.GmailConnectionRepository;
import com.smarttracker.tracker.security.TokenCryptoService;
import com.smarttracker.tracker.service.GmailOAuthService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestTemplate;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

@ExtendWith(MockitoExtension.class)
class GmailOAuthServiceTest {

    @Mock
    private GmailConnectionRepository connectionRepository;

    @Mock
    private DetectedEmailRepository detectedEmailRepository;

    private TokenCryptoService tokenCryptoService;
    private RestTemplate restTemplate;
    private MockRestServiceServer mockServer;
    private GmailOAuthService oauthService;

    private static final String TEST_JWT_SECRET = "404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970";

    @BeforeEach
    void setUp() {
        tokenCryptoService = new TokenCryptoService("", TEST_JWT_SECRET);
        restTemplate = new RestTemplate();
        mockServer = MockRestServiceServer.createServer(restTemplate);
        oauthService = new GmailOAuthService(
                connectionRepository,
                detectedEmailRepository,
                tokenCryptoService,
                new ObjectMapper(),
                restTemplate,
                "test-client-id",
                "test-client-secret",
                "http://localhost:8082/api/gmail/oauth/callback",
                "http://localhost:5173"
        );
    }

    @Test
    @DisplayName("Authorization URL uses minimum gmail.readonly scope and signed user state")
    void testGenerateAuthorizationUrl() {
        var res = oauthService.generateAuthorizationUrl(77L);

        assertTrue(res.getUrl().contains("https://accounts.google.com/o/oauth2/v2/auth"));
        assertTrue(res.getUrl().contains("scope=https://www.googleapis.com/auth/gmail.readonly"));
        assertTrue(res.getUrl().contains("access_type=offline"));
        assertTrue(res.getUrl().contains("prompt=consent"));

        String stateParam = res.getUrl().split("state=")[1].split("&")[0];
        String decodedState = URLDecoder.decode(stateParam, StandardCharsets.UTF_8);
        assertEquals(77L, tokenCryptoService.verifySignedState(decodedState));
    }

    @Test
    @DisplayName("Missing OAuth client credentials returns 503 SERVICE_UNAVAILABLE cleanly")
    void testUnconfiguredThrowsServiceUnavailable() {
        GmailOAuthService unconfigured = new GmailOAuthService(
                connectionRepository,
                detectedEmailRepository,
                tokenCryptoService,
                new ObjectMapper(),
                restTemplate,
                "",
                "",
                "http://localhost:8082/api/gmail/oauth/callback",
                "http://localhost:5173"
        );

        GmailIntegrationException ex = assertThrows(
                GmailIntegrationException.class,
                () -> unconfigured.generateAuthorizationUrl(2L)
        );
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, ex.getStatus());
    }

    @Test
    @DisplayName("OAuth callback exchanges code, encrypts tokens at rest, and redirects cleanly")
    void testCallbackSavesEncryptedTokens() {
        String state = tokenCryptoService.createSignedState(2L);

        mockServer.expect(requestTo("https://oauth2.googleapis.com/token"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess(
                        "{\"access_token\":\"plain-access\",\"refresh_token\":\"plain-refresh\",\"expires_in\":3600,\"scope\":\"https://www.googleapis.com/auth/gmail.readonly\"}",
                        MediaType.APPLICATION_JSON
                ));

        mockServer.expect(requestTo("https://gmail.googleapis.com/gmail/v1/users/me/profile"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess(
                        "{\"emailAddress\":\"student@gmail.com\"}",
                        MediaType.APPLICATION_JSON
                ));

        when(connectionRepository.findByUserId(2L)).thenReturn(Optional.empty());
        when(connectionRepository.save(any(GmailConnection.class))).thenAnswer(inv -> inv.getArgument(0));

        URI redirect = oauthService.handleCallback("auth-code-123", state, null);

        assertEquals("http://localhost:5173/gmail?oauth=connected", redirect.toString());

        ArgumentCaptor<GmailConnection> captor = ArgumentCaptor.forClass(GmailConnection.class);
        verify(connectionRepository).save(captor.capture());

        GmailConnection saved = captor.getValue();
        assertEquals(2L, saved.getUserId());
        assertEquals("student@gmail.com", saved.getGmailAddress());
        assertEquals(GmailConnectionStatus.CONNECTED, saved.getStatus());
        assertNotEquals("plain-access", saved.getEncryptedAccessToken());
        assertNotEquals("plain-refresh", saved.getEncryptedRefreshToken());
        assertEquals("plain-access", tokenCryptoService.decrypt(saved.getEncryptedAccessToken()));
        assertEquals("plain-refresh", tokenCryptoService.decrypt(saved.getEncryptedRefreshToken()));
        mockServer.verify();
    }

    @Test
    @DisplayName("OAuth callback rejects invalid state without contacting Google")
    void testCallbackRejectsInvalidState() {
        URI redirect = oauthService.handleCallback("code", "tampered.state", null);
        assertEquals("http://localhost:5173/gmail?oauth=error&reason=invalid_state", redirect.toString());
        verify(connectionRepository, never()).save(any());
    }

    @Test
    @DisplayName("Testing-mode invalid_grant on refresh marks connection REAUTH_REQUIRED cleanly")
    void testRefreshInvalidGrantMarksReauthRequired() {
        GmailConnection expiredConn = GmailConnection.builder()
                .id("conn-1")
                .userId(2L)
                .gmailAddress("student@gmail.com")
                .encryptedAccessToken(tokenCryptoService.encrypt("old-access"))
                .encryptedRefreshToken(tokenCryptoService.encrypt("expired-refresh"))
                .tokenExpiresAt(Instant.now().minusSeconds(120))
                .status(GmailConnectionStatus.CONNECTED)
                .build();

        when(connectionRepository.findByUserId(2L)).thenReturn(Optional.of(expiredConn));
        when(connectionRepository.save(any(GmailConnection.class))).thenAnswer(inv -> inv.getArgument(0));

        mockServer.expect(requestTo("https://oauth2.googleapis.com/token"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withBadRequest().body("{\"error\":\"invalid_grant\"}").contentType(MediaType.APPLICATION_JSON));

        GmailIntegrationException ex = assertThrows(
                GmailIntegrationException.class,
                () -> oauthService.getValidAccessToken(2L)
        );
        assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatus());
        assertEquals(GmailConnectionStatus.REAUTH_REQUIRED, expiredConn.getStatus());
        assertNull(expiredConn.getEncryptedAccessToken());
        assertTrue(expiredConn.getStatusMessage().contains("reconnect"));
        mockServer.verify();
    }

    @Test
    @DisplayName("Disconnect revokes token, deletes connection, and clears pending emails for that user only")
    void testDisconnectRevokesAndCleansPending() {
        GmailConnection conn = GmailConnection.builder()
                .id("conn-1")
                .userId(2L)
                .encryptedRefreshToken(tokenCryptoService.encrypt("refresh-xyz"))
                .status(GmailConnectionStatus.CONNECTED)
                .build();

        when(connectionRepository.findByUserId(2L)).thenReturn(Optional.of(conn));
        when(detectedEmailRepository.countByUserIdAndReviewStatus(2L, EmailReviewStatus.PENDING)).thenReturn(0L);

        mockServer.expect(requestTo("https://oauth2.googleapis.com/revoke"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess("", MediaType.APPLICATION_JSON));

        GmailConnectionResponse res = oauthService.disconnect(2L, true);

        assertFalse(res.isConnected());
        assertEquals(GmailConnectionStatus.DISCONNECTED, res.getStatus());
        verify(connectionRepository).deleteByUserId(2L);
        verify(detectedEmailRepository).deleteByUserIdAndReviewStatus(2L, EmailReviewStatus.PENDING);
        mockServer.verify();
    }
}
