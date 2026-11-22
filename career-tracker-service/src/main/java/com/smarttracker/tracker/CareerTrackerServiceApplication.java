package com.smarttracker.tracker;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class CareerTrackerServiceApplication {

    public static void main(String[] args) {
        SpringApplication.run(CareerTrackerServiceApplication.class, args);
    }
}
