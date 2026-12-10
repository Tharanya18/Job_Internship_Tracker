package com.smarttracker.tracker.security;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Provides AES-256-GCM encryption for stored Gmail OAuth tokens and
 * HMAC-SHA256 signing/verification for short-lived OAuth state parameters.
 */
@Service
public class TokenCryptoService {

    private static final String AES_GCM_TRANSFORMATION = "AES/GCM/NoPadding";
    private static final int GCM_IV_LENGTH = 12;
    private static final int GCM_TAG_LENGTH_BITS = 128;
    private static final long STATE_TTL_SECONDS = 600L;

    private final SecretKey aesKey;
    private final SecretKey stateSigningKey;
    private final SecureRandom secureRandom = new SecureRandom();
    private final ConcurrentHashMap<String, Long> consumedStateNonces = new ConcurrentHashMap<>();

    public TokenCryptoService(
            @Value("${gmail.crypto.key:}") String configuredCryptoKey,
            @Value("${jwt.secret:404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970}") String jwtSecret
    ) {
        this(configuredCryptoKey, jwtSecret, false);
    }

    @Autowired
    public TokenCryptoService(
            @Value("${gmail.crypto.key:}") String configuredCryptoKey,
            @Value("${jwt.secret:404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970}") String jwtSecret,
            @Value("${gmail.crypto.require-dedicated-key:false}") boolean requireDedicatedKey
    ) {
        byte[] keyBytes;
        if (configuredCryptoKey != null && !configuredCryptoKey.isBlank()) {
            byte[] decoded;
            try {
                decoded = Base64.getDecoder().decode(configuredCryptoKey.trim());
            } catch (IllegalArgumentException ex) {
                throw new IllegalArgumentException("GMAIL_TOKEN_ENCRYPTION_KEY must be valid Base64", ex);
            }
            if (decoded.length != 32) {
                throw new IllegalArgumentException("GMAIL_TOKEN_ENCRYPTION_KEY must decode to exactly 32 bytes (256-bit AES)");
            }
            keyBytes = decoded;
        } else {
            if (requireDedicatedKey) {
                throw new IllegalStateException(
                        "GMAIL_TOKEN_ENCRYPTION_KEY is required when gmail.crypto.require-dedicated-key is enabled."
                );
            }
            keyBytes = sha256(jwtSecret.getBytes(StandardCharsets.UTF_8));
        }
        this.aesKey = new SecretKeySpec(keyBytes, "AES");
        this.stateSigningKey = new SecretKeySpec(sha256(("oauth-state:" + jwtSecret).getBytes(StandardCharsets.UTF_8)), "HmacSHA256");
    }

    public String encrypt(String plaintext) {
        if (plaintext == null) {
            return null;
        }
        try {
            byte[] iv = new byte[GCM_IV_LENGTH];
            secureRandom.nextBytes(iv);

            Cipher cipher = Cipher.getInstance(AES_GCM_TRANSFORMATION);
            cipher.init(Cipher.ENCRYPT_MODE, aesKey, new GCMParameterSpec(GCM_TAG_LENGTH_BITS, iv));
            byte[] cipherBytes = cipher.doFinal(plaintext.getBytes(StandardCharsets.UTF_8));

            return Base64.getEncoder().encodeToString(iv) + ":" + Base64.getEncoder().encodeToString(cipherBytes);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Failed to encrypt OAuth token", e);
        }
    }

    public String decrypt(String encryptedValue) {
        if (encryptedValue == null || encryptedValue.isBlank()) {
            return null;
        }
        try {
            String[] parts = encryptedValue.split(":", 2);
            if (parts.length != 2) {
                throw new IllegalArgumentException("Malformed encrypted token payload");
            }
            byte[] iv = Base64.getDecoder().decode(parts[0]);
            byte[] cipherBytes = Base64.getDecoder().decode(parts[1]);

            Cipher cipher = Cipher.getInstance(AES_GCM_TRANSFORMATION);
            cipher.init(Cipher.DECRYPT_MODE, aesKey, new GCMParameterSpec(GCM_TAG_LENGTH_BITS, iv));
            byte[] plainBytes = cipher.doFinal(cipherBytes);

            return new String(plainBytes, StandardCharsets.UTF_8);
        } catch (GeneralSecurityException | IllegalArgumentException e) {
            throw new IllegalStateException("Failed to decrypt OAuth token", e);
        }
    }

    public String createSignedState(Long userId) {
        if (userId == null) {
            throw new IllegalArgumentException("userId is required to create OAuth state");
        }
        long issuedAt = Instant.now().getEpochSecond();
        String nonce = UUID.randomUUID().toString().replace("-", "");
        String payload = userId + ":" + issuedAt + ":" + nonce;
        String encodedPayload = Base64.getUrlEncoder().withoutPadding()
                .encodeToString(payload.getBytes(StandardCharsets.UTF_8));
        String signature = hmacSha256(encodedPayload);
        return encodedPayload + "." + signature;
    }

    public Long verifySignedState(String state) {
        if (state == null || state.isBlank()) {
            throw new IllegalArgumentException("Missing OAuth state parameter");
        }
        String[] parts = state.split("\\.", 2);
        if (parts.length != 2) {
            throw new IllegalArgumentException("Malformed OAuth state parameter");
        }
        String encodedPayload = parts[0];
        String expectedSig = hmacSha256(encodedPayload);
        if (!MessageDigest.isEqual(
                expectedSig.getBytes(StandardCharsets.UTF_8),
                parts[1].getBytes(StandardCharsets.UTF_8))) {
            throw new IllegalArgumentException("Invalid OAuth state signature");
        }

        String decodedPayload = new String(Base64.getUrlDecoder().decode(encodedPayload), StandardCharsets.UTF_8);
        String[] fields = decodedPayload.split(":", 3);
        if (fields.length != 3) {
            throw new IllegalArgumentException("Invalid OAuth state payload");
        }
        long userId = Long.parseLong(fields[0]);
        long issuedAt = Long.parseLong(fields[1]);
        long nowEpoch = Instant.now().getEpochSecond();
        long ageSeconds = nowEpoch - issuedAt;
        if (ageSeconds < -30 || ageSeconds > STATE_TTL_SECONDS) {
            throw new IllegalArgumentException("Expired OAuth state parameter");
        }
        return userId;
    }

    /**
     * Verifies OAuth state and enforces single-use nonce consumption to block replay attacks.
     */
    public Long consumeSignedState(String state) {
        Long userId = verifySignedState(state);
        String encodedPayload = state.split("\\.", 2)[0];
        String decodedPayload = new String(Base64.getUrlDecoder().decode(encodedPayload), StandardCharsets.UTF_8);
        String nonce = decodedPayload.split(":", 3)[2];

        long nowEpoch = Instant.now().getEpochSecond();
        consumedStateNonces.entrySet().removeIf(entry -> entry.getValue() < nowEpoch);
        Long existing = consumedStateNonces.putIfAbsent(nonce, nowEpoch + STATE_TTL_SECONDS);
        if (existing != null) {
            throw new IllegalArgumentException("OAuth state parameter has already been consumed");
        }
        return userId;
    }

    private String hmacSha256(String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(stateSigningKey);
            byte[] sigBytes = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(sigBytes);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Failed to sign OAuth state", e);
        }
    }

    private static byte[] sha256(byte[] input) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(input);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
