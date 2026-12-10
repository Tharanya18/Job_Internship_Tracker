package com.smarttracker.tracker;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smarttracker.tracker.dto.EmailExtractionResult;
import com.smarttracker.tracker.model.EmailEventType;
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
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestTemplate;

import java.time.Instant;
import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

@ExtendWith(MockitoExtension.class)
class GmailEmailClassificationTest {

    @Spy
    private HeuristicJobParser heuristicJobParser = new HeuristicJobParser();

    @Mock
    private ApplicationRepository applicationRepository;

    @Spy
    private ObjectMapper objectMapper = new ObjectMapper();

    @InjectMocks
    private GeminiService geminiService;

    private static final Instant SAMPLE_DATE = Instant.parse("2026-12-01T10:00:00Z");

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(geminiService, "apiKey", "");
        ReflectionTestUtils.setField(geminiService, "apiUrl", "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent");
    }

    @Test
    @DisplayName("Classifies application confirmation, assessment, interview, offer, and rejection accurately")
    void testAllFiveEmailCategoriesViaHeuristic() {
        EmailExtractionResult confirmation = geminiService.extractJobEmailEvent(
                "Amazon Recruiting <jobs@amazon.com>",
                "Application Confirmation - Amazon",
                "Thank you for applying for the Software Development Engineer role at Amazon.",
                SAMPLE_DATE
        );
        assertTrue(confirmation.isJobRelated());
        assertEquals(EmailEventType.APPLICATION_CONFIRMATION, confirmation.getEventType());
        assertEquals("Amazon", confirmation.getCompanyName());
        assertTrue(confirmation.getConfidence() >= 0.70);

        EmailExtractionResult assessment = geminiService.extractJobEmailEvent(
                "HackerRank <no-reply@hackerrank.com>",
                "Atlassian Online Assessment Invitation",
                "Please complete your coding assessment for Site Reliability Engineering Intern at Atlassian. Deadline: 2026-12-10.",
                SAMPLE_DATE
        );
        assertTrue(assessment.isJobRelated());
        assertEquals(EmailEventType.ASSESSMENT, assessment.getEventType());
        assertEquals("Atlassian", assessment.getCompanyName());
        assertEquals(LocalDate.of(2026, 12, 10), assessment.getDeadline());

        EmailExtractionResult interview = geminiService.extractJobEmailEvent(
                "Google Talent <talent@google.com>",
                "Interview Invitation: Google Software Engineer Intern",
                "We are excited to invite you to interview for the Software Engineer position at Google.",
                SAMPLE_DATE
        );
        assertTrue(interview.isJobRelated());
        assertEquals(EmailEventType.INTERVIEW, interview.getEventType());
        assertEquals("Google", interview.getCompanyName());

        EmailExtractionResult offer = geminiService.extractJobEmailEvent(
                "Stripe Recruiting <offers@stripe.com>",
                "Your Offer of Employment at Stripe",
                "Congratulations! We are pleased to offer you the Backend Developer position at Stripe. Offer deadline: 2026-12-20.",
                SAMPLE_DATE
        );
        assertTrue(offer.isJobRelated());
        assertEquals(EmailEventType.OFFER, offer.getEventType());
        assertEquals("Stripe", offer.getCompanyName());

        EmailExtractionResult rejection = geminiService.extractJobEmailEvent(
                "Microsoft Recruiting <careers@microsoft.com>",
                "Update on your Microsoft application",
                "Thank you for your interest in Microsoft. Unfortunately, we have decided not to proceed with your application at this time.",
                SAMPLE_DATE
        );
        assertTrue(rejection.isJobRelated());
        assertEquals(EmailEventType.REJECTION, rejection.getEventType());
        assertEquals("Microsoft", rejection.getCompanyName());
    }

    @Test
    @DisplayName("Filters out promotional emails and job recommendation digests")
    void testPromotionalAndDigestFiltering() {
        EmailExtractionResult digest = geminiService.extractJobEmailEvent(
                "LinkedIn <jobalerts@linkedin.com>",
                "Top jobs for you: 15 new Software Engineer openings",
                "Recommended jobs matching your profile. Unsubscribe from these alerts anytime.",
                SAMPLE_DATE
        );
        assertFalse(digest.isJobRelated());

        EmailExtractionResult unrelated = geminiService.extractJobEmailEvent(
                "Cloud Store <promo@store.example.com>",
                "50% Off Winter Flash Sale!",
                "Limited time offer on electronics and accessories.",
                SAMPLE_DATE
        );
        assertFalse(unrelated.isJobRelated());
    }

    @Test
    @DisplayName("Gemini API success extracts structured JSON, and Gemini failure triggers heuristic fallback")
    void testGeminiSuccessAndFailureFallback() {
        ReflectionTestUtils.setField(geminiService, "apiKey", "test-gemini-key");
        RestTemplate rt = new RestTemplate();
        MockRestServiceServer server = MockRestServiceServer.createServer(rt);
        geminiService.setRestTemplateForTest(rt);

        String innerJson = "{\\\"isJobRelated\\\":true,\\\"confidence\\\":0.94,\\\"eventType\\\":\\\"INTERVIEW\\\",\\\"companyName\\\":\\\"Zoho\\\",\\\"jobRole\\\":\\\"Product Developer\\\",\\\"emailDate\\\":\\\"2026-12-01\\\",\\\"deadline\\\":\\\"2026-12-08\\\",\\\"summaryNotes\\\":\\\"Technical round 1 scheduled\\\"}";
        String geminiEnvelope = "{\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"" + innerJson + "\"}]}}]}";

        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=test-gemini-key"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess(geminiEnvelope, MediaType.APPLICATION_JSON));

        EmailExtractionResult aiResult = geminiService.extractJobEmailEvent(
                "Zoho <careers@zoho.com>",
                "Interview Round 1",
                "You are invited for round 1 at Zoho.",
                SAMPLE_DATE
        );
        assertFalse(aiResult.isFallback());
        assertTrue(aiResult.isJobRelated());
        assertEquals(0.94, aiResult.getConfidence());
        assertEquals(EmailEventType.INTERVIEW, aiResult.getEventType());
        assertEquals("Zoho", aiResult.getCompanyName());
        assertEquals("Product Developer", aiResult.getJobRole());

        // Register second expectation cleanly after resetting MockRestServiceServer
        server.verify();
        server.reset();
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=test-gemini-key"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));

        EmailExtractionResult fallbackResult = geminiService.extractJobEmailEvent(
                "Amazon <jobs@amazon.com>",
                "Online Assessment Invitation",
                "Please complete your HackerRank online assessment for Amazon.",
                SAMPLE_DATE
        );
        assertTrue(fallbackResult.isFallback());
        assertTrue(fallbackResult.isJobRelated());
        assertEquals(EmailEventType.ASSESSMENT, fallbackResult.getEventType());
        assertEquals("Amazon", fallbackResult.getCompanyName());
        server.verify();
    }
}
