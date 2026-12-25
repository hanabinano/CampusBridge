package com.campusbridge.config;

import com.campusbridge.common.spi.EmailSender;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

final class ResendEmailSender implements EmailSender {
    private final RestClient client;
    private final String key;
    private final String from;

    ResendEmailSender(RestClient client, String key, String from) {
        if (key.isBlank() || from.isBlank()) {
            throw new IllegalStateException("Resend 需要配置 RESEND_API_KEY 和 CAMPUSBRIDGE_MAIL_FROM");
        }
        this.client = client;
        this.key = key.strip();
        this.from = from.strip();
    }

    @Override
    public void send(String recipient, String subject, String text) {
        try {
            JsonNode body = client.post().uri("https://api.resend.com/emails")
                    .headers(headers -> headers.setBearerAuth(key))
                    .header(HttpHeaders.USER_AGENT, "CampusBridge/1.0")
                    .header("Idempotency-Key", UUID.randomUUID().toString())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("from", from, "to", List.of(recipient), "subject", subject, "text", text))
                    .retrieve()
                    .onStatus(status -> !status.is2xxSuccessful(), (request, response) -> {
                        throw new IllegalStateException("Resend 投递失败，HTTP " + response.getStatusCode().value());
                    })
                    .body(JsonNode.class);
            if (body == null || !body.path("id").isTextual() || body.path("id").asText().isBlank()) {
                throw new IllegalStateException("Resend 未返回邮件编号");
            }
        } catch (RestClientException ex) {
            // 业务层会记录异常链，不能把第三方响应中的邮箱或验证码写入日志。
            throw new IllegalStateException("Resend 请求或响应异常，" + ex.getClass().getSimpleName());
        }
    }
}
