package com.smarttracker.tracker.controller;

import com.smarttracker.tracker.dto.ConversionRateResponse;
import com.smarttracker.tracker.dto.MonthlyTrendResponse;
import com.smarttracker.tracker.dto.OverviewStatsResponse;
import com.smarttracker.tracker.dto.StatusDistributionResponse;
import com.smarttracker.tracker.security.UserPrincipal;
import com.smarttracker.tracker.service.AnalyticsService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/analytics")
@RequiredArgsConstructor
@Slf4j
public class AnalyticsController {

    private final AnalyticsService analyticsService;

    @GetMapping("/overview")
    public ResponseEntity<OverviewStatsResponse> getOverviewStats(
            @AuthenticationPrincipal UserPrincipal userPrincipal) {
        log.info("Fetching overview stats for user: {}", userPrincipal.getUserId());
        OverviewStatsResponse stats = analyticsService.getOverviewStats(userPrincipal.getUserId());
        return ResponseEntity.ok(stats);
    }

    @GetMapping("/status")
    public ResponseEntity<List<StatusDistributionResponse>> getStatusDistribution(
            @AuthenticationPrincipal UserPrincipal userPrincipal) {
        log.info("Fetching status distribution for user: {}", userPrincipal.getUserId());
        List<StatusDistributionResponse> distribution = analyticsService.getStatusDistribution(userPrincipal.getUserId());
        return ResponseEntity.ok(distribution);
    }

    @GetMapping("/monthly")
    public ResponseEntity<List<MonthlyTrendResponse>> getMonthlyTrends(
            @AuthenticationPrincipal UserPrincipal userPrincipal) {
        log.info("Fetching monthly application trends for user: {}", userPrincipal.getUserId());
        List<MonthlyTrendResponse> trends = analyticsService.getMonthlyTrends(userPrincipal.getUserId());
        return ResponseEntity.ok(trends);
    }

    @GetMapping("/conversion")
    public ResponseEntity<ConversionRateResponse> getConversionRates(
            @AuthenticationPrincipal UserPrincipal userPrincipal) {
        log.info("Fetching conversion rates for user: {}", userPrincipal.getUserId());
        ConversionRateResponse conversion = analyticsService.getConversionRates(userPrincipal.getUserId());
        return ResponseEntity.ok(conversion);
    }
}
