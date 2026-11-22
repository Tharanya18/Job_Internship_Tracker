package com.smarttracker.tracker;

import com.smarttracker.tracker.security.JwtTokenProvider;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class JwtTokenProviderTest {

    private JwtTokenProvider tokenProvider;
    private static final String SECRET = "404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970";
    private SecretKey secretKey;

    @BeforeEach
    void setUp() {
        tokenProvider = new JwtTokenProvider(SECRET);
        secretKey = Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8));
    }

    private String createTestToken(Long userId, String email, long durationMs) {
        long now = System.currentTimeMillis();
        Map<String, Object> claims = new HashMap<>();
        claims.put("userId", userId);

        return Jwts.builder()
                .claims(claims)
                .subject(email)
                .issuedAt(new Date(now))
                .expiration(new Date(now + durationMs))
                .signWith(secretKey)
                .compact();
    }

    @Test
    @DisplayName("Valid token extracts correct userId and email claims")
    void testValidTokenClaimsExtraction() {
        String token = createTestToken(501L, "tracker.student@test.com", 3600000);

        assertTrue(tokenProvider.validateToken(token));
        assertEquals(501L, tokenProvider.extractUserId(token));
        assertEquals("tracker.student@test.com", tokenProvider.extractEmail(token));
    }

    @Test
    @DisplayName("Expired token fails validation")
    void testExpiredTokenValidation() {
        String expiredToken = createTestToken(501L, "tracker.student@test.com", -5000);

        assertFalse(tokenProvider.validateToken(expiredToken));
    }

    @Test
    @DisplayName("Tampered signature fails validation")
    void testTamperedSignature() {
        String token = createTestToken(501L, "tracker.student@test.com", 3600000);
        String tampered = token.substring(0, token.length() - 6) + "xyz123";

        assertFalse(tokenProvider.validateToken(tampered));
    }
}
