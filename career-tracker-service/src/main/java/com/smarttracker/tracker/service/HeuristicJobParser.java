package com.smarttracker.tracker.service;

import com.smarttracker.tracker.dto.EmailExtractionResult;
import com.smarttracker.tracker.dto.JobParseResponse;
import com.smarttracker.tracker.model.EmailEventType;
import com.smarttracker.tracker.model.JobType;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Intelligent regex and rule-based parser that provides offline fallback extraction (REQ-9).
 * Ensures zero failure / zero crash when external AI service is unreachable or rate-limited.
 */
@Component
@Slf4j
public class HeuristicJobParser {

    private static final List<String> COMMON_SKILLS = List.of(
            "Java", "Python", "JavaScript", "TypeScript", "React", "Angular", "Vue",
            "Node.js", "Spring Boot", "Docker", "Kubernetes", "AWS", "Azure", "GCP",
            "SQL", "PostgreSQL", "MongoDB", "MySQL", "Git", "REST API", "Microservices",
            "GraphQL", "Tailwind CSS", "C++", "C#", "Go", "Rust", "HTML", "CSS", "Linux"
    );

    private static final List<String> KNOWN_ROLES = List.of(
            "Software Development Engineer", "Software Engineer", "Full Stack Developer",
            "Frontend Developer", "Backend Developer", "Data Scientist", "Data Analyst",
            "Machine Learning Engineer", "DevOps Engineer", "Cloud Engineer", "Mobile Developer",
            "Product Manager", "QA Engineer", "Systems Engineer", "Solutions Architect"
    );

    private static final List<String> KNOWN_COMPANIES = List.of(
            "Google", "Microsoft", "Amazon", "Apple", "Meta", "Netflix", "Uber",
            "Stripe", "Zoho", "Infosys", "TCS", "Wipro", "Freshworks", "Adobe",
            "Salesforce", "Oracle", "Cisco", "IBM", "Intel", "NVIDIA", "Spotify"
    );

    private static final List<String> GENERIC_EMAIL_DOMAINS = List.of(
            "gmail", "yahoo", "outlook", "hotmail", "icloud", "proton", "greenhouse",
            "lever", "myworkday", "workday", "icims", "ashbyhq", "smartrecruiters",
            "jobvite", "linkedin", "indeed", "glassdoor", "naukri", "noreply"
    );

    public JobParseResponse parse(String text) {
        log.info("Executing heuristic job parsing on input (length: {})", text != null ? text.length() : 0);
        if (text == null || text.isBlank()) {
            return JobParseResponse.builder()
                    .fallback(true)
                    .message("No text provided for extraction.")
                    .build();
        }

        String company = extractCompany(text);
        String role = extractRole(text);
        JobType jobType = extractJobType(text);
        String location = extractLocation(text);
        List<String> skills = extractSkills(text);
        LocalDate deadline = extractDeadline(text);

        String summary = String.format("Auto-extracted skills: %s. %s",
                skills.isEmpty() ? "None detected" : String.join(", ", skills),
                location != null ? "Location: " + location : "");

        return JobParseResponse.builder()
                .companyName(company)
                .jobRole(role)
                .jobType(jobType)
                .location(location)
                .skills(skills)
                .deadline(deadline)
                .summaryNotes(summary.trim())
                .fallback(true)
                .message("Extracted via smart heuristic fallback parser. Please review and edit details.")
                .build();
    }

    private String extractCompany(String text) {
        // 1. Explicit prefix: Company: [Name]
        Pattern p1 = Pattern.compile("(?i)(?:company|organization|employer):?\\s*([A-Za-z0-9&.\\- ]{2,30})");
        Matcher m1 = p1.matcher(text);
        if (m1.find()) {
            return cleanValue(m1.group(1));
        }

        // 2. Known tech brands
        for (String brand : KNOWN_COMPANIES) {
            Pattern pb = Pattern.compile("(?i)\\b" + Pattern.quote(brand) + "\\b");
            if (pb.matcher(text).find()) {
                return brand;
            }
        }

        // 3. Patterns: "at [Company]" or "[Company] is hiring"
        Pattern p2 = Pattern.compile("(?i)\\b(?:at|join)\\s+([A-Z][A-Za-z0-9&.\\-]{2,25})\\b");
        Matcher m2 = p2.matcher(text);
        if (m2.find()) {
            return cleanValue(m2.group(1));
        }

        Pattern p3 = Pattern.compile("([A-Z][A-Za-z0-9&.\\-]{2,25})\\s+is\\s+hiring");
        Matcher m3 = p3.matcher(text);
        if (m3.find()) {
            return cleanValue(m3.group(1));
        }

        return null;
    }

    private String extractRole(String text) {
        // 1. Explicit prefix: Role: / Position: / Title:
        Pattern p1 = Pattern.compile("(?i)(?:role|position|job\\s*title|title):?\\s*([A-Za-z0-9/&.\\- ]{3,40})");
        Matcher m1 = p1.matcher(text);
        if (m1.find()) {
            return cleanValue(m1.group(1));
        }

        // 2. Known roles match
        for (String role : KNOWN_ROLES) {
            Pattern pr = Pattern.compile("(?i)\\b" + Pattern.quote(role) + "\\b");
            if (pr.matcher(text).find()) {
                return role;
            }
        }

        // 3. "SDE" shorthand
        if (Pattern.compile("(?i)\\bSDE(?:\\s*[1-3I]+)?\\b").matcher(text).find()) {
            return "Software Development Engineer";
        }

        return "Software Engineer";
    }

