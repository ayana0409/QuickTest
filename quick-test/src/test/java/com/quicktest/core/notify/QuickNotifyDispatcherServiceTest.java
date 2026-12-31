package com.quicktest.core.notify;

import com.quicktest.modules.proctoring.dto.ViolationAlertMessage;
import com.quicktest.modules.proctoring.entity.ViolationType;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class QuickNotifyDispatcherServiceTest {

    @Mock
    private RestTemplate restTemplate;

    @Mock
    private RestTemplate emailRestTemplate;

    private QuickNotifyDispatcherService dispatcher;

    @BeforeEach
    void setUp() {
        dispatcher = new QuickNotifyDispatcherService(restTemplate, emailRestTemplate);
        ReflectionTestUtils.setField(dispatcher, "quickNotifyBaseUrl", "http://localhost:8085");
        ReflectionTestUtils.setField(dispatcher, "quickNotifyApiKey", "test-api-key-12345");
        ReflectionTestUtils.setField(dispatcher, "emailRetryBaseDelayMs", 1L);
    }

    @Test
    @DisplayName("Should dispatch violation alert with X-API-Key header to QuickNotify hub")
    void dispatchViolationAlert_AttachesApiKeyHeader() {
        UUID attemptId = UUID.randomUUID();
        UUID examId = UUID.randomUUID();

        ViolationAlertMessage alert = ViolationAlertMessage.builder()
                .attemptId(attemptId)
                .violationType(ViolationType.TAB_SWITCH)
                .violationCount(2)
                .maxAllowed(5)
                .remainingAllowed(3)
                .disqualified(false)
                .message("Cảnh báo vi phạm [TAB_SWITCH]")
                .timestamp(LocalDateTime.now())
                .build();

        when(restTemplate.postForEntity(anyString(), any(HttpEntity.class), eq(String.class)))
                .thenReturn(ResponseEntity.ok("OK"));

        dispatcher.dispatchViolationAlert(attemptId, examId, alert);

        ArgumentCaptor<HttpEntity<?>> captor = ArgumentCaptor.forClass(HttpEntity.class);
        verify(restTemplate, times(2)).postForEntity(
                eq("http://localhost:8085/api/v1/notify"),
                captor.capture(),
                eq(String.class)
        );

        HttpEntity<?> firstRequest = captor.getAllValues().get(0);
        HttpHeaders headers = firstRequest.getHeaders();
        assertThat(headers.getFirst("X-API-Key")).isEqualTo("test-api-key-12345");
        assertThat(headers.getContentType().toString()).contains("application/json");
    }

    @Test
    @DisplayName("Should gracefully handle QuickNotify downtime without throwing exception (Fire-and-forget)")
    void dispatchViolationAlert_GracefulHandlingWhenQuickNotifyIsDown() {
        UUID attemptId = UUID.randomUUID();
        UUID examId = UUID.randomUUID();

        ViolationAlertMessage alert = ViolationAlertMessage.builder()
                .attemptId(attemptId)
                .violationType(ViolationType.DEVTOOLS_OPEN)
                .violationCount(1)
                .message("Test Alert")
                .timestamp(LocalDateTime.now())
                .build();

        when(restTemplate.postForEntity(anyString(), any(HttpEntity.class), eq(String.class)))
                .thenThrow(new RestClientException("Connection refused: QuickNotify is offline"));

        assertThatCode(() -> dispatcher.dispatchViolationAlert(attemptId, examId, alert))
                .doesNotThrowAnyException();
    }

    @Test
    @DisplayName("dispatchPasswordResetEmail: sends QuickNotify password_reset template envelope via emailRestTemplate")
    @SuppressWarnings("unchecked")
    void dispatchPasswordResetEmail_SendsExpectedTemplatePayload() {
        when(emailRestTemplate.postForEntity(anyString(), any(HttpEntity.class), eq(String.class)))
                .thenReturn(ResponseEntity.ok("OK"));

        dispatcher.dispatchPasswordResetEmail(
                "user@example.com",
                "Nguyễn Văn A",
                "https://quicktest.example.com/reset-password?token=abc",
                15
        );

        ArgumentCaptor<HttpEntity<Map<String, Object>>> captor = ArgumentCaptor.forClass(HttpEntity.class);
        verify(emailRestTemplate, times(1)).postForEntity(
                eq("http://localhost:8085/api/v1/notify"),
                captor.capture(),
                eq(String.class)
        );

        HttpEntity<Map<String, Object>> entity = captor.getValue();
        assertThat(entity.getHeaders().getFirst("X-API-Key")).isEqualTo("test-api-key-12345");
        Map<String, Object> body = entity.getBody();
        assertThat(body).containsEntry("project_id", "quicktest");
        assertThat(body).containsEntry("channels", List.of("email"));

        Map<String, Object> content = (Map<String, Object>) body.get("content");
        assertThat(content).containsEntry("type", "template");
        assertThat(content).containsEntry("template_id", "password_reset");
        assertThat(content).containsEntry("subject", "Đặt lại mật khẩu tài khoản QuickTest");

        Map<String, Object> data = (Map<String, Object>) content.get("data");
        assertThat(data).containsEntry("fullName", "Nguyễn Văn A");
        assertThat(data).containsEntry("expiresInMinutes", 15);
        assertThat(data).containsEntry("appName", "QuickTest");
    }

    @Test
    @DisplayName("dispatchPasswordResetEmail: retries on 502 Bad Gateway and succeeds")
    void dispatchPasswordResetEmail_RetriesOn502AndSucceeds() {
        when(emailRestTemplate.postForEntity(anyString(), any(HttpEntity.class), eq(String.class)))
                .thenThrow(new HttpServerErrorException(HttpStatus.BAD_GATEWAY))
                .thenReturn(ResponseEntity.ok("OK"));

        dispatcher.dispatchPasswordResetEmail(
                "user@example.com",
                "User",
                "https://quicktest.example.com/reset-password?token=abc",
                15
        );

        verify(emailRestTemplate, times(2)).postForEntity(anyString(), any(HttpEntity.class), eq(String.class));
    }

    @Test
    @DisplayName("dispatchPasswordResetEmail: does not retry on 400 Bad Request")
    void dispatchPasswordResetEmail_DoesNotRetryOn400() {
        when(emailRestTemplate.postForEntity(anyString(), any(HttpEntity.class), eq(String.class)))
                .thenThrow(new HttpClientErrorException(HttpStatus.BAD_REQUEST));

        dispatcher.dispatchPasswordResetEmail(
                "user@example.com",
                "User",
                "https://quicktest.example.com/reset-password?token=abc",
                15
        );

        verify(emailRestTemplate, times(1)).postForEntity(anyString(), any(HttpEntity.class), eq(String.class));
    }
}
