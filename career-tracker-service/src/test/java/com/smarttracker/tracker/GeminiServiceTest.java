package com.smarttracker.tracker;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smarttracker.tracker.dto.FollowUpRequest;
import com.smarttracker.tracker.dto.FollowUpResponse;
import com.smarttracker.tracker.dto.JobParseResponse;
import com.smarttracker.tracker.model.Application;
import com.smarttracker.tracker.model.ApplicationStatus;
import com.smarttracker.tracker.model.JobType;
import com.smarttracker.tracker.repository.ApplicationRepository;
import com.smarttracker.tracker.service.GeminiService;
import com.smarttracker.tracker.service.HeuristicJobParser;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class GeminiServiceTest {

    @Spy
    private HeuristicJobParser heuristicJobParser = new HeuristicJobParser();

    @Mock
    private ApplicationRepository applicationRepository;

    @Spy
    private ObjectMapper objectMapper = new ObjectMapper();

    @InjectMocks
    private GeminiService geminiService;

    private static final Long USER_ID = 101L;

    @BeforeEach
    void setUp() {
        // Set empty API key to test zero-failure fallback behavior (REQ-9)
        ReflectionTestUtils.setField(geminiService, "apiKey", "");
    }

    @Test
    @DisplayName("[REQ-9] Heuristic parser extracts company, role, type, location, and skills offline")
    void testHeuristicParserStandalone() {
        String samplePosting = "Join Google as a Software Engineer Intern! " +
                "Location: Remote. Requirements: Strong experience in Java, Python, and React. " +
                "Deadline: 2026-12-15.";

        JobParseResponse response = heuristicJobParser.parse(samplePosting);

        assertNotNull(response);
        assertEquals("Google", response.getCompanyName());
        assertEquals("Software Engineer", response.getJobRole());
        assertEquals(JobType.INTERNSHIP, response.getJobType());
        assertEquals("Remote", response.getLocation());
        assertTrue(response.getSkills().contains("Java"));
        assertTrue(response.getSkills().contains("Python"));
        assertTrue(response.getSkills().contains("React"));
        assertNotNull(response.getDeadline());
        assertTrue(response.isFallback());
    }

    @Test
    @DisplayName("[REQ-7, REQ-9] GeminiService gracefully falls back to heuristic parser when API key is unconfigured")
    void testGeminiServiceOfflineFallbackWhenNoApiKey() {
        String jobText = "Amazon is hiring a Full Stack Developer in Seattle. Required: TypeScript, AWS, and Docker.";

        JobParseResponse response = geminiService.parseJobDescription(jobText);

        assertNotNull(response);
        assertEquals("Amazon", response.getCompanyName());
        assertEquals("Full Stack Developer", response.getJobRole());
        assertEquals("Seattle", response.getLocation());
        assertTrue(response.getSkills().contains("TypeScript"));
        assertTrue(response.getSkills().contains("AWS"));
        assertTrue(response.getSkills().contains("Docker"));
        assertTrue(response.isFallback());
    }

    @Test
    @DisplayName("GeminiService generates professional follow-up email draft using fallback templates")
    void testGeminiServiceFollowUpEmailFallback() {
        Application app = Application.builder()
                .id("app-99")
                .userId(USER_ID)
                .companyName("Microsoft")
                .jobRole("Software Development Engineer")
                .status(ApplicationStatus.INTERVIEW)
                .build();

        when(applicationRepository.findByIdAndUserId("app-99", USER_ID)).thenReturn(Optional.of(app));

        FollowUpRequest request = FollowUpRequest.builder()
                .applicationId("app-99")
                .tone("FORMAL")
                .contextNotes("Completed technical phone screen yesterday")
                .build();

        FollowUpResponse response = geminiService.generateFollowUpEmail(USER_ID, request);

        assertNotNull(response);
        assertTrue(response.getSubject().contains("Microsoft"));
        assertTrue(response.getSubject().contains("Software Development Engineer"));
        assertTrue(response.getBody().contains("Microsoft"));
        assertTrue(response.getBody().contains("Completed technical phone screen yesterday"));
        assertTrue(response.isFallback());
    }

    @Test
    @DisplayName("GeminiService handles empty or null input gracefully")
    void testEmptyTextHandling() {
        JobParseResponse res1 = geminiService.parseJobDescription(null);
        assertTrue(res1.isFallback());

        JobParseResponse res2 = geminiService.parseJobDescription("   ");
        assertTrue(res2.isFallback());
    }
}