    private JobType extractJobType(String text) {
        String lower = text.toLowerCase();
        if (lower.contains("intern") || lower.contains("internship") || lower.contains("co-op")) {
            return JobType.INTERNSHIP;
        }
        if (lower.contains("part-time") || lower.contains("part time")) {
            return JobType.PART_TIME;
        }
        return JobType.FULL_TIME;
    }

    private String extractLocation(String text) {
        String lower = text.toLowerCase();
        if (lower.contains("remote")) {
            return "Remote";
        }
        if (lower.contains("hybrid")) {
            return "Hybrid";
        }

        Pattern p1 = Pattern.compile("(?i)(?:location|place):?\\s*([^\\n\\r,.;]+)");
        Matcher m1 = p1.matcher(text);
        if (m1.find()) {
            return cleanValue(m1.group(1));
        }

        List<String> cities = List.of(
                "San Francisco", "New York", "Seattle", "Bengaluru", "Bangalore",
                "Austin", "Boston", "Chennai", "Hyderabad", "Pune", "Mumbai", "London"
        );
        for (String city : cities) {
            if (Pattern.compile("(?i)\\b" + Pattern.quote(city) + "\\b").matcher(text).find()) {
                return city;
            }
        }

        return null;
    }

    private List<String> extractSkills(String text) {
        Set<String> matched = new LinkedHashSet<>();
        for (String skill : COMMON_SKILLS) {
            Pattern ps = Pattern.compile("(?i)\\b" + Pattern.quote(skill) + "\\b");
            if (ps.matcher(text).find()) {
                matched.add(skill);
            }
        }
        return new ArrayList<>(matched);
    }

    private LocalDate extractDeadline(String text) {
        // Pattern: YYYY-MM-DD
        Pattern pIso = Pattern.compile("\\b(\\d{4}-\\d{2}-\\d{2})\\b");
        Matcher mIso = pIso.matcher(text);
        if (mIso.find()) {
            try {
                return LocalDate.parse(mIso.group(1));
            } catch (Exception ignored) {
            }
        }

        // Pattern: "deadline: ...", "apply by: ..."
        Pattern pPref = Pattern.compile("(?i)(?:deadline|apply\\s*by|last\\s*date):?\\s*(\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4})");
        Matcher mPref = pPref.matcher(text);
        if (mPref.find()) {
            try {
                String raw = mPref.group(1).replace('/', '-');
                String[] parts = raw.split("-");
                if (parts.length == 3) {
                    int day = Integer.parseInt(parts[0]);
                    int month = Integer.parseInt(parts[1]);
                    int year = Integer.parseInt(parts[2]);
                    if (year < 100) year += 2000;
                    return LocalDate.of(year, month, day);
                }
            } catch (Exception ignored) {
            }
        }

        return null;
    }

    private String cleanValue(String val) {
        if (val == null) return null;
        String cleaned = val.trim();
        // Remove trailing commas, periods or pipes
        cleaned = cleaned.replaceAll("[,.;|]+$", "").trim();
        return cleaned.isEmpty() ? null : cleaned;
    }

    /**
     * Offline heuristic classification & extraction fallback for job-related emails.
     */
    public EmailExtractionResult parseJobEmail(
            String fromEmail,
            String subject,
            String bodyText,
            Instant receivedAt
    ) {
        String safeSubject = subject != null ? subject : "";
        String safeBody = bodyText != null ? bodyText : "";
        String combined = (safeSubject + "\n" + safeBody).trim();
        LocalDate fallbackDate = receivedAt != null
                ? LocalDate.ofInstant(receivedAt, ZoneOffset.UTC)
                : LocalDate.now(ZoneOffset.UTC);

        if (combined.isBlank()) {
            return EmailExtractionResult.builder()
                    .jobRelated(false)
                    .confidence(0.0)
                    .emailDate(fallbackDate)
                    .fallback(true)
                    .build();
        }

        String lower = combined.toLowerCase();
        String lowerFrom = fromEmail != null ? fromEmail.toLowerCase() : "";

        // Reject bulk newsletters, marketing promos, and job alert digests cleanly
        boolean isDigestOrPromo = lower.contains("top jobs for you")
                || lower.contains("recommended jobs")
                || lower.contains("jobs matching your")
                || lower.contains("new jobs for you")
                || lower.contains("job alert")
                || lower.contains("weekly digest")
                || lower.contains("daily job digest")
                || lower.contains("featured roles")
                || lower.contains("unsubscribe from these alerts")
                || lower.contains("flash sale")
                || lower.contains("% off")
                || lowerFrom.contains("jobalerts")
                || lowerFrom.contains("digest@");

        EmailEventType eventType = detectEmailEventType(lower);
        if (isDigestOrPromo || eventType == null) {
            return EmailExtractionResult.builder()
                    .jobRelated(false)
                    .confidence(0.20)
                    .emailDate(fallbackDate)
                    .fallback(true)
                    .build();
        }

        String company = extractCompany(combined);
        if (company == null) {
            company = extractCompanyFromSender(fromEmail);
        }

        String role = extractEmailRole(combined);
        LocalDate deadline = extractDeadline(combined);

        double confidence = 0.78;
        if (company != null) confidence += 0.07;
        if (role != null) confidence += 0.05;

        String summaryNotes = !safeSubject.isBlank()
                ? String.format("Detected %s from email: %s", eventType.name().toLowerCase().replace('_', ' '), safeSubject)
                : "Detected via heuristic email classification.";

        return EmailExtractionResult.builder()
                .jobRelated(true)
                .confidence(Math.min(0.95, confidence))
                .eventType(eventType)
                .companyName(company)
                .jobRole(role)
                .emailDate(fallbackDate)
                .deadline(deadline)
                .summaryNotes(summaryNotes.length() > 240 ? summaryNotes.substring(0, 240) : summaryNotes)
                .fallback(true)
                .build();
    }

