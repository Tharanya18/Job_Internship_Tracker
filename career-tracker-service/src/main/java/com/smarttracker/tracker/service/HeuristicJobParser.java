package com.smarttracker.tracker.service;

import com.smarttracker.tracker.dto.JobParseResponse;
import com.smarttracker.tracker.model.JobType;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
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
}
