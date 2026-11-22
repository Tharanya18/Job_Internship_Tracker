package com.smarttracker.tracker.dto;

import com.smarttracker.tracker.model.JobType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class JobParseResponse {

    private String companyName;

    private String jobRole;

    private JobType jobType;

    private String location;

    @Builder.Default
    private List<String> skills = new ArrayList<>();

    private LocalDate deadline;

    private String summaryNotes;

    @Builder.Default
    private boolean fallback = false;

    private String message;
}