    private EmailEventType detectEmailEventType(String lower) {
        if (lower.contains("pleased to offer")
                || lower.contains("offer of employment")
                || lower.contains("formal offer")
                || lower.contains("offer letter")
                || lower.contains("extend an offer")
                || lower.contains("congratulations on your offer")) {
            return EmailEventType.OFFER;
        }
        if (lower.contains("unfortunately")
                || lower.contains("not moving forward")
                || lower.contains("moved forward with other candidates")
                || lower.contains("other candidates")
                || lower.contains("decided not to proceed")
                || lower.contains("regret to inform")
                || lower.contains("no longer under consideration")
                || lower.contains("not selected")) {
            return EmailEventType.REJECTION;
        }
        if (lower.contains("interview invitation")
                || lower.contains("invite you to interview")
                || lower.contains("invited to an interview")
                || lower.contains("schedule your interview")
                || lower.contains("technical interview")
                || lower.contains("panel discussion")
                || lower.contains("behavioral interview")
                || lower.contains("phone screen")
                || lower.contains("interview round")) {
            return EmailEventType.INTERVIEW;
        }
        if (lower.contains("online assessment")
                || lower.contains("coding assessment")
                || lower.contains("coding challenge")
                || lower.contains("technical assessment")
                || lower.contains("complete your assessment")
                || lower.contains("take-home assignment")
                || lower.contains("hackerrank")
                || lower.contains("codility")
                || lower.contains("codesignal")) {
            return EmailEventType.ASSESSMENT;
        }
        if (lower.contains("thank you for applying")
                || lower.contains("thanks for applying")
                || lower.contains("we received your application")
                || lower.contains("application received")
                || lower.contains("application submitted")
                || lower.contains("successfully submitted your application")
                || lower.contains("application confirmation")) {
            return EmailEventType.APPLICATION_CONFIRMATION;
        }
        return null;
    }

    private String extractEmailRole(String text) {
        Pattern appliedForPattern = Pattern.compile(
                "(?i)(?:application\\s+(?:to|for)|for\\s+the|for\\s+our|position\\s+of|role\\s+of)\\s+([A-Za-z0-9/&.\\- ]{3,55}?)(?:\\s+(?:at|with|position|role)\\b|[,.;\\n\\r]|$)"
        );
        Matcher matcher = appliedForPattern.matcher(text);
        if (matcher.find()) {
            String candidate = cleanValue(matcher.group(1));
            if (candidate != null && !candidate.equalsIgnoreCase("your")) {
                return candidate;
            }
        }
        for (String role : KNOWN_ROLES) {
            if (Pattern.compile("(?i)\\b" + Pattern.quote(role) + "\\b").matcher(text).find()) {
                return role;
            }
        }
        if (Pattern.compile("(?i)\\bSDE(?:\\s*[1-3I]+)?\\b").matcher(text).find()) {
            return "Software Development Engineer";
        }
        return null;
    }

    private String extractCompanyFromSender(String fromEmail) {
        if (fromEmail == null || fromEmail.isBlank()) {
            return null;
        }
        int lt = fromEmail.indexOf('<');
        if (lt > 0) {
            String displayName = fromEmail.substring(0, lt).replace("\"", "").trim();
            displayName = displayName.replaceAll("(?i)\\b(recruiting|careers|talent|team|jobs|hr|notifications)\\b", "").trim();
            if (!displayName.isBlank() && displayName.length() <= 40) {
                return displayName;
            }
        }
        int at = fromEmail.indexOf('@');
        if (at >= 0 && at + 1 < fromEmail.length()) {
            String domainPart = fromEmail.substring(at + 1).replace(">", "").trim().toLowerCase();
            int dot = domainPart.indexOf('.');
            String root = dot > 0 ? domainPart.substring(0, dot) : domainPart;
            if (!root.isBlank() && !GENERIC_EMAIL_DOMAINS.contains(root)) {
                return Character.toUpperCase(root.charAt(0)) + root.substring(1);
            }
        }
        return null;
    }
}
