package com.smarttracker.tracker.exception;

import lombok.Getter;
import org.springframework.http.HttpStatus;

@Getter
public class GmailIntegrationException extends RuntimeException {

    private final HttpStatus status;

    public GmailIntegrationException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }
}
