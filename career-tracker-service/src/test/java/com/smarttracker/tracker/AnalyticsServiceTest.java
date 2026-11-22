package com.smarttracker.tracker;

import com.smarttracker.tracker.dto.ConversionRateResponse;
import com.smarttracker.tracker.dto.MonthlyTrendResponse;
import com.smarttracker.tracker.dto.OverviewStatsResponse;
import com.smarttracker.tracker.dto.StatusDistributionResponse;
import com.smarttracker.tracker.model.Application;
import com.smarttracker.tracker.model.ApplicationHistory;
import com.smarttracker.tracker.model.ApplicationStatus;
import com.smarttracker.tracker.repository.ApplicationHistoryRepository;
import com.smarttracker.tracker.repository.ApplicationRepository;
import com.smarttracker.tracker.service.AnalyticsService;
import org.bson.Document;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.data.mongodb.core.aggregation.AggregationResults;

import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.Collections;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AnalyticsServiceTest {

    @Mock
    private ApplicationRepository applicationRepository;

    @Mock
    private ApplicationHistoryRepository historyRepository;

    @Mock
    private MongoTemplate mongoTemplate;

    @InjectMocks
    private AnalyticsService analyticsService;

    private static final Long USER_A = 101L;
    private static final Long USER_B = 102L;

    @Test
    @DisplayName("Overview stats calculates totals, in-progress, interviews and offers with user isolation")
    void testGetOverviewStats() {
        when(applicationRepository.countByUserId(USER_A)).thenReturn(10L);
        when(applicationRepository.countByUserIdAndStatusIn(eq(USER_A), any())).thenReturn(6L);
        when(applicationRepository.countByUserIdAndStatus(USER_A, ApplicationStatus.INTERVIEW)).thenReturn(2L);
        when(applicationRepository.countByUserIdAndStatus(USER_A, ApplicationStatus.OFFER)).thenReturn(1L);

        OverviewStatsResponse response = analyticsService.getOverviewStats(USER_A);

        assertNotNull(response);
        assertEquals(10L, response.getTotalApplications());
        assertEquals(6L, response.getInProgress());
        assertEquals(2L, response.getInterviews());
        assertEquals(1L, response.getOffers());

        verify(applicationRepository).countByUserId(USER_A);
        verify(applicationRepository, never()).countByUserId(USER_B);
    }

    @Test
    @DisplayName("Status distribution returns empty list when user has no applications")
    void testGetStatusDistributionEmpty() {
        when(applicationRepository.countByUserId(USER_A)).thenReturn(0L);

        List<StatusDistributionResponse> distribution = analyticsService.getStatusDistribution(USER_A);

        assertNotNull(distribution);
        assertTrue(distribution.isEmpty());
        verify(mongoTemplate, never()).aggregate(any(Aggregation.class), anyString(), eq(Document.class));
    }

    @Test
    @DisplayName("Status distribution aggregates counts and calculates percentages")
    void testGetStatusDistributionWithData() {
        when(applicationRepository.countByUserId(USER_A)).thenReturn(4L);

        Document doc1 = new Document("_id", "APPLIED").append("count", 2L);
        Document doc2 = new Document("_id", "OFFER").append("count", 2L);
        AggregationResults<Document> results = new AggregationResults<>(List.of(doc1, doc2), new Document());

        when(mongoTemplate.aggregate(any(Aggregation.class), eq("applications"), eq(Document.class)))
                .thenReturn(results);

        List<StatusDistributionResponse> distribution = analyticsService.getStatusDistribution(USER_A);

        assertEquals(2, distribution.size());
        StatusDistributionResponse appliedDist = distribution.stream()
                .filter(d -> d.getStatus() == ApplicationStatus.APPLIED)
                .findFirst()
                .orElse(null);
        assertNotNull(appliedDist);
        assertEquals(2L, appliedDist.getCount());
        assertEquals(50.0, appliedDist.getPercentage());
    }

    @Test
    @DisplayName("Monthly trends returns rolling 6 months with zero-fill for inactive months")
    void testGetMonthlyTrendsZeroFill() {
        LocalDate now = LocalDate.now();
        Application app = Application.builder()
                .id("app-1")
                .userId(USER_A)
                .appliedDate(now)
                .status(ApplicationStatus.APPLIED)
                .build();

        when(applicationRepository.findByUserIdOrderByUpdatedAtDesc(USER_A)).thenReturn(List.of(app));

        List<MonthlyTrendResponse> trends = analyticsService.getMonthlyTrends(USER_A);

        assertEquals(6, trends.size());
        // Current month should have count 1
        MonthlyTrendResponse currentMonthTrend = trends.get(5);
        assertEquals(1L, currentMonthTrend.getCount());
        assertEquals(YearMonth.now().toString(), currentMonthTrend.getYearMonth());

        // Previous month should have count 0
        MonthlyTrendResponse prevMonthTrend = trends.get(4);
        assertEquals(0L, prevMonthTrend.getCount());
    }

    @Test
    @DisplayName("Conversion funnel measures milestone-based progression and handles 0 applications")
    void testGetConversionRatesWithZeroApplications() {
        when(applicationRepository.findByUserIdOrderByUpdatedAtDesc(USER_A)).thenReturn(Collections.emptyList());
        when(historyRepository.findByUserIdOrderByChangedAtDesc(USER_A)).thenReturn(Collections.emptyList());

        ConversionRateResponse rates = analyticsService.getConversionRates(USER_A);

        assertNotNull(rates);
        assertEquals(0, rates.getApplied());
        assertEquals(0, rates.getAssessment());
        assertEquals(0, rates.getInterview());
        assertEquals(0, rates.getOffer());
        assertEquals(0.0, rates.getAssessmentRate());
        assertEquals(0.0, rates.getInterviewRate());
        assertEquals(0.0, rates.getOfferRate());
        assertEquals(0.0, rates.getOverallRate());
    }

    @Test
    @DisplayName("Conversion funnel accurately tracks history milestones even if application was rejected")
    void testGetConversionRatesMilestoneProgression() {
        // App 1: currently in OFFER
        Application app1 = Application.builder()
                .id("app-1")
                .userId(USER_A)
                .status(ApplicationStatus.OFFER)
                .build();

        // App 2: currently REJECTED, but history shows it reached INTERVIEW
        Application app2 = Application.builder()
                .id("app-2")
                .userId(USER_A)
                .status(ApplicationStatus.REJECTED)
                .build();

        ApplicationHistory h1 = ApplicationHistory.builder()
                .applicationId("app-2")
                .userId(USER_A)
                .newStatus(ApplicationStatus.ONLINE_ASSESSMENT)
                .changedAt(Instant.now())
                .build();

        ApplicationHistory h2 = ApplicationHistory.builder()
                .applicationId("app-2")
                .userId(USER_A)
                .newStatus(ApplicationStatus.INTERVIEW)
                .changedAt(Instant.now())
                .build();

        when(applicationRepository.findByUserIdOrderByUpdatedAtDesc(USER_A)).thenReturn(List.of(app1, app2));
        when(historyRepository.findByUserIdOrderByChangedAtDesc(USER_A)).thenReturn(List.of(h1, h2));

        ConversionRateResponse rates = analyticsService.getConversionRates(USER_A);

        assertEquals(2, rates.getApplied());       // Both app-1 and app-2
        assertEquals(2, rates.getAssessment());    // app-1 reached offer (so assessment), app-2 had assessment history
        assertEquals(2, rates.getInterview());     // app-1 reached offer (so interview), app-2 had interview history
        assertEquals(1, rates.getOffer());         // app-1 only
        assertEquals(100.0, rates.getAssessmentRate());
        assertEquals(100.0, rates.getInterviewRate());
        assertEquals(50.0, rates.getOfferRate());
        assertEquals(50.0, rates.getOverallRate());
    }
}
