package com.smarttracker.tracker;

import com.smarttracker.tracker.security.TokenCryptoService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.util.Base64;

import static org.junit.jupiter.api.Assertions.*;

class TokenCryptoServiceTest {

    private static final String VALID_BASE64_KEY = Base64.getEncoder()
            .encodeToString("0123456789abcdef0123456789abcdef".getBytes(StandardCharsets.UTF_8));
    private static final String TEST_JWT_SECRET = "404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970";

    @Test
    @DisplayName("AES-256-GCM encrypts with unique IV and round-trips cleanly")
    void testEncryptAndDecryptRoundTrip() {
        TokenCryptoService crypto = new TokenCryptoService(VALID_BASE64_KEY, TEST_JWT_SECRET);

        String secretToken = "ya29.a0AfH6SMC_sample_oauth_refresh_token";
        String enc1 = crypto.encrypt(secretToken);
        String enc2 = crypto.encrypt(secretToken);

        assertNotNull(enc1);
        assertNotEquals(secretToken, enc1);
        assertNotEquals(enc1, enc2, "Random IV should produce distinct ciphertexts");
        assertEquals(secretToken, crypto.decrypt(enc1));
        assertEquals(secretToken, crypto.decrypt(enc2));
    }

    @Test
    @DisplayName("Tampered encrypted token fails integrity verification")
    void testTamperedCiphertextRejected() {
        TokenCryptoService crypto = new TokenCryptoService(VALID_BASE64_KEY, TEST_JWT_SECRET);

        String encrypted = crypto.encrypt("sensitive-refresh-token");
        String tampered = encrypted.substring(0, encrypted.length() - 2) + "AA";

        assertThrows(IllegalStateException.class, () -> crypto.decrypt(tampered));
    }

    @Test
    @DisplayName("Signed OAuth state preserves userId and rejects tampering")
    void testSignedStateCreateAndVerify() {
        TokenCryptoService crypto = new TokenCryptoService("", TEST_JWT_SECRET);

        String state = crypto.createSignedState(42L);
        assertEquals(42L, crypto.verifySignedState(state));

        String tamperedState = state + "x";
        assertThrows(IllegalArgumentException.class, () -> crypto.verifySignedState(tamperedState));
        assertThrows(IllegalArgumentException.class, () -> crypto.verifySignedState(""));

        // Single-use nonce enforcement against replay
        assertEquals(42L, crypto.consumeSignedState(state));
        assertThrows(IllegalArgumentException.class, () -> crypto.consumeSignedState(state));
    }

    @Test
    @DisplayName("Invalid non-32-byte GMAIL_TOKEN_ENCRYPTION_KEY fails fast at startup")
    void testInvalidKeyLengthRejected() {
        String shortKey = Base64.getEncoder().encodeToString("too-short".getBytes(StandardCharsets.UTF_8));
        assertThrows(IllegalArgumentException.class, () -> new TokenCryptoService(shortKey, TEST_JWT_SECRET));
    }

    @Test
    @DisplayName("Production mode rejects blank GMAIL_TOKEN_ENCRYPTION_KEY instead of falling back to JWT secret")
    void testRequireDedicatedKeyInProduction() {
        assertThrows(IllegalStateException.class, () -> new TokenCryptoService("", TEST_JWT_SECRET, true));
        assertDoesNotThrow(() -> new TokenCryptoService(VALID_BASE64_KEY, TEST_JWT_SECRET, true));
    }
}
