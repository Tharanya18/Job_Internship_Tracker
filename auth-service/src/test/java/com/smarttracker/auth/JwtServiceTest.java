package com.smarttracker.auth;

import com.smarttracker.auth.entity.User;
import com.smarttracker.auth.security.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.Date;
import java.util.HashMap;

import static org.junit.jupiter.api.Assertions.*;

class JwtServiceTest {

    private JwtService jwtService;
    private static final String SECRET = "404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970";
    private static final long EXPIRATION_MS = 3600000; // 1 hour

    @BeforeEach
    void setUp() {
        jwtService = new JwtService(SECRET, EXPIRATION_MS);
    }

    @Test
    @DisplayName("Generate token with valid claims and verify userId and subject extraction")
    void testGenerateAndValidateToken() {
        User user = User.builder()
                .id(101L)
                .name("Test Student")
                .email("student@university.edu")
                .createdAt(Instant.now())
                .build();

        String token = jwtService.generateToken(user);
        assertNotNull(token);
        assertTrue(jwtService.validateToken(token));

        assertEquals("student@university.edu", jwtService.extractEmail(token));
        assertEquals(101L, jwtService.extractUserId(token));

        Date expiration = jwtService.extractExpiration(token);
        assertTrue(expiration.after(new Date()));
    }

    @Test
    @DisplayName("Tampered token fails validation")
    void testTamperedTokenFails() {
        User user = User.builder()
                .id(101L)
                .name("Test Student")
                .email("student@university.edu")
                .build();

        String token = jwtService.generateToken(user);
        String tamperedToken = token.substring(0, token.length() - 5) + "abcde";

        assertFalse(jwtService.validateToken(tamperedToken));
    }

    @Test
    @DisplayName("Expired token fails validation")
    void testExpiredTokenFails() {
        // Generate token with negative expiration (already expired)
        String expiredToken = jwtService.generateToken(new HashMap<>(), "expired@test.com", -1000);

        assertNotNull(expiredToken);
        assertFalse(jwtService.validateToken(expiredToken));
    }

    @Test
    @DisplayName("Secret key shorter than 256 bits throws IllegalArgumentException")
    void testShortSecretKeyThrowsException() {
        assertThrows(IllegalArgumentException.class, () -> new JwtService("too_short_key", 3600000));
    }
}
