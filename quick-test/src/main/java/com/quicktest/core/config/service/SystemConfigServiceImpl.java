package com.quicktest.core.config.service;

import com.quicktest.core.config.dto.SystemConfigDto;
import com.quicktest.core.config.dto.SystemConfigSource;
import com.quicktest.core.config.entity.SystemConfig;
import com.quicktest.core.config.entity.SystemConfigCategory;
import com.quicktest.core.config.entity.SystemConfigValueType;
import com.quicktest.core.config.repository.SystemConfigRepository;
import com.quicktest.core.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.env.Environment;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.util.*;

/**
 * Implementation of SystemConfigService providing 3-tier hierarchical
 * resolution:
 * Redis Cache -> PostgreSQL Database -> Spring Environment.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class SystemConfigServiceImpl implements SystemConfigService {

    private final StringRedisTemplate stringRedisTemplate;
    private final SystemConfigRepository systemConfigRepository;
    private final Environment environment;

    private static final String REDIS_KEY_PREFIX = "sys:cfg:";
    private static final Duration CACHE_TTL = Duration.ofHours(24);

    /**
     * Definition record for predefined system configs registered in
     * application.properties.
     */
    public record ConfigMetadata(
            String key,
            String fallbackDefault,
            SystemConfigValueType valueType,
            SystemConfigCategory category,
            String label,
            String description,
            Integer minValue,
            Integer maxValue) {
    }

    private static final Map<String, ConfigMetadata> KNOWN_CONFIGS = new LinkedHashMap<>();

    static {
        registerConfig("app.rate-limit.enabled", "false",
                SystemConfigValueType.BOOLEAN, SystemConfigCategory.RATE_LIMIT,
                "Giới hạn lượt gửi yêu cầu",
                "Bảo vệ hệ thống khỏi tình trạng quá tải hoặc spam yêu cầu dồn dập.", null, null);

        registerConfig("app.rate-limit.global.enabled", "true",
                SystemConfigValueType.BOOLEAN, SystemConfigCategory.RATE_LIMIT,
                "Áp dụng giới hạn chung",
                "Tự động áp dụng giới hạn chung cho người dùng khi truy cập trang web.", null, null);

        registerConfig("app.rate-limit.global.limit", "120",
                SystemConfigValueType.INTEGER, SystemConfigCategory.RATE_LIMIT,
                "Số yêu cầu tối đa mỗi phút",
                "Số lượt yêu cầu tối đa một người dùng có thể gửi trong 1 phút (mặc định 120 lượt).", 1, 100000);

        registerConfig("app.rate-limit.global.period-seconds", "60",
                SystemConfigValueType.INTEGER, SystemConfigCategory.RATE_LIMIT,
                "Chu kỳ làm mới lượt (giây)",
                "Thời gian chờ (giây) để làm mới lại số lượt yêu cầu được phép gửi.", 1, 86400);

        registerConfig("gemini.batch-size", "5",
                SystemConfigValueType.INTEGER, SystemConfigCategory.GEMINI_AI,
                "Số bài AI chấm cùng lúc",
                "Gom nhóm các bài thi tự luận để AI chấm điểm trong một lượt, giúp xử lý nhanh và tiết kiệm.", 1, 50);

        registerConfig("gemini.moderation-batch-size", "30",
                SystemConfigValueType.INTEGER, SystemConfigCategory.GEMINI_AI,
                "Số câu hỏi duyệt cùng lúc",
                "Số lượng câu hỏi được AI kiểm tra nội dung an toàn trong mỗi đợt quét tự động.", 1, 100);

        registerConfig("gemini.timeout-seconds", "60",
                SystemConfigValueType.INTEGER, SystemConfigCategory.GEMINI_AI,
                "Thời gian chờ phản hồi AI (giây)",
                "Số giây tối đa hệ thống chờ AI trả lời trước khi thử lại.", 5, 300);

        registerConfig("gemini.max-concurrent-tasks-per-user", "1",
                SystemConfigValueType.INTEGER, SystemConfigCategory.GEMINI_AI,
                "Số tác vụ AI tối đa mỗi tài khoản",
                "Số lượng hàng đợi xử lý ngầm (chấm điểm hoặc tạo đề AI) tối đa mà mỗi tài khoản được phép chạy cùng lúc.", 1, 20);
    }

    private static void registerConfig(String key, String fallbackDefault, SystemConfigValueType valueType,
            SystemConfigCategory category, String label, String description, Integer minValue, Integer maxValue) {
        KNOWN_CONFIGS.put(key, new ConfigMetadata(key, fallbackDefault, valueType, category, label, description, minValue, maxValue));
    }

    @Override
    public String getValue(String key, String defaultValue) {
        String redisKey = REDIS_KEY_PREFIX + key;

        // 1. Level 1: Redis Cache
        try {
            String cached = stringRedisTemplate.opsForValue().get(redisKey);
            if (cached != null) {
                return cached;
            }
        } catch (Exception e) {
            log.warn("[SystemConfig] Failed to read from Redis cache for key '{}': {}", key, e.getMessage());
        }

        // 2. Level 2: Database
        try {
            Optional<SystemConfig> dbRecord = systemConfigRepository.findByConfigKey(key);
            if (dbRecord.isPresent()) {
                String dbVal = dbRecord.get().getConfigValue();
                // Push to Redis Cache
                populateRedisCache(redisKey, dbVal);
                return dbVal;
            }
        } catch (Exception e) {
            log.warn("[SystemConfig] Failed to query Database for key '{}': {}", key, e.getMessage());
        }

        // 3. Level 3: Environment / application.properties / Default (cache short-lived fallback to prevent DB hit per request)
        String envVal = environment.getProperty(key);
        String resolved = (envVal != null && !envVal.isBlank()) ? envVal : defaultValue;
        if (resolved != null) {
            try {
                stringRedisTemplate.opsForValue().set(redisKey, resolved, Duration.ofMinutes(5));
            } catch (Exception e) {
                log.debug("[SystemConfig] Failed to cache fallback for key '{}': {}", key, e.getMessage());
            }
        }
        return resolved;
    }

    @Override
    public int getInteger(String key, int defaultValue) {
        String val = getValue(key, String.valueOf(defaultValue));
        try {
            return Integer.parseInt(val.trim());
        } catch (Exception e) {
            log.warn("[SystemConfig] Invalid integer format for key '{}': '{}'. Falling back to default: {}", key, val,
                    defaultValue);
            return defaultValue;
        }
    }

    @Override
    public boolean getBoolean(String key, boolean defaultValue) {
        String val = getValue(key, String.valueOf(defaultValue));
        if (val == null) {
            return defaultValue;
        }
        return "true".equalsIgnoreCase(val.trim()) || "1".equals(val.trim());
    }

    @Override
    public long getLong(String key, long defaultValue) {
        String val = getValue(key, String.valueOf(defaultValue));
        try {
            return Long.parseLong(val.trim());
        } catch (Exception e) {
            log.warn("[SystemConfig] Invalid long format for key '{}': '{}'. Falling back to default: {}", key, val,
                    defaultValue);
            return defaultValue;
        }
    }

    @Override
    public double getDouble(String key, double defaultValue) {
        String val = getValue(key, String.valueOf(defaultValue));
        try {
            return Double.parseDouble(val.trim());
        } catch (Exception e) {
            log.warn("[SystemConfig] Invalid double format for key '{}': '{}'. Falling back to default: {}", key, val,
                    defaultValue);
            return defaultValue;
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<SystemConfigDto> getAllConfigs() {
        // Fetch all existing entries from Database
        List<SystemConfig> dbConfigs = systemConfigRepository.findAll();
        Map<String, SystemConfig> dbMap = new HashMap<>();
        for (SystemConfig cfg : dbConfigs) {
            dbMap.put(cfg.getConfigKey(), cfg);
        }

        List<SystemConfigDto> result = new ArrayList<>();
        Set<String> processedKeys = new HashSet<>();

        // 1. Add known predefined configs
        for (ConfigMetadata meta : KNOWN_CONFIGS.values()) {
            String key = meta.key();
            processedKeys.add(key);

            String envDefault = environment.getProperty(key, meta.fallbackDefault());
            SystemConfig dbEntity = dbMap.get(key);

            if (dbEntity != null) {
                result.add(SystemConfigDto.builder()
                        .key(key)
                        .value(dbEntity.getConfigValue())
                        .defaultValue(envDefault)
                        .valueType(dbEntity.getValueType())
                        .category(dbEntity.getCategory())
                        .label(dbEntity.getLabel())
                        .description(dbEntity.getDescription())
                        .source(SystemConfigSource.DATABASE)
                        .updatedAt(dbEntity.getUpdatedAt())
                        .updatedBy(dbEntity.getUpdatedBy())
                        .build());
            } else {
                result.add(SystemConfigDto.builder()
                        .key(key)
                        .value(envDefault)
                        .defaultValue(envDefault)
                        .valueType(meta.valueType())
                        .category(meta.category())
                        .label(meta.label())
                        .description(meta.description())
                        .source(SystemConfigSource.ENVIRONMENT)
                        .updatedAt(null)
                        .updatedBy(null)
                        .build());
            }
        }

        // 2. Add any additional dynamic configs present in Database but not in
        // KNOWN_CONFIGS
        for (SystemConfig cfg : dbConfigs) {
            if (!processedKeys.contains(cfg.getConfigKey())) {
                String envDefault = environment.getProperty(cfg.getConfigKey(), "");
                result.add(SystemConfigDto.builder()
                        .key(cfg.getConfigKey())
                        .value(cfg.getConfigValue())
                        .defaultValue(envDefault)
                        .valueType(cfg.getValueType())
                        .category(cfg.getCategory())
                        .label(cfg.getLabel())
                        .description(cfg.getDescription())
                        .source(SystemConfigSource.DATABASE)
                        .updatedAt(cfg.getUpdatedAt())
                        .updatedBy(cfg.getUpdatedBy())
                        .build());
            }
        }

        return result;
    }

    @Override
    @Transactional(readOnly = true)
    public SystemConfigDto getConfig(String key) {
        ConfigMetadata meta = KNOWN_CONFIGS.get(key);
        String envDefault = meta != null
                ? environment.getProperty(key, meta.fallbackDefault())
                : environment.getProperty(key, "");

        Optional<SystemConfig> dbEntity = systemConfigRepository.findByConfigKey(key);
        if (dbEntity.isPresent()) {
            SystemConfig cfg = dbEntity.get();
            return SystemConfigDto.builder()
                    .key(cfg.getConfigKey())
                    .value(cfg.getConfigValue())
                    .defaultValue(envDefault)
                    .valueType(cfg.getValueType())
                    .category(cfg.getCategory())
                    .label(cfg.getLabel())
                    .description(cfg.getDescription())
                    .source(SystemConfigSource.DATABASE)
                    .updatedAt(cfg.getUpdatedAt())
                    .updatedBy(cfg.getUpdatedBy())
                    .build();
        }

        if (meta != null) {
            return SystemConfigDto.builder()
                    .key(meta.key())
                    .value(envDefault)
                    .defaultValue(envDefault)
                    .valueType(meta.valueType())
                    .category(meta.category())
                    .label(meta.label())
                    .description(meta.description())
                    .source(SystemConfigSource.ENVIRONMENT)
                    .updatedAt(null)
                    .updatedBy(null)
                    .build();
        }

        throw new ResourceNotFoundException("Configuration key '" + key + "' not found.");
    }

    @Override
    @Transactional
    public SystemConfigDto updateConfig(String key, String newValue, String updatedBy) {
        String cleanKey = key != null ? key.trim() : "";
        ConfigMetadata meta = KNOWN_CONFIGS.get(cleanKey);
        if (meta == null) {
            throw new com.quicktest.core.exception.AppException(
                    "Unknown system configuration key: " + cleanKey,
                    org.springframework.http.HttpStatus.BAD_REQUEST);
        }

        String cleanValue = newValue != null ? newValue.trim() : "";
        if (meta.valueType() == SystemConfigValueType.BOOLEAN) {
            if (!"true".equalsIgnoreCase(cleanValue) && !"false".equalsIgnoreCase(cleanValue)) {
                throw new com.quicktest.core.exception.AppException(
                        "Configuration '" + cleanKey + "' must be a valid boolean (true or false)",
                        org.springframework.http.HttpStatus.BAD_REQUEST);
            }
            cleanValue = cleanValue.toLowerCase(java.util.Locale.ROOT);
        } else if (meta.valueType() == SystemConfigValueType.INTEGER) {
            int parsed;
            try {
                parsed = Integer.parseInt(cleanValue);
            } catch (NumberFormatException ex) {
                throw new com.quicktest.core.exception.AppException(
                        "Configuration '" + cleanKey + "' must be a valid integer",
                        org.springframework.http.HttpStatus.BAD_REQUEST);
            }
            if (meta.minValue() != null && parsed < meta.minValue()) {
                throw new com.quicktest.core.exception.AppException(
                        "Configuration '" + cleanKey + "' must be >= " + meta.minValue(),
                        org.springframework.http.HttpStatus.BAD_REQUEST);
            }
            if (meta.maxValue() != null && parsed > meta.maxValue()) {
                throw new com.quicktest.core.exception.AppException(
                        "Configuration '" + cleanKey + "' must be <= " + meta.maxValue(),
                        org.springframework.http.HttpStatus.BAD_REQUEST);
            }
            cleanValue = String.valueOf(parsed);
        }

        String envDefault = environment.getProperty(cleanKey, meta.fallbackDefault());

        SystemConfig entity = systemConfigRepository.findByConfigKey(cleanKey)
                .orElseGet(() -> {
                    SystemConfig newEntity = new SystemConfig();
                    newEntity.setConfigKey(cleanKey);
                    newEntity.setValueType(meta.valueType());
                    newEntity.setCategory(meta.category());
                    newEntity.setLabel(meta.label());
                    newEntity.setDescription(meta.description());
                    return newEntity;
                });

        entity.setConfigValue(cleanValue);
        entity.setUpdatedBy(updatedBy != null ? updatedBy : "ADMIN");
        SystemConfig saved = systemConfigRepository.save(entity);

        // Update Redis Cache immediately
        String redisKey = REDIS_KEY_PREFIX + cleanKey;
        populateRedisCache(redisKey, cleanValue);

        log.info("[SystemConfig] Updated key '{}' to '{}' by user '{}'", cleanKey, cleanValue, updatedBy);

        return SystemConfigDto.builder()
                .key(saved.getConfigKey())
                .value(saved.getConfigValue())
                .defaultValue(envDefault)
                .valueType(saved.getValueType())
                .category(saved.getCategory())
                .label(saved.getLabel())
                .description(saved.getDescription())
                .source(SystemConfigSource.DATABASE)
                .updatedAt(saved.getUpdatedAt())
                .updatedBy(saved.getUpdatedBy())
                .build();
    }

    @Override
    @Transactional
    public void resetConfigToDefault(String key) {
        systemConfigRepository.deleteByConfigKey(key);

        // Evict from Redis Cache so next read falls back to environment
        String redisKey = REDIS_KEY_PREFIX + key;
        try {
            stringRedisTemplate.delete(redisKey);
        } catch (Exception e) {
            log.warn("[SystemConfig] Failed to evict Redis cache for key '{}': {}", key, e.getMessage());
        }

        log.info("[SystemConfig] Reset key '{}' to Environment default", key);
    }

    @Override
    public void refreshRedisCache() {
        log.info("[SystemConfig] Refreshing Redis system configuration cache...");
        try {
            // Scan all sys:cfg:* keys without blocking Redis and delete
            org.springframework.data.redis.core.ScanOptions scanOptions = org.springframework.data.redis.core.ScanOptions
                    .scanOptions().match(REDIS_KEY_PREFIX + "*").count(100).build();
            Set<String> keys = new HashSet<>();
            try (org.springframework.data.redis.core.Cursor<String> cursor = stringRedisTemplate.scan(scanOptions)) {
                while (cursor.hasNext()) {
                    keys.add(cursor.next());
                }
            }
            if (!keys.isEmpty()) {
                stringRedisTemplate.delete(keys);
            }

            // Populate all Database entries into Redis
            List<SystemConfig> all = systemConfigRepository.findAll();
            for (SystemConfig cfg : all) {
                populateRedisCache(REDIS_KEY_PREFIX + cfg.getConfigKey(), cfg.getConfigValue());
            }
            log.info("[SystemConfig] Successfully synchronized {} configurations into Redis cache.", all.size());
        } catch (Exception e) {
            log.error("[SystemConfig] Failed to refresh Redis cache: {}", e.getMessage(), e);
        }
    }

    private void populateRedisCache(String redisKey, String value) {
        try {
            stringRedisTemplate.opsForValue().set(redisKey, value, CACHE_TTL);
        } catch (Exception e) {
            log.warn("[SystemConfig] Failed to write key '{}' to Redis: {}", redisKey, e.getMessage());
        }
    }
}
