package com.quicktest.core.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.quicktest.modules.admin.dto.AiBackgroundJobDto;
import com.quicktest.modules.admin.dto.AiSlotMetricDto;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.TimeUnit;

/**
 * Production implementation of {@link AiMetricsRedisService} using {@link StringRedisTemplate}.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AiMetricsRedisServiceImpl implements AiMetricsRedisService {

    private static final String REDIS_KEY_SLOT_PREFIX = "ai:metrics:slot:";
    private static final String REDIS_KEY_SLOT_COUNTERS_SUFFIX = ":counters";
    private static final String REDIS_KEY_SLOTS_SET = "ai:metrics:slots_set";
    private static final String REDIS_KEY_ACTIVE_JOBS = "ai:background:active_jobs";
    private static final Duration METRIC_TTL = Duration.ofHours(24);

    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;

    @Override
    public void saveSlotMetric(AiSlotMetricDto metric) {
        if (metric == null) return;
        try {
            String key = REDIS_KEY_SLOT_PREFIX + metric.getSlotIndex();
            String json = objectMapper.writeValueAsString(metric);
            redisTemplate.opsForValue().set(key, json, METRIC_TTL);
            redisTemplate.opsForSet().add(REDIS_KEY_SLOTS_SET, String.valueOf(metric.getSlotIndex()));
        } catch (Exception e) {
            log.warn("[AiMetricsRedis] Failed to save slot metric for slot {}: {}", metric.getSlotIndex(), e.getMessage());
        }
    }

    @Override
    public AiSlotMetricDto getSlotMetric(int slotIndex) {
        try {
            String key = REDIS_KEY_SLOT_PREFIX + slotIndex;
            String json = redisTemplate.opsForValue().get(key);
            if (json != null && !json.isBlank()) {
                AiSlotMetricDto dto = objectMapper.readValue(json, AiSlotMetricDto.class);
                overlayAtomicCounters(slotIndex, dto);
                return dto;
            }
        } catch (Exception e) {
            log.warn("[AiMetricsRedis] Failed to read slot metric for slot {}: {}", slotIndex, e.getMessage());
        }
        return null;
    }

    private void overlayAtomicCounters(int slotIndex, AiSlotMetricDto dto) {
        String counterKey = REDIS_KEY_SLOT_PREFIX + slotIndex + REDIS_KEY_SLOT_COUNTERS_SUFFIX;
        Map<Object, Object> entries = redisTemplate.opsForHash().entries(counterKey);
        if (entries == null || entries.isEmpty()) {
            return;
        }
        if (entries.get("totalRequests") != null) {
            dto.setTotalRequests(Integer.parseInt(entries.get("totalRequests").toString()));
        }
        if (entries.get("successCount") != null) {
            dto.setSuccessCount(Integer.parseInt(entries.get("successCount").toString()));
        }
        if (entries.get("failureCount") != null) {
            dto.setFailureCount(Integer.parseInt(entries.get("failureCount").toString()));
        }
        if (entries.get("lastUsedAt") != null) {
            dto.setLastUsedAt(entries.get("lastUsedAt").toString());
        }
        if (entries.get("lastError") != null) {
            dto.setLastError(entries.get("lastError").toString());
        }
        if (entries.get("isExhausted") != null) {
            dto.setExhausted(Boolean.parseBoolean(entries.get("isExhausted").toString()));
        }
        if (entries.get("cooldownRemainingSeconds") != null) {
            dto.setCooldownRemainingSeconds(Long.parseLong(entries.get("cooldownRemainingSeconds").toString()));
        }
    }

    @Override
    public List<AiSlotMetricDto> getAllSlotMetrics() {
        List<AiSlotMetricDto> list = new ArrayList<>();
        try {
            Set<String> indices = redisTemplate.opsForSet().members(REDIS_KEY_SLOTS_SET);
            if (indices != null) {
                List<String> sortedIndices = new ArrayList<>(indices);
                sortedIndices.sort(Comparator.comparingInt(Integer::parseInt));
                for (String idxStr : sortedIndices) {
                    AiSlotMetricDto dto = getSlotMetric(Integer.parseInt(idxStr));
                    if (dto != null) {
                        list.add(dto);
                    }
                }
            }
        } catch (Exception e) {
            log.warn("[AiMetricsRedis] Failed to fetch all slot metrics: {}", e.getMessage());
        }
        return list;
    }

    @Override
    public void recordSlotSuccess(int slotIndex) {
        try {
            String counterKey = REDIS_KEY_SLOT_PREFIX + slotIndex + REDIS_KEY_SLOT_COUNTERS_SUFFIX;
            redisTemplate.opsForHash().increment(counterKey, "totalRequests", 1L);
            redisTemplate.opsForHash().increment(counterKey, "successCount", 1L);
            redisTemplate.opsForHash().put(counterKey, "lastUsedAt", Instant.now().toString());
            redisTemplate.opsForHash().put(counterKey, "isExhausted", "false");
            redisTemplate.opsForHash().put(counterKey, "cooldownRemainingSeconds", "0");
            redisTemplate.expire(counterKey, METRIC_TTL);
        } catch (Exception e) {
            log.debug("[AiMetricsRedis] Failed to record success for slot {}: {}", slotIndex, e.getMessage());
        }
    }

    @Override
    public void recordSlotFailure(int slotIndex, String errorMessage, long cooldownRemainingSeconds) {
        try {
            String counterKey = REDIS_KEY_SLOT_PREFIX + slotIndex + REDIS_KEY_SLOT_COUNTERS_SUFFIX;
            redisTemplate.opsForHash().increment(counterKey, "totalRequests", 1L);
            redisTemplate.opsForHash().increment(counterKey, "failureCount", 1L);
            if (errorMessage != null) {
                redisTemplate.opsForHash().put(counterKey, "lastError", errorMessage);
            }
            redisTemplate.opsForHash().put(counterKey, "lastUsedAt", Instant.now().toString());
            redisTemplate.opsForHash().put(counterKey, "isExhausted", String.valueOf(cooldownRemainingSeconds > 0));
            redisTemplate.opsForHash().put(counterKey, "cooldownRemainingSeconds", String.valueOf(Math.max(0, cooldownRemainingSeconds)));
            redisTemplate.expire(counterKey, METRIC_TTL);
        } catch (Exception e) {
            log.debug("[AiMetricsRedis] Failed to record failure for slot {}: {}", slotIndex, e.getMessage());
        }
    }

    @Override
    public void clearAllSlotMetrics() {
        try {
            Set<String> indices = redisTemplate.opsForSet().members(REDIS_KEY_SLOTS_SET);
            if (indices != null) {
                for (String idx : indices) {
                    redisTemplate.delete(REDIS_KEY_SLOT_PREFIX + idx);
                    redisTemplate.delete(REDIS_KEY_SLOT_PREFIX + idx + REDIS_KEY_SLOT_COUNTERS_SUFFIX);
                }
            }
            redisTemplate.delete(REDIS_KEY_SLOTS_SET);
        } catch (Exception e) {
            log.warn("[AiMetricsRedis] Failed to clear slot metrics: {}", e.getMessage());
        }
    }

    // --- Background Worker Tracking ---

    @Override
    public void registerActiveJob(String jobId, String type, UUID examId, String examTitle, int totalQuestions, int totalAnswers, String status) {
        try {
            AiBackgroundJobDto job = AiBackgroundJobDto.builder()
                    .jobId(jobId)
                    .type(type)
                    .examId(examId != null ? examId.toString() : "")
                    .examTitle(examTitle != null ? examTitle : "")
                    .totalQuestions(totalQuestions)
                    .totalAnswers(totalAnswers)
                    .processedAnswers(0)
                    .startedAt(Instant.now().toString())
                    .threadName(Thread.currentThread().getName())
                    .status(status != null ? status : "PROCESSING")
                    .build();

            String json = objectMapper.writeValueAsString(job);
            redisTemplate.opsForHash().put(REDIS_KEY_ACTIVE_JOBS, jobId, json);
            redisTemplate.expire(REDIS_KEY_ACTIVE_JOBS, 24, TimeUnit.HOURS);
            log.info("[AiMetricsRedis] Registered background job [{}] ({}) for exam '{}'", jobId, status, examTitle);
        } catch (Exception e) {
            log.warn("[AiMetricsRedis] Failed to register background job {}: {}", jobId, e.getMessage());
        }
    }

    @Override
    public void updateJobStatus(String jobId, String status, String threadName) {
        try {
            Object obj = redisTemplate.opsForHash().get(REDIS_KEY_ACTIVE_JOBS, jobId);
            if (obj != null) {
                AiBackgroundJobDto job = objectMapper.readValue(obj.toString(), AiBackgroundJobDto.class);
                if (status != null) {
                    job.setStatus(status);
                }
                if (threadName != null) {
                    job.setThreadName(threadName);
                }
                redisTemplate.opsForHash().put(REDIS_KEY_ACTIVE_JOBS, jobId, objectMapper.writeValueAsString(job));
                log.info("[AiMetricsRedis] Updated background job [{}] status to: {} on [{}]", jobId, status, threadName);
            }
        } catch (Exception e) {
            log.warn("[AiMetricsRedis] Failed to update status for job {}: {}", jobId, e.getMessage());
        }
    }

    @Override
    public void updateJobProgress(String jobId, int processedAnswers) {
        try {
            Object obj = redisTemplate.opsForHash().get(REDIS_KEY_ACTIVE_JOBS, jobId);
            if (obj != null) {
                AiBackgroundJobDto job = objectMapper.readValue(obj.toString(), AiBackgroundJobDto.class);
                job.setProcessedAnswers(processedAnswers);
                redisTemplate.opsForHash().put(REDIS_KEY_ACTIVE_JOBS, jobId, objectMapper.writeValueAsString(job));
            }
        } catch (Exception e) {
            log.warn("[AiMetricsRedis] Failed to update progress for job {}: {}", jobId, e.getMessage());
        }
    }

    @Override
    public void removeActiveJob(String jobId) {
        try {
            redisTemplate.opsForHash().delete(REDIS_KEY_ACTIVE_JOBS, jobId);
            log.info("[AiMetricsRedis] Removed completed background job [{}]", jobId);
        } catch (Exception e) {
            log.warn("[AiMetricsRedis] Failed to remove background job {}: {}", jobId, e.getMessage());
        }
    }

    @Override
    public List<AiBackgroundJobDto> getActiveJobs() {
        List<AiBackgroundJobDto> jobs = new ArrayList<>();
        try {
            Map<Object, Object> map = redisTemplate.opsForHash().entries(REDIS_KEY_ACTIVE_JOBS);
            for (Object value : map.values()) {
                if (value != null) {
                    jobs.add(objectMapper.readValue(value.toString(), AiBackgroundJobDto.class));
                }
            }
        } catch (Exception e) {
            log.warn("[AiMetricsRedis] Failed to fetch active background jobs: {}", e.getMessage());
        }
        return jobs;
    }

    @Override
    public int getActiveJobsCount() {
        try {
            Long size = redisTemplate.opsForHash().size(REDIS_KEY_ACTIVE_JOBS);
            return size != null ? size.intValue() : 0;
        } catch (Exception e) {
            log.warn("[AiMetricsRedis] Failed to get active background jobs count: {}", e.getMessage());
            return 0;
        }
    }
}
