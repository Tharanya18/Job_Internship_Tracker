package com.smarttracker.tracker.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smarttracker.tracker.dto.EmailExtractionResult;
import com.smarttracker.tracker.dto.FollowUpRequest;
import com.smarttracker.tracker.dto.FollowUpResponse;
import com.smarttracker.tracker.dto.JobParseResponse;
import com.smarttracker.tracker.exception.ResourceNotFoundException;
import com.smarttracker.tracker.model.Application;
import com.smarttracker.tracker.model.EmailEventType;
import com.smarttracker.tracker.model.JobType;
import com.smarttracker.tracker.repository.ApplicationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class GeminiService {

    @Value("${gemini.api.key:}")
    private String apiKey;

    @Value("${gemini.api.url:https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent}")
    private String apiUrl;

    private final HeuristicJobParser heuristicJobParser;
    private final ApplicationRepository applicationRepository;
    private final ObjectMapper objectMapper;
    private RestTemplate restTemplate = new RestTemplateBuilder()
            .setConnectTimeout(Duration.ofSeconds(5))
            .setReadTimeout(Duration.ofSeconds(10))
            .build();

    public void setRestTemplateForTest(RestTemplate restTemplate) {
        this.restTemplate = restTemplate;
    }

    /**
     * Parses unstructured job postings into structured entities (REQ-7, REQ-8, REQ-9).
     */
    public JobParseResponse parseJobDescription(String text) {
        if (text == null || text.isBlank()) {
            return JobParseResponse.builder()
                    .fallback(true)
                    .message("No job description provided.")
                    .build();
        }

        // If no API key is provided, use smart heuristic fallback immediately
        if (apiKey == null || apiKey.isBlank()) {
            log.info("No Gemini API key configured. Executing offline heuristic parser (REQ-9).");
            return heuristicJobParser.parse(text);
        }

        try {
            String prompt = "You are an expert AI recruiting assistant for students. Extract job application information " +
                    "from the provided text into valid JSON with this exact schema:\n" +
                    "{\n" +
                    "  \"companyName\": \"Company Name (string or null)\",\n" +
                    "  \"jobRole\": \"Role or Job Title (string or null)\",\n" +
                    "  \"jobType\": \"INTERNSHIP\" | \"FULL_TIME\" | \"PART_TIME\" | null,\n" +
                    "  \"location\": \"Location (string or null)\",\n" +
                    "  \"skills\": [\"skill1\", \"skill2\"],\n" +
                    "  \"deadline\": \"YYYY-MM-DD (or null)\",\n" +
                    "  \"summaryNotes\": \"Key requirements summary (string or null)\"\n" +
                    "}\n\n" +
                    "Input Job Posting:\n" + text;

            Map<String, Object> requestPayload = Map.of(
                    "contents", List.of(
                            Map.of("parts", List.of(Map.of("text", prompt)))
                    ),
                    "generationConfig", Map.of(
                            "response_mime_type", "application/json",
                            "temperature", 0.1
                    )
            );

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            HttpEntity<Map<String, Object>> entity = new HttpEntity<>(requestPayload, headers);

            String requestUrl = apiUrl + (apiUrl.contains("?") ? "&" : "?") + "key=" + apiKey;

            log.info("Calling Gemini API for job description extraction...");
            ResponseEntity<String> response = restTemplate.exchange(requestUrl, HttpMethod.POST, entity, String.class);

            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                JsonNode root = objectMapper.readTree(response.getBody());
                JsonNode candidateText = root.path("candidates").get(0).path("content").path("parts").get(0).path("text");

                if (!candidateText.isMissingNode()) {
                    String jsonContent = candidateText.asText();
                    JsonNode parsed = objectMapper.readTree(jsonContent);

                    String company = parsed.path("companyName").isTextual() ? parsed.path("companyName").asText() : null;
                    String role = parsed.path("jobRole").isTextual() ? parsed.path("jobRole").asText() : null;
                    String location = parsed.path("location").isTextual() ? parsed.path("location").asText() : null;
                    String summary = parsed.path("summaryNotes").isTextual() ? parsed.path("summaryNotes").asText() : null;

                    JobType jobType = null;
                    if (parsed.path("jobType").isTextual()) {
                        try {
                            jobType = JobType.valueOf(parsed.path("jobType").asText().toUpperCase());
                        } catch (IllegalArgumentException ignored) {
                        }
                    }

                    List<String> skills = new ArrayList<>();
                    if (parsed.path("skills").isArray()) {
                        for (JsonNode s : parsed.path("skills")) {
                            skills.add(s.asText());
                        }
                    }

                    LocalDate deadline = null;
                    if (parsed.path("deadline").isTextual()) {
                        try {
                            deadline = LocalDate.parse(parsed.path("deadline").asText());
                        } catch (Exception ignored) {
                        }
                    }

                    log.info("Gemini successfully extracted job: {} at {}", role, company);
                    return JobParseResponse.builder()
                            .companyName(company)
                            .jobRole(role)
                            .jobType(jobType != null ? jobType : JobType.FULL_TIME)
                            .location(location)
                            .skills(skills)
                            .deadline(deadline)
                            .summaryNotes(summary)
                            .fallback(false)
                            .message("Successfully extracted via Gemini AI.")
                            .build();
                }
            }
        } catch (Exception e) {
            log.warn("Gemini API call failed ({}: {}). Falling back to heuristic parser (REQ-9).",
                    e.getClass().getSimpleName(), sanitizeErrorMessage(e.getMessage()));
        }

        // Graceful degradation fallback on any error
        return heuristicJobParser.parse(text);
    }

    /**
     * Generates tailored recruiter follow-up email drafts.
     */
    public FollowUpResponse generateFollowUpEmail(Long userId, FollowUpRequest request) {
        Application app = applicationRepository.findByIdAndUserId(request.getApplicationId(), userId)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found with id: " + request.getApplicationId()));

        String tone = request.getTone() != null ? request.getTone().toUpperCase() : "FORMAL";
        String company = app.getCompanyName();
        String role = app.getJobRole();
        String status = app.getStatus().name().replace('_', ' ');

        // Try Gemini if configured
        if (apiKey != null && !apiKey.isBlank()) {
            try {
                String prompt = String.format(
                        "Draft a professional follow-up email from a job applicant to a recruiter for the %s position at %s. " +
                        "Current status is %s. Tone should be %s. %s " +
                        "Return a valid JSON object with keys 'subject' and 'body'.",
                        role, company, status, tone,
                        request.getContextNotes() != null ? "Context: " + request.getContextNotes() : ""
                );

                Map<String, Object> requestPayload = Map.of(
                        "contents", List.of(Map.of("parts", List.of(Map.of("text", prompt)))),
                        "generationConfig", Map.of("response_mime_type", "application/json", "temperature", 0.7)
                );

                HttpHeaders headers = new HttpHeaders();
                headers.setContentType(MediaType.APPLICATION_JSON);
                HttpEntity<Map<String, Object>> entity = new HttpEntity<>(requestPayload, headers);

                String requestUrl = apiUrl + (apiUrl.contains("?") ? "&" : "?") + "key=" + apiKey;
                ResponseEntity<String> response = restTemplate.exchange(requestUrl, HttpMethod.POST, entity, String.class);

                if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                    JsonNode root = objectMapper.readTree(response.getBody());
                    JsonNode candidateText = root.path("candidates").get(0).path("content").path("parts").get(0).path("text");
                    if (!candidateText.isMissingNode()) {
                        JsonNode parsed = objectMapper.readTree(candidateText.asText());
                        String subject = parsed.path("subject").asText();
                        String body = parsed.path("body").asText();
                        return FollowUpResponse.builder()
                                .subject(subject)
                                .body(body)
                                .fallback(false)
                                .build();
                    }
                }
            } catch (Exception e) {
                log.warn("Gemini follow-up generation failed: {}. Generating template fallback.",
                        sanitizeErrorMessage(e.getMessage()));
            }
        }

        // High quality offline template generator
        String subject = String.format("Following Up: %s Application - %s", role, company);
        String body;

        if ("ENTHUSIASTIC".equals(tone)) {
            body = String.format(
                    "Dear Recruiting Team,\n\n" +
                    "I hope you are having a wonderful week! I am writing to reiterate my sincere excitement about the %s role at %s. " +
                    "Having reviewed the team's ongoing initiatives, I am very eager to contribute my technical skills and enthusiasm to your team.\n\n" +
                    "I wanted to kindly check in on the status of my application (Current status: %s). %s\n\n" +
                    "Thank you so much for your time, consideration, and guidance throughout the process!\n\n" +
                    "Best regards,\n[Your Name]\n[Your Phone]\n[Your LinkedIn/Portfolio]",
                    role, company, status,
                    request.getContextNotes() != null ? "\n\nAdditional Note: " + request.getContextNotes() : ""
            );
        } else if ("CASUAL".equals(tone)) {
            body = String.format(
                    "Hi %s Team,\n\n" +
                    "Hope you're doing well! Just wanted to quickly follow up regarding my application for the %s position. " +
                    "I'm very excited about the opportunity to join the team.\n\n" +
                    "Could you let me know if there are any updates or additional materials you need from my end? (Status: %s)%s\n\n" +
                    "Thanks again for your time!\n\n" +
                    "Best,\n[Your Name]",
                    company, role, status,
                    request.getContextNotes() != null ? "\n\n" + request.getContextNotes() : ""
            );
        } else {
            // FORMAL default
            body = String.format(
                    "Dear Hiring Team at %s,\n\n" +
                    "I hope this message finds you well. I am following up on my application for the %s position. " +
                    "I remain keenly interested in this opportunity and believe my skill set aligns well with the team's objectives.\n\n" +
                    "Could you kindly provide an update regarding the timeline for the next steps in the review process? %s\n\n" +
                    "Please let me know if you require any additional information or documentation from my side. " +
                    "Thank you for your time and consideration.\n\n" +
                    "Sincerely,\n[Your Name]\n[Your Contact Information]",
                    company, role,
                    request.getContextNotes() != null ? "\n\n" + request.getContextNotes() : ""
            );
        }

        return FollowUpResponse.builder()
                .subject(subject)
                .body(body)
                .fallback(true)
                .build();
    }

    /**
     * Classifies an email and extracts structured job-application details via Gemini AI,
     * falling back to heuristic parsing whenever Gemini is unconfigured or fails.
     */
    public EmailExtractionResult extractJobEmailEvent(
            String fromEmail,
            String subject,
            String bodyText,
            Instant receivedAt
    ) {
        String safeBody = bodyText != null ? bodyText : "";
        if (safeBody.length() > 3500) {
            safeBody = safeBody.substring(0, 3500);
        }

        if (apiKey == null || apiKey.isBlank()) {
            log.info("No Gemini API key configured. Using heuristic fallback for email classification.");
            return heuristicJobParser.parseJobEmail(fromEmail, subject, safeBody, receivedAt);
        }

        try {
            String fallbackEmailDate = (receivedAt != null
                    ? LocalDate.ofInstant(receivedAt, ZoneOffset.UTC)
                    : LocalDate.now(ZoneOffset.UTC)).toString();

            String prompt = "You classify candidate job-application emails into structured JSON.\n" +
                    "Return valid JSON matching this exact schema:\n" +
                    "{\n" +
                    "  \"isJobRelated\": boolean,\n" +
                    "  \"confidence\": number (0.0 to 1.0),\n" +
                    "  \"eventType\": \"APPLICATION_CONFIRMATION\" | \"ASSESSMENT\" | \"INTERVIEW\" | \"OFFER\" | \"REJECTION\" | null,\n" +
                    "  \"companyName\": string or null,\n" +
                    "  \"jobRole\": string or null,\n" +
                    "  \"emailDate\": \"YYYY-MM-DD\",\n" +
                    "  \"deadline\": \"YYYY-MM-DD\" or null,\n" +
                    "  \"summaryNotes\": string (max 200 chars, factual summary, no raw PII)\n" +
                    "}\n\n" +
                    "Rules:\n" +
                    "- Set isJobRelated=false for promotional emails, marketing newsletters, job recommendation digests/alerts, account verification codes, or unrelated emails.\n" +
                    "- Only classify transactional emails directly tied to an application submitted by or sent to the candidate.\n\n" +
                    "From: " + (fromEmail != null ? fromEmail : "") + "\n" +
                    "Date: " + fallbackEmailDate + "\n" +
                    "Subject: " + (subject != null ? subject : "") + "\n" +
                    "Excerpt:\n" + safeBody;

            Map<String, Object> requestPayload = Map.of(
                    "contents", List.of(Map.of("parts", List.of(Map.of("text", prompt)))),
                    "generationConfig", Map.of("response_mime_type", "application/json", "temperature", 0.1)
            );

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            HttpEntity<Map<String, Object>> entity = new HttpEntity<>(requestPayload, headers);

            String requestUrl = apiUrl + (apiUrl.contains("?") ? "&" : "?") + "key=" + apiKey;
            ResponseEntity<String> response = restTemplate.exchange(requestUrl, HttpMethod.POST, entity, String.class);

            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                JsonNode root = objectMapper.readTree(response.getBody());
                JsonNode candidateText = root.path("candidates").path(0).path("content").path("parts").path(0).path("text");
                if (!candidateText.isMissingNode() && candidateText.isTextual()) {
                    JsonNode parsed = objectMapper.readTree(candidateText.asText());

                    boolean isJobRelated = parsed.path("isJobRelated").asBoolean(false);
                    double confidence = parsed.path("confidence").asDouble(0.0);

                    EmailEventType eventType = null;
                    if (parsed.path("eventType").isTextual()) {
                        try {
                            eventType = EmailEventType.valueOf(parsed.path("eventType").asText().trim().toUpperCase());
                        } catch (IllegalArgumentException ignored) {
                        }
                    }

                    LocalDate emailDate = LocalDate.parse(fallbackEmailDate);
                    if (parsed.path("emailDate").isTextual()) {
                        try {
                            emailDate = LocalDate.parse(parsed.path("emailDate").asText().trim());
                        } catch (Exception ignored) {
                        }
                    }

                    LocalDate deadline = null;
                    if (parsed.path("deadline").isTextual()) {
                        try {
                            deadline = LocalDate.parse(parsed.path("deadline").asText().trim());
                        } catch (Exception ignored) {
                        }
                    }

                    String summary = parsed.path("summaryNotes").isTextual() ? parsed.path("summaryNotes").asText().trim() : null;
                    if (summary != null && summary.length() > 240) {
                        summary = summary.substring(0, 240);
                    }

                    return EmailExtractionResult.builder()
                            .jobRelated(isJobRelated && eventType != null)
                            .confidence(confidence)
                            .eventType(eventType)
                            .companyName(parsed.path("companyName").isTextual() ? parsed.path("companyName").asText().trim() : null)
                            .jobRole(parsed.path("jobRole").isTextual() ? parsed.path("jobRole").asText().trim() : null)
                            .emailDate(emailDate)
                            .deadline(deadline)
                            .summaryNotes(summary)
                            .fallback(false)
                            .build();
                }
            }
        } catch (Exception e) {
            log.warn("Gemini email extraction failed ({}: {}). Falling back to heuristic email parser.",
                    e.getClass().getSimpleName(), sanitizeErrorMessage(e.getMessage()));
        }

        return heuristicJobParser.parseJobEmail(fromEmail, subject, safeBody, receivedAt);
    }

    private String sanitizeErrorMessage(String message) {
        if (message == null) return "unknown";
        return message.replaceAll("(?i)(key=)[^&\\s\"']+", "$1[REDACTED]");
    }
}
