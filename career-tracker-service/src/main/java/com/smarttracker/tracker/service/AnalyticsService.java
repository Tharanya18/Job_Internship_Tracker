package com.smarttracker.tracker.service;

import com.smarttracker.tracker.dto.ConversionRateResponse;
import com.smarttracker.tracker.dto.MonthlyTrendResponse;
import com.smarttracker.tracker.dto.OverviewStatsResponse;
import com.smarttracker.tracker.dto.StatusDistributionResponse;
import com.smarttracker.tracker.model.Application;
import com.smarttracker.tracker.model.ApplicationHistory;
import com.smarttracker.tracker.model.ApplicationStatus;
import com.smarttracker.tracker.repository.ApplicationHistoryRepository;
import com.smarttracker.tracker.repository.ApplicationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.bson.Document;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.data.mongodb.core.aggregation.AggregationResults;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.TextStyle;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class AnalyticsService {

    private final ApplicationRepository applicationRepository;
    private final ApplicationHistoryRepository historyRepository;
    private final MongoTemplate mongoTemplate;

    /**
     * Overview stats: Total, In-Progress, Interviews, Offers for the authenticated user.
     */
    public OverviewStatsResponse getOverviewStats(Long userId) {
        long total = applicationRepository.countByUserId(userId);

        List<ApplicationStatus> inProgressStatuses = List.of(
                ApplicationStatus.APPLIED,
                ApplicationStatus.ONLINE_ASSESSMENT,
                ApplicationStatus.INTERVIEW
        );
        long inProgress = applicationRepository.countByUserIdAndStatusIn(userId, inProgressStatuses);
        long interviews = applicationRepository.countByUserIdAndStatus(userId, ApplicationStatus.INTERVIEW);
        long offers = applicationRepository.countByUserIdAndStatus(userId, ApplicationStatus.OFFER);

        return OverviewStatsResponse.builder()
                .totalApplications(total)
                .inProgress(inProgress)
                .interviews(interviews)
                .offers(offers)
                .build();
    }

    /**
     * Group applications by status with user isolation aggregation (REQ-2).
     */
    public List<StatusDistributionResponse> getStatusDistribution(Long userId) {
        long total = applicationRepository.countByUserId(userId);
        if (total == 0) {
            return Collections.emptyList();
        }

        Aggregation aggregation = Aggregation.newAggregation(
                Aggregation.match(Criteria.where("userId").is(userId)),
                Aggregation.group("status").count().as("count")
        );

        AggregationResults<Document> results = mongoTemplate.aggregate(aggregation, "applications", Document.class);
        Map<ApplicationStatus, Long> countsByStatus = new EnumMap<>(ApplicationStatus.class);

        for (Document doc : results.getMappedResults()) {
            Object statusId = doc.get("_id");
            if (statusId != null) {
                try {
                    ApplicationStatus status = ApplicationStatus.valueOf(statusId.toString());
                    Number countNum = (Number) doc.get("count");
                    countsByStatus.put(status, countNum != null ? countNum.longValue() : 0L);
                } catch (IllegalArgumentException ignored) {
                }
            }
        }

        List<StatusDistributionResponse> distribution = new ArrayList<>();
        for (ApplicationStatus status : ApplicationStatus.values()) {
            long count = countsByStatus.getOrDefault(status, 0L);
            if (count > 0) {
                double percentage = Math.round(((double) count / total) * 1000.0) / 10.0;
                distribution.add(StatusDistributionResponse.builder()
                        .status(status)
                        .count(count)
                        .percentage(percentage)
                        .build());
            }
        }

        return distribution;
    }

    /**
     * Rolling 6-month monthly application volume with zero-fill.
     */
    public List<MonthlyTrendResponse> getMonthlyTrends(Long userId) {
        YearMonth currentYearMonth = YearMonth.now();
        List<YearMonth> rollingMonths = new ArrayList<>();
        for (int i = 5; i >= 0; i--) {
            rollingMonths.add(currentYearMonth.minusMonths(i));
        }

        List<Application> userApplications = applicationRepository.findByUserIdOrderByUpdatedAtDesc(userId);

        Map<YearMonth, Long> countsByMonth = new HashMap<>();
        for (Application app : userApplications) {
            LocalDate date = app.getAppliedDate();
            if (date != null) {
                YearMonth ym = YearMonth.from(date);
                countsByMonth.put(ym, countsByMonth.getOrDefault(ym, 0L) + 1);
            } else if (app.getCreatedAt() != null) {
                YearMonth ym = YearMonth.from(app.getCreatedAt().atZone(java.time.ZoneOffset.UTC).toLocalDate());
                countsByMonth.put(ym, countsByMonth.getOrDefault(ym, 0L) + 1);
            }
        }

        List<MonthlyTrendResponse> trends = new ArrayList<>();
        for (YearMonth ym : rollingMonths) {
            String monthName = ym.getMonth().getDisplayName(TextStyle.SHORT, Locale.ENGLISH);
            long count = countsByMonth.getOrDefault(ym, 0L);

            trends.add(MonthlyTrendResponse.builder()
                    .month(monthName)
                    .year(ym.getYear())
                    .yearMonth(ym.toString())
                    .count(count)
                    .build());
        }

        return trends;
    }

    /**
     * Milestone-based conversion funnel progression rates:
     * Applied -> Online Assessment -> Interview -> Offer
     */
    public ConversionRateResponse getConversionRates(Long userId) {
        List<Application> applications = applicationRepository.findByUserIdOrderByUpdatedAtDesc(userId);
        List<ApplicationHistory> historyList = historyRepository.findByUserIdOrderByChangedAtDesc(userId);

        Set<String> appliedAppIds = new HashSet<>();
        Set<String> assessmentAppIds = new HashSet<>();
        Set<String> interviewAppIds = new HashSet<>();
        Set<String> offerAppIds = new HashSet<>();

        // 1. Check current application statuses
        for (Application app : applications) {
            String appId = app.getId();
            ApplicationStatus s = app.getStatus();
            if (s != ApplicationStatus.SAVED) {
                appliedAppIds.add(appId);
            }
            if (s == ApplicationStatus.ONLINE_ASSESSMENT || s == ApplicationStatus.INTERVIEW || s == ApplicationStatus.OFFER) {
                assessmentAppIds.add(appId);
            }
            if (s == ApplicationStatus.INTERVIEW || s == ApplicationStatus.OFFER) {
                interviewAppIds.add(appId);
            }
            if (s == ApplicationStatus.OFFER) {
                offerAppIds.add(appId);
            }
        }

        // 2. Supplement with immutable history milestones
        for (ApplicationHistory h : historyList) {
            String appId = h.getApplicationId();
            if (appId == null) continue;

            if (h.getNewStatus() == ApplicationStatus.APPLIED) {
                appliedAppIds.add(appId);
            }
            if (h.getNewStatus() == ApplicationStatus.ONLINE_ASSESSMENT) {
                appliedAppIds.add(appId);
                assessmentAppIds.add(appId);
            }
            if (h.getNewStatus() == ApplicationStatus.INTERVIEW) {
                appliedAppIds.add(appId);
                assessmentAppIds.add(appId);
                interviewAppIds.add(appId);
            }
            if (h.getNewStatus() == ApplicationStatus.OFFER) {
                appliedAppIds.add(appId);
                assessmentAppIds.add(appId);
                interviewAppIds.add(appId);
                offerAppIds.add(appId);
            }
        }

        long appliedCount = appliedAppIds.size();
        long assessmentCount = assessmentAppIds.size();
        long interviewCount = interviewAppIds.size();
        long offerCount = offerAppIds.size();

        double assessmentRate = appliedCount > 0 ? Math.round(((double) assessmentCount / appliedCount) * 1000.0) / 10.0 : 0.0;
        double interviewRate = assessmentCount > 0 ? Math.round(((double) interviewCount / assessmentCount) * 1000.0) / 10.0 : 0.0;
        double offerRate = interviewCount > 0 ? Math.round(((double) offerCount / interviewCount) * 1000.0) / 10.0 : 0.0;
        double overallRate = appliedCount > 0 ? Math.round(((double) offerCount / appliedCount) * 1000.0) / 10.0 : 0.0;

        return ConversionRateResponse.builder()
                .applied(appliedCount)
                .assessment(assessmentCount)
                .interview(interviewCount)
                .offer(offerCount)
                .assessmentRate(assessmentRate)
                .interviewRate(interviewRate)
                .offerRate(offerRate)
                .overallRate(overallRate)
                .build();
    }
}
