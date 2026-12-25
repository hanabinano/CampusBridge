package com.campusbridge.config;

import com.campusbridge.common.spi.EmailSender;
import java.util.HashSet;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.ExpectedCount;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class MailChannelConfigTest {
    private static final String FROM = "CampusBridge <no-reply@example.test>";
    private static final String TO = "student@example.test";
    private static final String ENDPOINT = "https://api.resend.com/emails";
    private final RestClient.Builder builder = RestClient.builder();
    private final MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
    private final EmailSender sender = new ResendEmailSender(builder.build(), "test-key", FROM);
    private final ApplicationContextRunner context = new ApplicationContextRunner()
            .withUserConfiguration(MailChannelConfig.class);

    @Test
    void selectsOnlyTheConfiguredSender() {
        context.withPropertyValues("campusbridge.mail.channel=resend", "campusbridge.mail.resend-api-key=test",
                "campusbridge.mail.from=" + FROM).run(app -> {
                    assertThat(app).hasSingleBean(EmailSender.class);
                    assertThat(app.getBean(EmailSender.class)).isInstanceOf(ResendEmailSender.class);
                });
        context.run(app -> assertThat(app).hasSingleBean(EmailSender.class).hasBean("httpMail"));
        context.withPropertyValues("campusbridge.mail.channel=log")
                .run(app -> assertThat(app).hasSingleBean(EmailSender.class).hasBean("logMail"));
    }

    @Test
    void missingResendConfigurationCannotFallBackToLoggingCodes() {
        assertThatThrownBy(() -> new ResendEmailSender(builder.build(), " ", FROM))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> new ResendEmailSender(builder.build(), "test-key", ""))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void sendsExactlyOneRecipientAndAcceptsTheResendReceiptWithoutAStatusField() {
        var keys = new HashSet<UUID>();
        server.expect(ExpectedCount.twice(), requestTo(ENDPOINT))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("Authorization", "Bearer test-key"))
                .andExpect(request -> keys.add(UUID.fromString(request.getHeaders().getFirst("Idempotency-Key"))))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(content().json("""
                        {"from":"CampusBridge <no-reply@example.test>","to":["student@example.test"],
                         "subject":"注册账号","text":"验证码 001234"}
                        """, org.springframework.test.json.JsonCompareMode.STRICT))
                .andRespond(withSuccess("{\"id\":\"mail-id\"}", MediaType.APPLICATION_JSON));
        sender.send(TO, "注册账号", "验证码 001234");
        sender.send(TO, "注册账号", "验证码 001234");
        server.verify();
        assertThat(keys).hasSize(2);
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "{}", "{\"id\":null}", "{\"id\":\"  \"}", "{\"id\":12}", "{\"status\":\"queued\"}"})
    void rejectsIncompleteReceipts(String response) {
        server.expect(requestTo(ENDPOINT)).andRespond(withSuccess(response, MediaType.APPLICATION_JSON));
        assertThatThrownBy(() -> sender.send(TO, "subject", "message")).isInstanceOf(IllegalStateException.class);
        server.verify();
    }

    @ParameterizedTest
    @ValueSource(ints = {302, 401, 403, 429, 500})
    void rejectsNonSuccessWithoutIncludingProviderResponseInTheException(int status) {
        server.expect(requestTo(ENDPOINT)).andRespond(withStatus(HttpStatus.valueOf(status))
                .contentType(MediaType.APPLICATION_JSON).body("{\"message\":\"sensitive content\"}"));
        assertThatThrownBy(() -> sender.send(TO, "subject", "message"))
                .isInstanceOf(IllegalStateException.class).hasMessageContaining("HTTP " + status)
                .hasMessageNotContaining("sensitive content").hasNoCause();
        server.verify();
    }

    @Test
    void masksInvalidJsonInSuccessfulResponses() {
        server.expect(requestTo(ENDPOINT)).andRespond(withSuccess("sensitive content", MediaType.APPLICATION_JSON));
        assertThatThrownBy(() -> sender.send(TO, "subject", "message"))
                .isInstanceOf(IllegalStateException.class).hasMessageNotContaining("sensitive content").hasNoCause();
        server.verify();
    }
}
