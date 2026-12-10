package com.smarttracker.tracker.model;

public enum EmailEventType {
    APPLICATION_CONFIRMATION(ApplicationStatus.APPLIED),
    ASSESSMENT(ApplicationStatus.ONLINE_ASSESSMENT),
    INTERVIEW(ApplicationStatus.INTERVIEW),
    OFFER(ApplicationStatus.OFFER),
    REJECTION(ApplicationStatus.REJECTED);

    private final ApplicationStatus targetStatus;

    EmailEventType(ApplicationStatus targetStatus) {
        this.targetStatus = targetStatus;
    }

    public ApplicationStatus toApplicationStatus() {
        return targetStatus;
    }
}
