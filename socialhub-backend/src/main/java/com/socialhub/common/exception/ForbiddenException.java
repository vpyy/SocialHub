package com.socialhub.common.exception;

import org.springframework.http.HttpStatus;

/**
 * Exception thrown when a user attempts an action they are not authorised to perform.
 * Maps to HTTP 403 Forbidden.
 */
public class ForbiddenException extends ApiException {
    public ForbiddenException(String message) {
        super(message, "FORBIDDEN", HttpStatus.FORBIDDEN.value());
    }
}
